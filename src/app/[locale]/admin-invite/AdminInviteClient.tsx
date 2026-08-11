"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { localePathPrefix } from "@/i18n/config";

type Status = "loading" | "success" | "signin" | "error";

interface AdminInviteClientProps {
  locale: string;
}

interface AcceptResponse {
  ok?: boolean;
  error?: string;
}

export default function AdminInviteClient({ locale }: AdminInviteClientProps) {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [status, setStatus] = useState<Status>("loading");
  const [errorText, setErrorText] = useState<string>("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setErrorText("This link is missing its invite token.");
      return;
    }

    let cancelled = false;

    async function accept(): Promise<void> {
      try {
        const res = await fetch("/api/admin/invite-accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data: AcceptResponse = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (res.status === 401) {
          setStatus("signin");
          return;
        }
        if (!res.ok || !data.ok) {
          setStatus("error");
          setErrorText(data.error ?? "Something went wrong. Try again.");
          return;
        }
        setStatus("success");
      } catch {
        if (cancelled) return;
        setStatus("error");
        setErrorText("Network error. Try again.");
      }
    }

    void accept();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const signInHref = `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(
    `${localePathPrefix(locale)}/admin-invite?token=${token}`,
  )}`;
  const adminHref = `${localePathPrefix(locale)}/admin`;

  return (
    <main
      id="main-content"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#0b0b0f",
        color: "#e5e7eb",
        fontFamily: "'Segoe UI', Roboto, system-ui, sans-serif",
      }}
    >
      <section
        aria-live="polite"
        style={{
          width: "100%",
          maxWidth: "440px",
          background: "#15151c",
          border: "1px solid #26262f",
          borderRadius: "12px",
          padding: "28px",
        }}
      >
        <h1 style={{ margin: "0 0 12px", fontSize: "20px", fontWeight: 700, color: "#ffffff" }}>
          Admin team invite
        </h1>

        {status === "loading" && (
          <p style={{ margin: 0, fontSize: "15px", lineHeight: 1.6, color: "#9ca3af" }}>
            Checking your invite, one moment.
          </p>
        )}

        {status === "success" && (
          <>
            <p style={{ margin: "0 0 16px", fontSize: "15px", lineHeight: 1.6 }}>
              You are now on the admin team.
            </p>
            <Link
              href={adminHref}
              aria-label="Go to the admin dashboard"
              style={linkButtonStyle}
            >
              Go to admin
            </Link>
          </>
        )}

        {status === "signin" && (
          <>
            <p style={{ margin: "0 0 16px", fontSize: "15px", lineHeight: 1.6, color: "#9ca3af" }}>
              Sign in with the invited email, then reopen this link to accept.
            </p>
            <Link
              href={signInHref}
              aria-label="Go to the sign-in page"
              style={linkButtonStyle}
            >
              Sign in
            </Link>
          </>
        )}

        {status === "error" && (
          <p
            role="alert"
            style={{ margin: 0, fontSize: "15px", lineHeight: 1.6, color: "#fca5a5" }}
          >
            {errorText}
          </p>
        )}
      </section>
    </main>
  );
}

const linkButtonStyle: React.CSSProperties = {
  display: "inline-block",
  background: "#0091FF",
  color: "#ffffff",
  padding: "10px 20px",
  borderRadius: "8px",
  textDecoration: "none",
  fontWeight: 600,
  fontSize: "14px",
};

