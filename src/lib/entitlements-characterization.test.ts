/**
 * GOLDEN CHARACTERIZATION HARNESS — entitlements / auth decision logic
 * (ADR 0002, candidate 04 — the highest-blast-radius deepening, done LAST).
 *
 * Purpose: freeze TODAY'S access DECISIONS as a byte-identical golden table
 * BEFORE the `EntitlementResolver` refactor (04b/04c). That refactor must
 * reproduce this fixture EXACTLY, proving the seam is behavior-preserving and —
 * critically — that the DB-fallback difference between the THREE admin variants
 * (isAdminSession / requireAdmin / requireDirectorAdmin) is not lost when they
 * collapse into one `isAdmin(session, { allowDbFallback })`.
 *
 * This test does NOT reimplement any decision. It exercises the CURRENT, shipped
 * functions across an enumerated input matrix and snapshots every decision.
 *
 *  PURE functions — called directly, no mocks needed:
 *    - effectiveLevel(session, admin)                (access-control)
 *    - entitlementsFor(session)  [pure given isAdmin — see mock note below]
 *    - canAccessCourseSync(session, course, admin, grantedCourseIds)
 *    - canAccessResourceSync(session, resource, admin, grantedProductIds)
 *    - deriveEntitlementFromRoles(roleIds) / discordRoleLevel(json)  (discord-roles)
 *    - resolveEntitlement(input)                     (the pure resolver)
 *    - hydrateFold = max(payment, discordRoleLevel)  (the DB-cookie/OAuth fold)
 *
 *  SIDE-EFFECTING functions — the ONLY external inputs to the admin decision are
 *  (a) the break-glass owner email (env-derived), (b) the live Discord Director
 *  check `isDirectorAdmin`, and (c) the `ADMIN_DB_ROLE_FALLBACK` env flag. We mock
 *  `./discord` so `isDirectorAdmin` is a deterministic per-case value and control
 *  the env flag, then drive the REAL branching in access-control + permissions:
 *    - isAdminSession(session)                       (access-control)
 *    - requireAdmin() / requireDirectorAdmin()       (permissions)
 *  For requireAdmin/requireDirectorAdmin we also mock `getSession` (which itself
 *  reads cookies+auth+DB) to hand each fixture session straight in, so the test
 *  exercises the admin branching without a real session store. `entitlementsFor`
 *  is characterized with a KNOWN isDirectorAdmin so its `isAdminSession` call is
 *  deterministic — no DB/network is touched by any code path under test.
 *
 * DB-backed grant lookups (getGrantedCourseIds / getGrantedProductIds) are NOT
 * re-exercised here: the *_Sync variants already isolate the pure decision given
 * a resolved grant set, so we characterize the Sync form across grant-present /
 * grant-absent inputs. The async wrappers are thin `admin = await isAdminSession;
 * grants = await getGranted…; return *Sync(...)` shells whose only non-pure part
 * (the grant fetch) is a plain DB read with no decision logic — captured via the
 * grant-set axis of the Sync tables. See "NOT CHARACTERIZED" note at the bottom.
 *
 * FIRST RUN records the golden into
 * src/lib/__fixtures__/entitlements-golden.json. SUBSEQUENT RUNS assert against
 * it (fails on any drift). Regenerate with `npx vitest run … -u`.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Session } from "next-auth";

// ---------------------------------------------------------------------------
// Mocks. Registered BEFORE the modules-under-test are imported.
//
//  - `./discord`  : isDirectorAdmin + isBreakGlassAdminEmail are the two live
//    inputs to the admin decision. We keep the REAL break-glass logic (pure,
//    env-derived) and make isDirectorAdmin a controllable stub. We also re-export
//    the real deriveEntitlementFromRoles so resolveEntitlement stays intact.
//  - `./permissions` getSession : mocked so requireAdmin/requireDirectorAdmin get
//    a fixture session without cookies/auth/DB. The REAL requireAdmin /
//    requireDirectorAdmin branching runs (they are NOT mocked).
// ---------------------------------------------------------------------------

// Controllable Director verdict for the current case.
let DIRECTOR_VERDICT = false;

// `permissions.ts` imports `./auth`, which loads `next-auth` (a Next.js runtime
// module that does not resolve in the node test env). We never call auth() (it
// returns null; the DB-cookie path below is what hydrates the session) — so stub
// the module to keep next-auth out of the import graph entirely.
vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => null),
  handlers: {},
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

// requireAdmin / requireDirectorAdmin call the REAL getSession(), which reads the
// session-token cookie then hydrates from db.session.findUnique. We drive that
// REAL path (including its MAX(payment, discordRoleLevel) fold) by returning a
// controllable Session row for the current case, so the admin branching runs
// against a genuine hydrated session with NO code under test mocked.
let CURRENT_SESSION_ROW: SessionRow | null = null;

vi.mock("@/lib/db", () => ({
  db: {
    session: {
      // getSession -> hydrateSessionFromToken reads exactly this row shape.
      findUnique: vi.fn(async () => CURRENT_SESSION_ROW),
    },
  },
}));

vi.mock("@/lib/discord", async () => {
  const real = await vi.importActual<typeof import("@/lib/discord")>("@/lib/discord");
  return {
    ...real,
    // Deterministic per-case Director verdict (the live Discord round-trip).
    isDirectorAdmin: vi.fn(async () => DIRECTOR_VERDICT),
    // Keep the REAL break-glass email logic (pure, env-derived) and the REAL
    // deriveEntitlementFromRoles re-export (used by resolveEntitlement).
  };
});

// A minimal Prisma Session row (with its included User) as hydrateSessionFromToken
// selects it. Only the fields the hydrator reads are modeled.
interface SessionRow {
  sessionToken: string;
  revokedAt: Date | null;
  expires: Date;
  user: {
    id: string;
    email: string | null;
    username: string | null;
    displayName: string | null;
    name: string | null;
    avatar: string | null;
    image: string | null;
    role: string;
    permissionLevel: number;
    discordId: string | null;
    discordRolesJson: string | null;
    isLifetime: boolean;
    disabledAt: Date | null;
  };
}

// Mock the cookie jar to always yield a token so getSession takes the DB-cookie
// hydration path (setup.ts's global next/headers mock returns undefined, which
// would make getSession short-circuit to null before hydration).
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__Secure-authjs.session-token"
        ? { value: "test-session-token" }
        : undefined,
    set: vi.fn(),
    delete: vi.fn(),
  })),
  headers: vi.fn(async () => ({ get: () => null })),
}));

// Imported AFTER the mocks are registered.
import {
  ACCESS_LEVEL,
  AUTHENTICATED_FLOOR,
  MEMBERSHIP_MIN_LEVEL,
  effectiveLevel,
  entitlementsFor,
  isAdminSession,
  canAccessCourseSync,
  resolveEntitlement,
  type CourseGateFields,
} from "@/lib/access-control";
import { canAccessResourceSync, type ResourceGateFields } from "@/lib/resource-access";
import {
  deriveEntitlementFromRoles,
  discordRoleLevel,
  DISCORD_ROLE_IDS,
} from "@/lib/discord-roles";
import { requireAdmin, requireDirectorAdmin } from "@/lib/permissions";
import { BREAK_GLASS_ADMIN_EMAIL } from "@/lib/discord";

// ---------------------------------------------------------------------------
// Session fixture builder. Mirrors the augmented next-auth `Session` shape
// (src/types/next-auth.d.ts). `discordRoleIds` is NOT a session field — it is
// the live role set that hydrateSessionFromToken / the OAuth session() callback
// FOLD into permissionLevel via discordRoleLevel; we model that fold explicitly.
// ---------------------------------------------------------------------------

const NON_OWNER_EMAIL = "member@example.com";
const OWNER_EMAIL = BREAK_GLASS_ADMIN_EMAIL; // the always-admin break-glass owner

interface SessionSpec {
  authenticated: boolean;
  /** raw payment-floor permissionLevel BEFORE the discord-role fold. */
  paymentLevel: number;
  isLifetime: boolean;
  /** DB `role` column: "admin" is the fast-path pre-filter, else "member". */
  role: "admin" | "member";
  /** whether the session carries a linked Discord id. */
  hasDiscord: boolean;
  /** the always-admin owner email vs a normal member. */
  isOwnerEmail: boolean;
  /** live Discord role ids (what the fold + resolver read). */
  discordRoleIds: readonly string[];
}

/**
 * Build the hydrated session EXACTLY as permissions.hydrateSessionFromToken /
 * auth.ts session() would: session.permissionLevel = MAX(paymentLevel,
 * discordRoleLevel(rolesJson)). This is the load-bearing fold both session
 * sources apply, so the golden captures the post-fold level the gates actually
 * see (not the raw payment floor).
 */
function buildSession(spec: SessionSpec): Session | null {
  if (!spec.authenticated) return null;
  const rolesJson = JSON.stringify(spec.discordRoleIds);
  const foldedLevel = Math.max(spec.paymentLevel, discordRoleLevel(rolesJson));
  return {
    user: {
      id: "user_fixed_0001",
      email: spec.isOwnerEmail ? OWNER_EMAIL : NON_OWNER_EMAIL,
      role: spec.role,
    },
    discordId: spec.hasDiscord ? "111111111111111111" : undefined,
    role: spec.role,
    permissionLevel: foldedLevel,
    isLifetime: spec.isLifetime,
    expires: "2099-01-01T00:00:00.000Z",
  };
}

/**
 * Build the raw DB Session row (with included User) that the REAL
 * `hydrateSessionFromToken` (permissions.ts) consumes. Note the row carries the
 * RAW payment `permissionLevel` + `discordRolesJson`; the hydrator itself applies
 * the MAX(payment, discordRoleLevel(roles)) fold — so driving getSession through
 * this row exercises that fold for real, rather than pre-computing it. Returns
 * null for an anonymous spec (no session-token cookie → getSession returns null).
 */
function buildSessionRow(spec: SessionSpec): SessionRow | null {
  if (!spec.authenticated) return null;
  return {
    sessionToken: "test-session-token",
    revokedAt: null,
    expires: new Date("2099-01-01T00:00:00.000Z"),
    user: {
      id: "user_fixed_0001",
      email: spec.isOwnerEmail ? OWNER_EMAIL : NON_OWNER_EMAIL,
      username: "member",
      displayName: "Member",
      name: "Member",
      avatar: null,
      image: null,
      role: spec.role,
      permissionLevel: spec.paymentLevel, // RAW floor — the hydrator folds Discord in
      discordId: spec.hasDiscord ? "111111111111111111" : null,
      discordRolesJson: JSON.stringify(spec.discordRoleIds),
      isLifetime: spec.isLifetime,
      disabledAt: null,
    },
  };
}

// ---------------------------------------------------------------------------
// Enumeration axes.
// ---------------------------------------------------------------------------

const R = DISCORD_ROLE_IDS;

/** Named live-Discord-role sets covering every meaningful derivation. */
const ROLE_SETS = {
  none: [] as string[],
  academyOnly: [R.quasarAcademy], // base member role, no tier
  basicMember: [R.basicMember],
  builderYearly: [R.builderMember, R.builderYearly],
  eliteMonthly: [R.eliteMember, R.eliteMonthly],
  eliteLifetime: [R.eliteMember, R.eliteLifetime],
  enterprise: [R.enterpriseMember, R.eliteMember],
  oneToOneOnly: [R.oneToOne1Class],
  eliteButExpired: [R.eliteMember, R.eliteMonthly, R.membershipExpired],
  builderPlus1to1: [R.builderMember, R.oneToOne1Class],
} as const;
type RoleSetKey = keyof typeof ROLE_SETS;

// permissionLevel payment floors: 0 none · 1 free floor · 2 builder · 3 elite · 5 enterprise.
const PAYMENT_LEVELS = [0, 1, 2, 3, 5] as const;

// A minimal, orthogonal set of session specs (full cross-product would be huge
// and mostly redundant — these cover every branch of every decision).
interface NamedSpec {
  name: string;
  spec: SessionSpec;
}

function specs(): NamedSpec[] {
  const out: NamedSpec[] = [];

  // Anonymous (no session).
  out.push({
    name: "anon",
    spec: {
      authenticated: false,
      paymentLevel: 0,
      isLifetime: false,
      role: "member",
      hasDiscord: false,
      isOwnerEmail: false,
      discordRoleIds: [],
    },
  });

  // Authenticated members: sweep payment floor x a representative role set.
  const roleMatrix: Array<[RoleSetKey, number[]]> = [
    ["none", [...PAYMENT_LEVELS]],
    ["academyOnly", [0, 1]],
    ["basicMember", [0]],
    ["builderYearly", [0, 2]],
    ["eliteMonthly", [0, 3]],
    ["eliteLifetime", [0]],
    ["enterprise", [0, 5]],
    ["oneToOneOnly", [0, 1]],
    ["eliteButExpired", [0, 1, 3]],
    ["builderPlus1to1", [0]],
  ];
  for (const [roleKey, levels] of roleMatrix) {
    for (const paymentLevel of levels) {
      for (const isLifetime of [false, true]) {
        out.push({
          name: `member:${roleKey}:pay${paymentLevel}:${isLifetime ? "lifetime" : "sub"}`,
          spec: {
            authenticated: true,
            paymentLevel,
            isLifetime,
            role: "member",
            hasDiscord: roleKey !== "none",
            isOwnerEmail: false,
            discordRoleIds: ROLE_SETS[roleKey],
          },
        });
      }
    }
  }

  // Admin-claim sessions (role="admin") — the interesting axis for the 3 admin
  // variants. Combined below with (director on/off) x (break-glass on/off) x
  // (fallback env on/off).
  out.push({
    name: "adminClaim:member-email:noDiscordRole",
    spec: {
      authenticated: true,
      paymentLevel: 0,
      isLifetime: false,
      role: "admin",
      hasDiscord: true,
      isOwnerEmail: false,
      discordRoleIds: [],
    },
  });
  out.push({
    name: "adminClaim:owner-email:noDiscordRole",
    spec: {
      authenticated: true,
      paymentLevel: 0,
      isLifetime: false,
      role: "admin",
      hasDiscord: true,
      isOwnerEmail: true,
      discordRoleIds: [],
    },
  });
  // Owner email WITHOUT the admin DB role (break-glass must still win everywhere
  // it is checked — but isAdminSession's break-glass is checked BEFORE the
  // role!=admin gate, so this proves owner is admin even as a plain member).
  out.push({
    name: "member:owner-email:noAdminRole",
    spec: {
      authenticated: true,
      paymentLevel: 0,
      isLifetime: false,
      role: "member",
      hasDiscord: false,
      isOwnerEmail: true,
      discordRoleIds: [],
    },
  });

  return out;
}

// ---------------------------------------------------------------------------
// Golden row shapes.
// ---------------------------------------------------------------------------

/** Pure discord-role derivation for one role set. */
interface DiscordDerivationRow {
  roleSet: RoleSetKey;
  roleIds: readonly string[];
  tier: string;
  cadence: string | null;
  is1to1: boolean;
  isExpired: boolean;
  /** numeric level the auth fold reads (0 when expired). */
  discordRoleLevel: number;
}

/** Pure resolver output for one (payment, lifetime, roleSet, admin) input. */
interface ResolverRow {
  roleSet: RoleSetKey;
  paymentLevel: number;
  isLifetime: boolean;
  isAdmin: boolean;
  cadenceOverride: string | null;
  tier: string;
  cadence: string | null;
  isMember: boolean;
  is1to1: boolean;
  planLabel: string;
  modules: Record<string, string>;
}

/** Full access decision for one session under a fixed admin/grant context. */
interface AccessDecisionRow {
  session: string;
  authenticated: boolean;
  /** post-fold session.permissionLevel (or null when anon). */
  sessionLevel: number | null;
  isLifetime: boolean;
  /** the admin verdict fed to the pure gates for this row. */
  adminInput: boolean;
  effectiveLevel: number;
  ent_isMember: boolean;
  ent_effectiveLevel: number;
  ent_isAdmin: boolean;
  /** course gate: (published, level tier, grant present) permutations. */
  course_publishedTier2_noGrant: boolean;
  course_publishedTier2_withGrant: boolean;
  course_unpublished_noGrant: boolean;
  course_publicTier0: boolean;
  /** resource gate: same idea with product grants + the isLifetime shortcut. */
  resource_publishedTier2_noGrant: boolean;
  resource_publishedTier2_withGrant: boolean;
  resource_unpublished: boolean;
  resource_publicTier0: boolean;
}

/** The three admin variants side-by-side under one (director, breakGlass, fallback) context. */
interface AdminVariantRow {
  session: string;
  directorLive: boolean;
  breakGlassOwner: boolean;
  dbRoleFallbackEnv: boolean;
  isAdminSession: boolean;
  requireAdmin: boolean;
  requireDirectorAdmin: boolean;
  /** true iff the three do NOT all agree — the divergence proof rows. */
  variantsDiverge: boolean;
}

// ---------------------------------------------------------------------------
// Course / resource gate probe fields (fixed; the axis is the session).
// ---------------------------------------------------------------------------

const COURSE_TIER2: CourseGateFields = { id: "course_paid", permissionLevel: 2, published: true };
const COURSE_UNPUB: CourseGateFields = { id: "course_draft", permissionLevel: 2, published: false };
const COURSE_PUBLIC: CourseGateFields = { id: "course_free", permissionLevel: 0, published: true };
const GRANTED_COURSE = new Set(["course_paid"]);
const NO_COURSE_GRANT = new Set<string>();

const RES_TIER2: ResourceGateFields = { permissionLevel: 2, productId: "prod_paid", published: true };
const RES_UNPUB: ResourceGateFields = { permissionLevel: 2, productId: "prod_paid", published: false };
const RES_PUBLIC: ResourceGateFields = { permissionLevel: 0, productId: null, published: true };
const GRANTED_PRODUCT = new Set(["prod_paid"]);
const NO_PRODUCT_GRANT = new Set<string>();

// ---------------------------------------------------------------------------
// Table builders.
// ---------------------------------------------------------------------------

function buildDiscordDerivationTable(): DiscordDerivationRow[] {
  return (Object.keys(ROLE_SETS) as RoleSetKey[]).map((roleSet) => {
    const roleIds = ROLE_SETS[roleSet];
    const d = deriveEntitlementFromRoles(roleIds);
    return {
      roleSet,
      roleIds,
      tier: d.tier,
      cadence: d.cadence,
      is1to1: d.is1to1,
      isExpired: d.isExpired,
      discordRoleLevel: discordRoleLevel(JSON.stringify(roleIds)),
    };
  });
}

function buildResolverTable(): ResolverRow[] {
  const rows: ResolverRow[] = [];
  const roleKeys = Object.keys(ROLE_SETS) as RoleSetKey[];
  for (const roleSet of roleKeys) {
    for (const paymentLevel of PAYMENT_LEVELS) {
      for (const isLifetime of [false, true]) {
        for (const isAdmin of [false, true]) {
          for (const cadenceOverride of [null, "yearly"] as const) {
            const resolved = resolveEntitlement({
              permissionLevel: paymentLevel,
              isLifetime,
              discordRoleIds: ROLE_SETS[roleSet],
              isAdmin,
              cadenceOverride,
            });
            rows.push({
              roleSet,
              paymentLevel,
              isLifetime,
              isAdmin,
              cadenceOverride,
              tier: resolved.tier,
              cadence: resolved.cadence,
              isMember: resolved.isMember,
              is1to1: resolved.is1to1,
              planLabel: resolved.planLabel,
              modules: resolved.modules as unknown as Record<string, string>,
            });
          }
        }
      }
    }
  }
  return rows;
}

/**
 * For each session spec, characterize effectiveLevel + entitlementsFor +
 * canAccessCourseSync + canAccessResourceSync. The admin verdict fed to the
 * pure gates is derived from isAdminSession with the Director stub OFF (the
 * common case) — except owner-email sessions, where break-glass makes it true.
 * entitlementsFor is awaited so its internal isAdminSession runs against the
 * SAME Director stub (kept false here for a clean, non-admin membership table).
 */
async function buildAccessTable(named: NamedSpec[]): Promise<AccessDecisionRow[]> {
  DIRECTOR_VERDICT = false; // Director OFF for the membership/gate table
  delete process.env.ADMIN_DB_ROLE_FALLBACK;
  const rows: AccessDecisionRow[] = [];
  for (const { name, spec } of named) {
    const session = buildSession(spec);
    const admin = await isAdminSession(session); // real branching, Director off
    const ent = await entitlementsFor(session);
    rows.push({
      session: name,
      authenticated: Boolean(session?.user?.id),
      sessionLevel: session ? session.permissionLevel : null,
      isLifetime: Boolean(session?.isLifetime),
      adminInput: admin,
      effectiveLevel: effectiveLevel(session, admin),
      ent_isMember: ent.isMember,
      ent_effectiveLevel: ent.effectiveLevel,
      ent_isAdmin: ent.isAdmin,
      course_publishedTier2_noGrant: canAccessCourseSync(session, COURSE_TIER2, admin, NO_COURSE_GRANT),
      course_publishedTier2_withGrant: canAccessCourseSync(session, COURSE_TIER2, admin, GRANTED_COURSE),
      course_unpublished_noGrant: canAccessCourseSync(session, COURSE_UNPUB, admin, NO_COURSE_GRANT),
      course_publicTier0: canAccessCourseSync(session, COURSE_PUBLIC, admin, NO_COURSE_GRANT),
      resource_publishedTier2_noGrant: canAccessResourceSync(session, RES_TIER2, admin, NO_PRODUCT_GRANT),
      resource_publishedTier2_withGrant: canAccessResourceSync(session, RES_TIER2, admin, GRANTED_PRODUCT),
      resource_unpublished: canAccessResourceSync(session, RES_UNPUB, admin, NO_PRODUCT_GRANT),
      resource_publicTier0: canAccessResourceSync(session, RES_PUBLIC, admin, NO_PRODUCT_GRANT),
    });
  }
  return rows;
}

/**
 * The admin-variant table — the load-bearing proof. For a set of admin-claim /
 * owner sessions, sweep (director live on/off) x (fallback env on/off) and
 * capture isAdminSession vs requireAdmin vs requireDirectorAdmin. Break-glass is
 * a property of the session email, not a separate axis.
 */
async function buildAdminVariantTable(): Promise<AdminVariantRow[]> {
  const adminSessions: NamedSpec[] = [
    {
      name: "role=admin,member-email,noDirectorRoleInDiscord",
      spec: {
        authenticated: true,
        paymentLevel: 0,
        isLifetime: false,
        role: "admin",
        hasDiscord: true,
        isOwnerEmail: false,
        discordRoleIds: [],
      },
    },
    {
      name: "role=admin,owner-email",
      spec: {
        authenticated: true,
        paymentLevel: 0,
        isLifetime: false,
        role: "admin",
        hasDiscord: true,
        isOwnerEmail: true,
        discordRoleIds: [],
      },
    },
    {
      name: "role=member,member-email (never admin)",
      spec: {
        authenticated: true,
        paymentLevel: 3,
        isLifetime: false,
        role: "member",
        hasDiscord: true,
        isOwnerEmail: false,
        discordRoleIds: [],
      },
    },
  ];

  const rows: AdminVariantRow[] = [];
  for (const { name, spec } of adminSessions) {
    // isAdminSession takes a Session object directly; requireAdmin /
    // requireDirectorAdmin resolve the session via the REAL getSession (fed the
    // DB row below). Both descriptions of the SAME session.
    const session = buildSession(spec);
    for (const directorLive of [false, true]) {
      for (const dbRoleFallbackEnv of [false, true]) {
        DIRECTOR_VERDICT = directorLive;
        if (dbRoleFallbackEnv) process.env.ADMIN_DB_ROLE_FALLBACK = "true";
        else delete process.env.ADMIN_DB_ROLE_FALLBACK;
        CURRENT_SESSION_ROW = buildSessionRow(spec); // real getSession -> hydrate

        const viaIsAdminSession = await isAdminSession(session);
        const viaRequireAdmin = (await requireAdmin()) !== null;
        const viaRequireDirector = (await requireDirectorAdmin()) !== null;
        const variantsDiverge = !(
          viaIsAdminSession === viaRequireAdmin && viaRequireAdmin === viaRequireDirector
        );

        rows.push({
          session: name,
          directorLive,
          breakGlassOwner: spec.isOwnerEmail,
          dbRoleFallbackEnv,
          isAdminSession: viaIsAdminSession,
          requireAdmin: viaRequireAdmin,
          requireDirectorAdmin: viaRequireDirector,
          variantsDiverge,
        });
      }
    }
  }
  // Reset shared state.
  DIRECTOR_VERDICT = false;
  delete process.env.ADMIN_DB_ROLE_FALLBACK;
  CURRENT_SESSION_ROW = null;
  return rows;
}

// ---------------------------------------------------------------------------
// The golden table + assertion.
// ---------------------------------------------------------------------------

describe("entitlements characterization — golden baseline", () => {
  const namedSpecs = specs();

  it("matches the committed golden fixture (byte-identical)", async () => {
    const discordDerivation = buildDiscordDerivationTable();
    const resolver = buildResolverTable();
    const access = await buildAccessTable(namedSpecs);
    const adminVariants = await buildAdminVariantTable();

    const golden = {
      meta: {
        // Bump ONLY on an intentional, reviewed behavior change to the auth /
        // entitlement decision logic. The EntitlementResolver refactor (04b/04c)
        // must reproduce this byte-identical WITHOUT bumping.
        version: 1,
        description:
          "Golden characterization of current entitlement/auth decision logic " +
          "(ADR 0002 candidate 04). The EntitlementResolver refactor must " +
          "reproduce this byte-identical; the admin-variant divergence rows are " +
          "the proof the DB-fallback trust boundary is preserved.",
        constants: {
          ACCESS_LEVEL,
          AUTHENTICATED_FLOOR,
          MEMBERSHIP_MIN_LEVEL,
        },
        counts: {
          discordDerivationRows: discordDerivation.length,
          resolverRows: resolver.length,
          accessRows: access.length,
          adminVariantRows: adminVariants.length,
        },
        adminVariantNote:
          "isAdminSession(session): break-glass -> true; role!='admin' -> false; " +
          "director -> true; else ADMIN_DB_ROLE_FALLBACK==='true'. requireAdmin(): " +
          "same, returning the session. requireDirectorAdmin(): break-glass + " +
          "director ONLY — NO DB-role fallback. The divergence appears exactly when " +
          "role='admin', director is DOWN, no break-glass, and the fallback env is ON.",
      },
      discordDerivation,
      resolver,
      access,
      adminVariants,
    };

    await expect(JSON.stringify(golden, null, 2) + "\n").toMatchFileSnapshot(
      "./__fixtures__/entitlements-golden.json",
    );
  });

  // Belt-and-suspenders guards so an accidental empty/partial enumeration can
  // never silently record a hollow golden.
  it("enumerates a non-trivial matrix", () => {
    expect(namedSpecs.length).toBeGreaterThanOrEqual(30);
  });
});

// ===========================================================================
// EXPLICIT ADMIN-VARIANT DIVERGENCE — the proof the refactor must preserve.
//
// The three admin variants MUST NOT collapse into one behavior. Their ONLY
// intended difference is the DB-role fallback:
//   - requireDirectorAdmin  : Director role or break-glass ONLY (no fallback).
//   - isAdminSession        : + ADMIN_DB_ROLE_FALLBACK escape hatch.
//   - requireAdmin          : + ADMIN_DB_ROLE_FALLBACK escape hatch.
// The divergence surfaces in exactly one input region: a session already
// claiming admin (role="admin"), Director DOWN, not the break-glass owner, and
// ADMIN_DB_ROLE_FALLBACK=true. There, isAdminSession/requireAdmin GRANT while
// requireDirectorAdmin DENIES. The future `isAdmin(session,{allowDbFallback})`
// must reproduce this exact split.
// ===========================================================================

describe("entitlements characterization — admin-variant divergence proof", () => {
  const ADMIN_CLAIM_MEMBER_EMAIL: SessionSpec = {
    authenticated: true,
    paymentLevel: 0,
    isLifetime: false,
    role: "admin",
    hasDiscord: true,
    isOwnerEmail: false,
    discordRoleIds: [],
  };

  beforeEach(() => {
    DIRECTOR_VERDICT = false;
    delete process.env.ADMIN_DB_ROLE_FALLBACK;
    CURRENT_SESSION_ROW = null;
  });

  it("Director DOWN + fallback ON: isAdminSession/requireAdmin GRANT, requireDirectorAdmin DENIES", async () => {
    const session = buildSession(ADMIN_CLAIM_MEMBER_EMAIL);
    CURRENT_SESSION_ROW = buildSessionRow(ADMIN_CLAIM_MEMBER_EMAIL);
    DIRECTOR_VERDICT = false;
    process.env.ADMIN_DB_ROLE_FALLBACK = "true";

    expect(await isAdminSession(session)).toBe(true);
    expect(await requireAdmin()).not.toBeNull();
    expect(await requireDirectorAdmin()).toBeNull(); // the divergence

    delete process.env.ADMIN_DB_ROLE_FALLBACK;
  });

  it("Director DOWN + fallback OFF: ALL THREE deny (fallback is the only thing that separated them)", async () => {
    const session = buildSession(ADMIN_CLAIM_MEMBER_EMAIL);
    CURRENT_SESSION_ROW = buildSessionRow(ADMIN_CLAIM_MEMBER_EMAIL);
    DIRECTOR_VERDICT = false;
    delete process.env.ADMIN_DB_ROLE_FALLBACK;

    expect(await isAdminSession(session)).toBe(false);
    expect(await requireAdmin()).toBeNull();
    expect(await requireDirectorAdmin()).toBeNull();
  });

  it("Director LIVE: all three grant regardless of the fallback flag", async () => {
    const session = buildSession(ADMIN_CLAIM_MEMBER_EMAIL);
    CURRENT_SESSION_ROW = buildSessionRow(ADMIN_CLAIM_MEMBER_EMAIL);
    DIRECTOR_VERDICT = true;
    for (const fallback of [false, true]) {
      if (fallback) process.env.ADMIN_DB_ROLE_FALLBACK = "true";
      else delete process.env.ADMIN_DB_ROLE_FALLBACK;
      expect(await isAdminSession(session)).toBe(true);
      expect(await requireAdmin()).not.toBeNull();
      expect(await requireDirectorAdmin()).not.toBeNull();
    }
    delete process.env.ADMIN_DB_ROLE_FALLBACK;
  });

  it("break-glass owner is admin in all three variants even with Director DOWN and role!=admin", async () => {
    // Owner email, DB role only "member" — break-glass is checked BEFORE the
    // role!='admin' gate, so the owner is admin everywhere without any Discord.
    const ownerSpec: SessionSpec = {
      authenticated: true,
      paymentLevel: 0,
      isLifetime: false,
      role: "member",
      hasDiscord: false,
      isOwnerEmail: true,
      discordRoleIds: [],
    };
    const ownerAsMember = buildSession(ownerSpec);
    CURRENT_SESSION_ROW = buildSessionRow(ownerSpec);
    DIRECTOR_VERDICT = false;
    delete process.env.ADMIN_DB_ROLE_FALLBACK;

    expect(await isAdminSession(ownerAsMember)).toBe(true);
    expect(await requireAdmin()).not.toBeNull();
    expect(await requireDirectorAdmin()).not.toBeNull();
  });
});

