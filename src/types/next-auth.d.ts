import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      username?: string | null;
      email?: string | null;
      image?: string | null;
      avatarUrl?: string | null;
      role?: string | null;
    };
    discordId?: string;
    role: string;
    permissionLevel: number;
    isLifetime: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    discordId?: string;
    role?: string;
    permissionLevel?: number;
    isLifetime?: boolean;
    displayName?: string;
    username?: string;
    avatar?: string;
  }
}

