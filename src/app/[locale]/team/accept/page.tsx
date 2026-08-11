export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { Navbar } from "@/components/Navbar";
import { AcceptSeatClient } from "./AcceptSeatClient";
import { localePathPrefix } from "@/i18n/config";

// Seat-invite landing. Validates the token server-side and shows who invited
// you; the actual accept (which mutates) is a client action so we can require
// a signed-in session and surface a clean login redirect.

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function AcceptSeatPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { token } = await searchParams;

  const invite = token
    ? await db.seatInvitation.findUnique({
        where: { token },
        select: {
          status: true,
          seatRole: true,
          expiresAt: true,
          email: true,
          owner: { select: { displayName: true, email: true } },
        },
      })
    : null;

  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/login?next=${encodeURIComponent(`/team/accept?token=${token ?? ""}`)}`);
  }

  const valid =
    !!invite && invite.status === "pending" && invite.expiresAt > new Date();
  const ownerName = invite?.owner.displayName || invite?.owner.email || "A member";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-md px-4 py-20 sm:px-6">
        <div className="rounded-[var(--r-card)] border border-border bg-card p-8 text-center">
          {valid ? (
            <AcceptSeatClient token={token!} ownerName={ownerName} seatRole={invite!.seatRole} locale={locale} />
          ) : (
            <>
              <h1 className="font-display text-2xl font-semibold text-foreground">This invite is not valid</h1>
              <p className="mt-3 text-sm text-muted-foreground">
                It may have expired, been revoked, or already been accepted. Ask the team owner to send a new one.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

