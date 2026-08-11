import NextAuth from "next-auth";
import Discord from "next-auth/providers/discord";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { recordAuthEvent } from "@/lib/auth-events";
import { safeDisplayFromEmail, usernameFromEmail } from "@/lib/auth-crypto";
import { pullDiscordRoles, backgroundRefreshDiscordRoles } from "@/lib/discord";
import { syncUserRoles as grantDiscordRoles, foldSessionLevel } from "@/lib/discord-roles";
import { linkReferralOnSignup } from "@/lib/referral";
import { COOKIE_LOCALE, LOCALES, DEFAULT_LOCALE, localePathPrefix, type Locale } from "@/i18n/config";

/**
 * OAuth error redirects. localePrefix "as-needed" (2026-08-10): the default
 * locale lives at the bare /sign-in; non-default locales keep their prefix.
 * Resolve the viewer's locale from the qu_locale cookie (set by the proxy),
 * falling back to the default locale. A missed spot here is now benign — a
 * /en-prefixed URL 308s to the bare route instead of 404ing (the historical
 * failure this helper was built to prevent, inverted).
 */
async function localizedSignInError(error: string): Promise<string> {
  let locale: Locale = DEFAULT_LOCALE;
  try {
    const store = await cookies();
    const cookieLocale = store.get(COOKIE_LOCALE)?.value;
    if (cookieLocale && (LOCALES as readonly string[]).includes(cookieLocale)) {
      locale = cookieLocale as Locale;
    }
  } catch {
    // cookies() unavailable in this context — fall back to default locale.
  }
  return `${localePathPrefix(locale)}/sign-in?error=${error}`;
}

type DbUserForSession = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  username?: string | null;
  displayName?: string | null;
  avatar?: string | null;
  role?: string | null;
  permissionLevel?: number | null;
  discordId?: string | null;
  discordRolesJson?: string | null;
  isLifetime?: boolean | null;
  disabledAt?: Date | null;
};

type OAuthProfile = Record<string, unknown>;

function getProviderEnv(
  authId: string,
  authSecret: string,
  fallbackId: string,
  fallbackSecret: string,
): { clientId: string; clientSecret: string } | null {
  const clientId = process.env[authId] ?? process.env[fallbackId];
  const clientSecret = process.env[authSecret] ?? process.env[fallbackSecret];
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

function providerProfileName(profile?: OAuthProfile | null): string | null {
  if (!profile) return null;
  return (
    (profile.global_name as string | undefined) ??
    (profile.name as string | undefined) ??
    (profile.login as string | undefined) ??
    (profile.username as string | undefined) ??
    null
  );
}

function providerProfileUsername(profile?: OAuthProfile | null): string | null {
  if (!profile) return null;
  return (
    (profile.username as string | undefined) ??
    (profile.login as string | undefined) ??
    null
  );
}

function providerProfileImage(profile?: OAuthProfile | null): string | null {
  if (!profile) return null;
  const avatar = profile.avatar as string | undefined;
  const id = profile.id as string | undefined;
  if (id && avatar) {
    return `https://cdn.discordapp.com/avatars/${id}/${avatar}${avatar.startsWith("a_") ? ".gif" : ".png"}?size=128`;
  }
  return (
    (profile.avatar_url as string | undefined) ??
    (profile.picture as string | undefined) ??
    (profile.image as string | undefined) ??
    null
  );
}

const discordEnv = getProviderEnv(
  "AUTH_DISCORD_ID",
  "AUTH_DISCORD_SECRET",
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_SECRET",
);

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(db as never),
  session: {
    strategy: "database",
    maxAge: 90 * 24 * 60 * 60,
  },
  trustHost: true,
  providers: [
    // Only two ways in: Discord OAuth and email + password. Email/password is
    // handled by custom routes that create standard database Session rows —
    // Auth.js Credentials in v5 issues JWT sessions internally, which would
    // violate this app's database-session requirement.
    ...(discordEnv ? [Discord({
      ...discordEnv,
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          scope: "identify email",
        },
      },
    })] : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      const email = user.email?.toLowerCase();
      const userId = user.id;

      if (email) {
        const existing = await db.user.findUnique({
          where: { email },
          select: { id: true, disabledAt: true },
        });
        if (existing?.disabledAt) return localizedSignInError("account_disabled");
      }

      if (userId) {
        const existing = await db.user.findUnique({
          where: { id: userId },
          select: { disabledAt: true },
        });
        if (existing?.disabledAt) return localizedSignInError("account_disabled");
      }

      if (account?.provider === "discord") {
        const discordId = account.providerAccountId;
        const linked = await db.user.findUnique({
          where: { discordId },
          select: { id: true },
        });
        if (linked && linked.id !== userId) {
          return localizedSignInError("discord_already_linked");
        }

        const profileRecord = profile as OAuthProfile | undefined;
        if (profileRecord?.verified === false) {
          return localizedSignInError("discord_email_unverified");
        }
      }

      return true;
    },
    async session({ session, user }) {
      const dbUser = user as DbUserForSession;
      session.user.id = dbUser.id;
      session.user.name =
        dbUser.displayName ?? dbUser.name ?? dbUser.username ?? null;
      session.user.username = dbUser.username ?? "";
      session.user.email = dbUser.email ?? "";
      session.user.image = dbUser.avatar ?? dbUser.image ?? null;
      session.user.avatarUrl = dbUser.avatar ?? dbUser.image ?? null;
      session.user.role = dbUser.role ?? "member";
      session.discordId = dbUser.discordId ?? undefined;
      session.role = dbUser.role ?? "member";
      // Effective level = MAX(payment floor, live Discord-role-derived level).
      // Folding the canonical role map in here makes EVERY level-based gate
      // (membership, courses, tier checks) role-aware from one source, fixing
      // the split where the navbar saw the Discord role but gates saw only the
      // paid permissionLevel. discordRolesJson is refreshed on login/claim/grant.
      // ONE definition of this fold now lives in discord-roles.foldSessionLevel,
      // shared with the DB-cookie path (permissions) and the EntitlementResolver.
      session.permissionLevel = foldSessionLevel(
        dbUser.permissionLevel,
        dbUser.discordRolesJson,
      );
      session.isLifetime = dbUser.isLifetime ?? false;
      // "Always check Discord": this callback runs on every authenticated
      // request, so a TTL-gated background re-pull here keeps EVERY surface
      // role-fresh (upgrade Builder→Elite, or a removed role) without a
      // re-login — not just the dashboard. Fire-and-forget; the value above
      // uses the current cache and the refresh lands for the next request. The
      // nightly cron is the backstop for members who never return.
      if (dbUser.discordId) {
        backgroundRefreshDiscordRoles(dbUser.id, dbUser.discordId);
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.id) return;
      const email = user.email?.toLowerCase() ?? "";
      const displayName =
        user.name ?? (email ? safeDisplayFromEmail(email) : "Member");
      const verifiedAt = new Date();
      await db.user.update({
        where: { id: user.id },
        data: {
          email: email || null,
          name: user.name ?? displayName,
          displayName,
          username: email ? usernameFromEmail(email) : `member_${user.id.slice(0, 6)}`,
          image: user.image,
          avatar: user.image,
          emailVerified: verifiedAt,
          emailVerifiedAt: verifiedAt,
        },
      });
      await linkReferralOnSignup(user.id);
      await recordAuthEvent({
        type: "signup.oauth",
        userId: user.id,
        metadata: { email },
      });
    },
    async signIn({ user, account, profile, isNewUser }) {
      if (!user.id) return;
      const profileRecord = profile as OAuthProfile | undefined;
      const displayName =
        providerProfileName(profileRecord) ??
        user.name ??
        (user.email ? safeDisplayFromEmail(user.email) : "Member");
      const username =
        providerProfileUsername(profileRecord) ??
        (user.email ? usernameFromEmail(user.email) : undefined);
      const image = providerProfileImage(profileRecord) ?? user.image ?? null;
      const discordId =
        account?.provider === "discord" ? account.providerAccountId : null;

      // A user who uploaded their own picture keeps it across ANY login.
      // Previously every sign-in overwrote `avatar` with the provider image, so
      // Google/email users silently lost a custom avatar on their next login (it
      // looked like "you can't change it unless on Discord"). `image` still
      // tracks the raw provider photo as a fallback.
      //
      // Custom uploads live on our R2 at `/avatars/{appUserId}-{rand}.{ext}`
      // (see api/uploads). We must NOT match Discord's CDN, which uses a
      // DIFFERENT shape `/avatars/{discordId}/{hash}` — matching it would freeze
      // Discord users' avatars and never re-sync their new Discord photo. Key on
      // our own user id + the trailing dash so only true uploads are preserved.
      const existing = await db.user.findUnique({
        where: { id: user.id },
        select: { avatar: true },
      });
      const hasCustomAvatar = Boolean(existing?.avatar?.includes(`/avatars/${user.id}-`));

      await db.user.update({
        where: { id: user.id },
        data: {
          name: user.name ?? displayName,
          displayName,
          ...(username ? { username } : {}),
          image,
          ...(hasCustomAvatar ? {} : { avatar: image }),
          lastLoginAt: new Date(),
          ...(discordId ? { discordId } : {}),
        },
      });

      // Sync Discord roles for ANY login where a Discord account is linked — not
      // only a Discord-provider sign-in. This is what lets an existing Discord
      // member who logs in by EMAIL still import their server roles (an
      // email-only login would otherwise never refresh the cache, leaving the
      // member bounced to /store). grantDiscordRoles pushes the roles a buyer has
      // EARNED (site -> Discord); pullDiscordRoles imports their LIVE roles
      // (Discord -> site). Fire-and-forget so login is never blocked on Discord;
      // the dashboard gate (memberGateWithSync) is the safety net for the
      // first-request race before this write lands.
      const linkedDiscordId =
        discordId ??
        (
          await db.user.findUnique({
            where: { id: user.id },
            select: { discordId: true },
          })
        )?.discordId ??
        null;
      if (linkedDiscordId) {
        const uid = user.id;
        void (async () => {
          try {
            await grantDiscordRoles(uid);
          } catch (error) {
            console.error("[auth] Discord role grant failed:", error);
          }
          try {
            await pullDiscordRoles(uid, linkedDiscordId);
          } catch (error) {
            console.error("[auth] Discord role read-sync failed:", error);
          }
        })();
      }

      await recordAuthEvent({
        type: isNewUser ? "signin.oauth.new_user" : "signin.oauth",
        userId: user.id,
        metadata: { provider: account?.provider ?? null },
      });
    },
    async linkAccount({ user, account }) {
      await recordAuthEvent({
        type: "account.linked",
        userId: user.id,
        metadata: { provider: account.provider },
      });
    },
    async signOut(message) {
      const session = "session" in message ? message.session : null;
      await recordAuthEvent({
        type: "signout",
        userId: session?.userId ?? null,
      });
    },
  },
  pages: {
    // localePrefix "as-needed" (2026-08-10): the default locale serves the bare
    // /sign-in route directly; a /en-prefixed URL would be a needless 308 hop.
    signIn: "/sign-in",
    error: "/sign-in",
  },
});

