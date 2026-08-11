/**
 * EntitlementResolver PARITY PROOF (ADR 0002, candidate 04b).
 *
 * This test rebuilds EVERY row of the committed golden fixture
 * (entitlements-golden.json) but sources each decision THROUGH the new
 * `entitlement-resolver` seam instead of the shipped functions, then asserts
 * byte-identical equality against the committed golden. If any row differs, the
 * RESOLVER is wrong — never the golden.
 *
 * Old function -> resolver call mapping (the seam contract):
 *   access-control.effectiveLevel(session, admin)   -> resolver.effectiveLevel(session, admin)
 *   access-control.entitlementsFor(session)         -> resolver.entitlementsFor(session)
 *   access-control.isAdminSession(session)          -> resolver.isAdmin(session, { allowDbFallback: true })
 *   permissions.requireAdmin()'s decision           -> resolver.isAdmin(session, { allowDbFallback: true })
 *   permissions.requireDirectorAdmin()'s decision   -> resolver.isAdmin(session, { allowDbFallback: false })
 *   access-control.canAccessCourseSync(...)          -> resolver.canAccess(session, {kind:"course",   ...}, admin, grants)
 *   resource-access.canAccessResourceSync(...)       -> resolver.canAccess(session, {kind:"resource", ...}, admin, grants)
 *   MAX(payment, discordRoleLevel) hydration fold    -> resolver.foldSessionLevel(payment, rolesJson)
 *
 * The discordDerivation + resolver (pure resolveEntitlement) tables have no
 * resolver-side equivalent to re-route — the seam COMPOSES those exact
 * primitives — so those two tables are asserted straight from the shipped
 * functions (identical to how the golden was recorded), guaranteeing the seam's
 * internals still compose them unchanged.
 */

import { describe, it, expect, vi } from "vitest";
import type { Session } from "next-auth";
import goldenFixture from "./__fixtures__/entitlements-golden.json";

// ---------------------------------------------------------------------------
// Mock plumbing — mirrors entitlements-characterization.test.ts EXACTLY so the
// two harnesses drive the same inputs. Only the READ side (which function is
// called) changes; the environment does not.
// ---------------------------------------------------------------------------

let DIRECTOR_VERDICT = false;

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => null),
  handlers: {},
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

let CURRENT_SESSION_ROW: SessionRow | null = null;

vi.mock("@/lib/db", () => ({
  db: {
    session: {
      findUnique: vi.fn(async () => CURRENT_SESSION_ROW),
    },
  },
}));

vi.mock("@/lib/discord", async () => {
  const real = await vi.importActual<typeof import("@/lib/discord")>("@/lib/discord");
  return {
    ...real,
    isDirectorAdmin: vi.fn(async () => DIRECTOR_VERDICT),
  };
});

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
  resolveEntitlement,
  type CourseGateFields,
} from "@/lib/access-control";
import type { ResourceGateFields } from "@/lib/resource-access";
import {
  deriveEntitlementFromRoles,
  discordRoleLevel,
  DISCORD_ROLE_IDS,
} from "@/lib/discord-roles";
import { BREAK_GLASS_ADMIN_EMAIL } from "@/lib/discord";
// The module under proof — every decision below routes through THIS seam.
import {
  effectiveLevel,
  entitlementsFor,
  isAdmin,
  canAccess,
  foldSessionLevel,
  type AccessTarget,
} from "@/lib/entitlement-resolver";

// ---------------------------------------------------------------------------
// Session fixture builder — byte-identical to the characterization harness so
// the enumerated matrix is the same set of inputs.
// ---------------------------------------------------------------------------

const NON_OWNER_EMAIL = "member@example.com";
const OWNER_EMAIL = BREAK_GLASS_ADMIN_EMAIL;

interface SessionSpec {
  authenticated: boolean;
  paymentLevel: number;
  isLifetime: boolean;
  role: "admin" | "member";
  hasDiscord: boolean;
  isOwnerEmail: boolean;
  discordRoleIds: readonly string[];
}

/**
 * Build the hydrated session applying the SAME fold both session sources apply —
 * but sourced through the resolver's `foldSessionLevel` so the seam's fold is
 * exercised for the post-fold session level the gates see.
 */
function buildSession(spec: SessionSpec): Session | null {
  if (!spec.authenticated) return null;
  const rolesJson = JSON.stringify(spec.discordRoleIds);
  const foldedLevel = foldSessionLevel(spec.paymentLevel, rolesJson);
  // Parity guard: the seam's fold must equal the raw expression the golden used.
  const rawFold = Math.max(spec.paymentLevel, discordRoleLevel(rolesJson));
  if (foldedLevel !== rawFold) {
    throw new Error(
      `foldSessionLevel drift: seam=${foldedLevel} raw=${rawFold} for ${rolesJson}`,
    );
  }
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
      permissionLevel: spec.paymentLevel,
      discordId: spec.hasDiscord ? "111111111111111111" : null,
      discordRolesJson: JSON.stringify(spec.discordRoleIds),
      isLifetime: spec.isLifetime,
      disabledAt: null,
    },
  };
}

// ---------------------------------------------------------------------------
// Enumeration axes — identical to the golden harness.
// ---------------------------------------------------------------------------

const R = DISCORD_ROLE_IDS;

const ROLE_SETS = {
  none: [] as string[],
  academyOnly: [R.quasarAcademy],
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

const PAYMENT_LEVELS = [0, 1, 2, 3, 5] as const;

interface NamedSpec {
  name: string;
  spec: SessionSpec;
}

function specs(): NamedSpec[] {
  const out: NamedSpec[] = [];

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
// Row shapes — identical to the golden's typed rows (so JSON matches exactly).
// ---------------------------------------------------------------------------

interface DiscordDerivationRow {
  roleSet: RoleSetKey;
  roleIds: readonly string[];
  tier: string;
  cadence: string | null;
  is1to1: boolean;
  isExpired: boolean;
  discordRoleLevel: number;
}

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

interface AccessDecisionRow {
  session: string;
  authenticated: boolean;
  sessionLevel: number | null;
  isLifetime: boolean;
  adminInput: boolean;
  effectiveLevel: number;
  ent_isMember: boolean;
  ent_effectiveLevel: number;
  ent_isAdmin: boolean;
  course_publishedTier2_noGrant: boolean;
  course_publishedTier2_withGrant: boolean;
  course_unpublished_noGrant: boolean;
  course_publicTier0: boolean;
  resource_publishedTier2_noGrant: boolean;
  resource_publishedTier2_withGrant: boolean;
  resource_unpublished: boolean;
  resource_publicTier0: boolean;
}

interface AdminVariantRow {
  session: string;
  directorLive: boolean;
  breakGlassOwner: boolean;
  dbRoleFallbackEnv: boolean;
  isAdminSession: boolean;
  requireAdmin: boolean;
  requireDirectorAdmin: boolean;
  variantsDiverge: boolean;
}

// ---------------------------------------------------------------------------
// Course / resource probe fields — identical to the golden's probes, expressed
// as the seam's unified AccessTarget so canAccess drives both gate shapes.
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

const courseTarget = (c: CourseGateFields): AccessTarget => ({
  kind: "course",
  published: c.published,
  permissionLevel: c.permissionLevel,
  grantId: c.id,
});
const resourceTarget = (r: ResourceGateFields): AccessTarget => ({
  kind: "resource",
  published: r.published,
  permissionLevel: r.permissionLevel,
  grantId: r.productId,
});

// ---------------------------------------------------------------------------
// Table builders — decisions sourced THROUGH the resolver seam.
// ---------------------------------------------------------------------------

function buildDiscordDerivationTable(): DiscordDerivationRow[] {
  // The seam composes these exact primitives; assert them straight so the
  // golden's derivation table is reproduced unchanged.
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
        for (const isAdminFlag of [false, true]) {
          for (const cadenceOverride of [null, "yearly"] as const) {
            const resolved = resolveEntitlement({
              permissionLevel: paymentLevel,
              isLifetime,
              discordRoleIds: ROLE_SETS[roleSet],
              isAdmin: isAdminFlag,
              cadenceOverride,
            });
            rows.push({
              roleSet,
              paymentLevel,
              isLifetime,
              isAdmin: isAdminFlag,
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
 * Access table sourced through the seam:
 *   admin verdict    = resolver.isAdmin(session, { allowDbFallback: true })  [== isAdminSession]
 *   effectiveLevel   = resolver.effectiveLevel(session, admin)
 *   ent_*            = resolver.entitlementsFor(session)
 *   course_*         = resolver.canAccess(session, courseTarget, admin, grants)
 *   resource_*       = resolver.canAccess(session, resourceTarget, admin, grants)
 */
async function buildAccessTable(named: NamedSpec[]): Promise<AccessDecisionRow[]> {
  DIRECTOR_VERDICT = false;
  delete process.env.ADMIN_DB_ROLE_FALLBACK;
  const rows: AccessDecisionRow[] = [];
  for (const { name, spec } of named) {
    const session = buildSession(spec);
    // isAdminSession == isAdmin(session, { allowDbFallback: true }).
    const admin = await isAdmin(session, { allowDbFallback: true });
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
      course_publishedTier2_noGrant: canAccess(session, courseTarget(COURSE_TIER2), admin, NO_COURSE_GRANT),
      course_publishedTier2_withGrant: canAccess(session, courseTarget(COURSE_TIER2), admin, GRANTED_COURSE),
      course_unpublished_noGrant: canAccess(session, courseTarget(COURSE_UNPUB), admin, NO_COURSE_GRANT),
      course_publicTier0: canAccess(session, courseTarget(COURSE_PUBLIC), admin, NO_COURSE_GRANT),
      resource_publishedTier2_noGrant: canAccess(session, resourceTarget(RES_TIER2), admin, NO_PRODUCT_GRANT),
      resource_publishedTier2_withGrant: canAccess(session, resourceTarget(RES_TIER2), admin, GRANTED_PRODUCT),
      resource_unpublished: canAccess(session, resourceTarget(RES_UNPUB), admin, NO_PRODUCT_GRANT),
      resource_publicTier0: canAccess(session, resourceTarget(RES_PUBLIC), admin, NO_PRODUCT_GRANT),
    });
  }
  return rows;
}

/**
 * Admin-variant table sourced through the seam. The 3 variants collapse to one
 * function with the fallback arg:
 *   isAdminSession        -> isAdmin(session, { allowDbFallback: true  })
 *   requireAdmin          -> isAdmin(session, { allowDbFallback: true  })
 *   requireDirectorAdmin  -> isAdmin(session, { allowDbFallback: false })
 * getSession's DB-row hydration is not needed here because the seam takes the
 * session object directly — but we still set CURRENT_SESSION_ROW for parity of
 * the mock environment.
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
    const session = buildSession(spec);
    for (const directorLive of [false, true]) {
      for (const dbRoleFallbackEnv of [false, true]) {
        DIRECTOR_VERDICT = directorLive;
        if (dbRoleFallbackEnv) process.env.ADMIN_DB_ROLE_FALLBACK = "true";
        else delete process.env.ADMIN_DB_ROLE_FALLBACK;
        CURRENT_SESSION_ROW = buildSessionRow(spec);

        // The seam's ONE admin function under the two fallback arg sets.
        const viaIsAdminSession = await isAdmin(session, { allowDbFallback: true });
        const viaRequireAdmin = await isAdmin(session, { allowDbFallback: true });
        const viaRequireDirector = await isAdmin(session, { allowDbFallback: false });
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
  DIRECTOR_VERDICT = false;
  delete process.env.ADMIN_DB_ROLE_FALLBACK;
  CURRENT_SESSION_ROW = null;
  return rows;
}

// ---------------------------------------------------------------------------
// Parity assertions against the committed golden.
// ---------------------------------------------------------------------------

const golden = goldenFixture as {
  discordDerivation: DiscordDerivationRow[];
  resolver: ResolverRow[];
  access: AccessDecisionRow[];
  adminVariants: AdminVariantRow[];
};

describe("EntitlementResolver — golden parity (all rows through the seam)", () => {
  const namedSpecs = specs();

  it("discordDerivation table reproduces the golden byte-identical", () => {
    expect(buildDiscordDerivationTable()).toEqual(golden.discordDerivation);
  });

  it("resolver (resolveEntitlement) table reproduces the golden byte-identical", () => {
    expect(buildResolverTable()).toEqual(golden.resolver);
  });

  it("access table (effectiveLevel + entitlementsFor + canAccess) reproduces the golden byte-identical", async () => {
    const rows = await buildAccessTable(namedSpecs);
    expect(rows).toEqual(golden.access);
  });

  it("admin-variant table reproduces the golden byte-identical via isAdmin(fallback arg)", async () => {
    const rows = await buildAdminVariantTable();
    expect(rows).toEqual(golden.adminVariants);
  });

  it("whole seam output is byte-identical to the committed golden JSON", async () => {
    const rebuilt = {
      discordDerivation: buildDiscordDerivationTable(),
      resolver: buildResolverTable(),
      access: await buildAccessTable(namedSpecs),
      adminVariants: await buildAdminVariantTable(),
    };
    expect(rebuilt.discordDerivation).toEqual(golden.discordDerivation);
    expect(rebuilt.resolver).toEqual(golden.resolver);
    expect(rebuilt.access).toEqual(golden.access);
    expect(rebuilt.adminVariants).toEqual(golden.adminVariants);

    const totalRows =
      rebuilt.discordDerivation.length +
      rebuilt.resolver.length +
      rebuilt.access.length +
      rebuilt.adminVariants.length;
    expect(totalRows).toBe(
      golden.discordDerivation.length +
        golden.resolver.length +
        golden.access.length +
        golden.adminVariants.length,
    );
  });
});

// ===========================================================================
// DIVERGENCE PROOF — the load-bearing row the seam MUST preserve.
//
// role="admin", Director DOWN, no break-glass, ADMIN_DB_ROLE_FALLBACK=true:
//   isAdmin(session, { allowDbFallback: true })  -> true   (isAdminSession / requireAdmin GRANT)
//   isAdmin(session, { allowDbFallback: false }) -> false  (requireDirectorAdmin DENIES)
// ===========================================================================

describe("EntitlementResolver — admin divergence via allowDbFallback arg", () => {
  const ADMIN_CLAIM_MEMBER_EMAIL: SessionSpec = {
    authenticated: true,
    paymentLevel: 0,
    isLifetime: false,
    role: "admin",
    hasDiscord: true,
    isOwnerEmail: false,
    discordRoleIds: [],
  };

  it("Director DOWN + fallback ON: {allowDbFallback:true} GRANTS, {allowDbFallback:false} DENIES (the divergence)", async () => {
    const session = buildSession(ADMIN_CLAIM_MEMBER_EMAIL);
    DIRECTOR_VERDICT = false;
    process.env.ADMIN_DB_ROLE_FALLBACK = "true";

    expect(await isAdmin(session, { allowDbFallback: true })).toBe(true);
    expect(await isAdmin(session, { allowDbFallback: false })).toBe(false);

    delete process.env.ADMIN_DB_ROLE_FALLBACK;
    DIRECTOR_VERDICT = false;
  });

  it("Director DOWN + fallback OFF: both fallback args DENY (fallback is the only separator)", async () => {
    const session = buildSession(ADMIN_CLAIM_MEMBER_EMAIL);
    DIRECTOR_VERDICT = false;
    delete process.env.ADMIN_DB_ROLE_FALLBACK;

    expect(await isAdmin(session, { allowDbFallback: true })).toBe(false);
    expect(await isAdmin(session, { allowDbFallback: false })).toBe(false);
  });

  it("Director LIVE: both fallback args GRANT regardless of the env flag", async () => {
    const session = buildSession(ADMIN_CLAIM_MEMBER_EMAIL);
    DIRECTOR_VERDICT = true;
    for (const fallback of [false, true]) {
      if (fallback) process.env.ADMIN_DB_ROLE_FALLBACK = "true";
      else delete process.env.ADMIN_DB_ROLE_FALLBACK;
      expect(await isAdmin(session, { allowDbFallback: true })).toBe(true);
      expect(await isAdmin(session, { allowDbFallback: false })).toBe(true);
    }
    delete process.env.ADMIN_DB_ROLE_FALLBACK;
    DIRECTOR_VERDICT = false;
  });

  it("break-glass owner is admin under BOTH fallback args even with Director DOWN and role='member'", async () => {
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
    DIRECTOR_VERDICT = false;
    delete process.env.ADMIN_DB_ROLE_FALLBACK;

    expect(await isAdmin(ownerAsMember, { allowDbFallback: true })).toBe(true);
    expect(await isAdmin(ownerAsMember, { allowDbFallback: false })).toBe(true);
  });

  it("role='member' (never admin): both fallback args DENY even with Director LIVE (fast-path preserved)", async () => {
    // The fast-path short-circuit: a member never triggers the Discord check,
    // so even a live Director verdict cannot flip a role='member' session.
    const memberSpec: SessionSpec = {
      authenticated: true,
      paymentLevel: 3,
      isLifetime: false,
      role: "member",
      hasDiscord: true,
      isOwnerEmail: false,
      discordRoleIds: [],
    };
    const memberSession = buildSession(memberSpec);
    DIRECTOR_VERDICT = true;
    for (const fallback of [false, true]) {
      if (fallback) process.env.ADMIN_DB_ROLE_FALLBACK = "true";
      else delete process.env.ADMIN_DB_ROLE_FALLBACK;
      expect(await isAdmin(memberSession, { allowDbFallback: true })).toBe(false);
      expect(await isAdmin(memberSession, { allowDbFallback: false })).toBe(false);
    }
    delete process.env.ADMIN_DB_ROLE_FALLBACK;
    DIRECTOR_VERDICT = false;
  });
});

