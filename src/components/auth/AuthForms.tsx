"use client";

import Image from "next/image";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { opinlyIdentify, opinlyTrack } from "@/lib/opinly-pixel";
import { localePathPrefix } from "@/i18n/config";

type AuthMode = "sign-in" | "sign-up" | "forgot" | "reset";

interface AuthFormsProps {
  mode: AuthMode;
  locale: string;
  token?: string;
}

interface SubmitState {
  loading: boolean;
  error: string | null;
  success: string | null;
}

const initialState: SubmitState = {
  loading: false,
  error: null,
  success: null,
};

// Only two ways in: Discord OAuth and email + password.
const socialProviders = [
  { id: "discord", label: "Discord", logo: "/logos/brands/discord.svg" },
] as const;

type SocialProviderId = (typeof socialProviders)[number]["id"];
type ProviderMap = Partial<Record<SocialProviderId, unknown>>;

function callbackFor(locale: string): string {
  return `${localePathPrefix(locale)}/dashboard`;
}

async function parseApiError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? "Something went wrong. Please try again.";
  } catch {
    return "Something went wrong. Please try again.";
  }
}

function rateLimitMessage(response: Response): string {
  const retryAfter = Number(response.headers.get("Retry-After"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    const minutes = Math.ceil(retryAfter / 60);
    return `Too many requests. Please wait about ${minutes} minute${
      minutes === 1 ? "" : "s"
    } before trying again.`;
  }
  return "Too many requests. Please wait a moment before trying again.";
}

export function SocialButtons({
  locale,
  callbackUrl,
  onBeforeSignIn,
}: {
  locale?: string;
  callbackUrl?: string;
  onBeforeSignIn?: () => void;
}) {
  const [configuredProviders, setConfiguredProviders] =
    useState<ProviderMap | null>(null);
  const [pendingProvider, setPendingProvider] =
    useState<SocialProviderId | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/providers")
      .then((response) => (response.ok ? response.json() : null))
      .then((providers: ProviderMap | null) => {
        if (!cancelled) setConfiguredProviders(providers ?? {});
      })
      .catch(() => {
        if (!cancelled) setConfiguredProviders({});
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-2" aria-label="Social sign in options">
      {socialProviders.map((provider) => {
        const isLoading = configuredProviders === null;
        const isConfigured = Boolean(configuredProviders?.[provider.id]);

        if (isLoading || !isConfigured) {
          return (
            <button
              key={provider.id}
              type="button"
              disabled
              title={
                isLoading
                  ? `Checking ${provider.label} OAuth`
                  : `${provider.label} OAuth is not configured yet`
              }
              className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-2 text-sm font-semibold text-foreground opacity-75"
            >
              <Image
                src={provider.logo}
                alt=""
                width={18}
                height={18}
                className="size-[18px] object-contain"
              />
              <span>{provider.label}</span>
            </button>
          );
        }

        return (
          <button
            key={provider.id}
            type="button"
            disabled={pendingProvider !== null}
            onClick={() => {
              onBeforeSignIn?.();
              setPendingProvider(provider.id);
              void signIn(provider.id, {
                callbackUrl: callbackUrl ?? callbackFor(locale ?? "en"),
              });
            }}
            className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-border bg-card px-2 text-sm font-semibold text-foreground transition-colors hover:bg-card/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Image
              src={provider.logo}
              alt=""
              width={18}
              height={18}
              className="size-[18px] object-contain"
            />
            <span>
              {pendingProvider === provider.id ? "Opening..." : provider.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Divider() {
  return (
    <div className="relative flex items-center justify-center py-1">
      <span className="h-px w-full bg-border" />
      <span className="absolute bg-card px-3 text-xs font-medium text-muted-foreground">
        or
      </span>
    </div>
  );
}

function Field({
  id,
  label,
  type,
  autoComplete,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold text-foreground" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-border bg-foreground/5 px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand/70 focus:bg-brand/10"
        required
      />
    </div>
  );
}

function StatusMessage({ state }: { state: SubmitState }) {
  if (!state.error && !state.success) return null;
  return (
    <div
      role={state.error ? "alert" : "status"}
      className={`rounded-2xl border px-4 py-3 text-sm ${
        state.error
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-success/30 bg-success/10 text-success"
      }`}
    >
      {state.error ?? state.success}
    </div>
  );
}

function PrimaryButton({
  children,
  loading,
}: {
  children: string;
  loading: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex w-full items-center justify-center rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {loading ? "Please wait..." : children}
    </button>
  );
}

export function SignInForm({ locale }: { locale: string }) {
  const router = useRouter();
  const [state, setState] = useState<SubmitState>(initialState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const response = await fetch("/api/auth/password-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, locale }),
    });

    if (!response.ok) {
      setState({ loading: false, error: await parseApiError(response), success: null });
      return;
    }

    const data = (await response.json()) as { redirectTo?: string };
    router.push(data.redirectTo ?? callbackFor(locale));
    router.refresh();
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <SocialButtons locale={locale} />
      <Divider />
      <Field
        id="email"
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={setEmail}
      />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={setPassword}
      />
      <div className="flex justify-end text-sm">
        <Link href={`${localePathPrefix(locale)}/forgot-password`} className="font-medium text-brand hover:underline">
          Forgot password?
        </Link>
      </div>
      <StatusMessage state={state} />
      <PrimaryButton loading={state.loading}>Sign in</PrimaryButton>
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href={`${localePathPrefix(locale)}/sign-up`} className="font-semibold text-foreground hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ locale }: { locale: string }) {
  const [state, setState] = useState<SubmitState>(initialState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<"form" | "code">("form");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, locale }),
    });

    if (!response.ok) {
      setState({ loading: false, error: await parseApiError(response), success: null });
      return;
    }

    // Account row + password are now stored (unverified). Move to the code
    // screen; entering the emailed code verifies the account and signs in.
    //
    // Identify first so the sign_up conversion lands on a visitor already
    // linked to this email — the account exists at this point even though the
    // code screen is still ahead.
    opinlyIdentify({ email });
    opinlyTrack("sign_up", { method: "email" });
    setState(initialState);
    setPhase("code");
  }

  if (phase === "code") {
    return (
      <div className="space-y-5">
        <VerifyCodeForm locale={locale} email={email} />
        <p className="text-center text-sm text-muted-foreground">
          Wrong email?{" "}
          <button
            type="button"
            onClick={() => setPhase("form")}
            className="font-semibold text-foreground hover:underline"
          >
            Go back
          </button>
        </p>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <SocialButtons locale={locale} />
      <Divider />
      <Field
        id="email"
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={setEmail}
      />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={setPassword}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        We email you a 6-digit code to confirm your address. It is free to create
        an account — no plan required.
      </p>
      <StatusMessage state={state} />
      <PrimaryButton loading={state.loading}>Create account</PrimaryButton>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`${localePathPrefix(locale)}/sign-in`} className="font-semibold text-foreground hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

// Step 2 of signup: the user types the 6-digit code emailed by /register.
// Verifying the code finalizes the account (emailVerified) and establishes the
// session in one round-trip, so there is no separate sign-in step.
function VerifyCodeForm({ locale, email }: { locale: string; email: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [state, setState] = useState<SubmitState>(initialState);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const response = await fetch("/api/auth/verify-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, locale }),
    });

    if (response.status === 429) {
      setState({ loading: false, error: rateLimitMessage(response), success: null });
      return;
    }

    if (!response.ok) {
      setState({ loading: false, error: await parseApiError(response), success: null });
      return;
    }

    const data = (await response.json()) as { redirectTo?: string };
    setState({ loading: false, error: null, success: "Verified. Taking you in..." });
    router.push(data.redirectTo ?? callbackFor(locale));
    router.refresh();
  }

  async function onResend() {
    if (cooldown > 0) return;
    setCooldown(60);
    setState({ loading: false, error: null, success: "New code sent. Check your inbox." });
    await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, locale }),
    }).catch(() => {
      // A failed resend just leaves the cooldown running; the user can retry.
    });
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <p className="text-sm text-muted-foreground">
        Enter the 6-digit code we sent to{" "}
        <span className="font-semibold text-foreground">{email}</span>.
      </p>
      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground" htmlFor="code">
          Verification code
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          autoFocus
          placeholder="123456"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          className="w-full rounded-2xl border border-border bg-foreground/5 px-4 py-3 text-center text-lg font-semibold tracking-[0.5em] text-foreground outline-none transition-colors placeholder:tracking-[0.5em] placeholder:text-muted-foreground focus:border-brand/70 focus:bg-brand/10"
          required
        />
      </div>
      <StatusMessage state={state} />
      <PrimaryButton loading={state.loading}>Verify and continue</PrimaryButton>
      <button
        type="button"
        onClick={onResend}
        disabled={cooldown > 0}
        className="w-full text-center text-sm font-semibold text-brand transition-colors hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
      >
        {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm({ locale }: { locale: string }) {
  const [state, setState] = useState<SubmitState>(initialState);
  const [email, setEmail] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const response = await fetch("/api/auth/request-password-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, locale }),
    });

    if (!response.ok) {
      setState({ loading: false, error: await parseApiError(response), success: null });
      return;
    }

    setState({
      loading: false,
      error: null,
      success: "If that account exists, a reset link is on the way.",
    });
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <Field
        id="email"
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={setEmail}
      />
      <StatusMessage state={state} />
      <PrimaryButton loading={state.loading}>Send reset link</PrimaryButton>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href={`${localePathPrefix(locale)}/sign-in`} className="font-semibold text-foreground hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ locale, token }: { locale: string; token?: string }) {
  const router = useRouter();
  const [state, setState] = useState<SubmitState>(initialState);
  const [password, setPassword] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });

    if (!response.ok) {
      setState({ loading: false, error: await parseApiError(response), success: null });
      return;
    }

    setState({ loading: false, error: null, success: "Password updated. Redirecting..." });
    setTimeout(() => router.push(`${localePathPrefix(locale)}/sign-in`), 800);
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <Field
        id="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={setPassword}
      />
      <StatusMessage state={state} />
      <PrimaryButton loading={state.loading}>Update password</PrimaryButton>
    </form>
  );
}

export function AuthForm({ mode, locale, token }: AuthFormsProps) {
  if (mode === "sign-up") return <SignUpForm locale={locale} />;
  if (mode === "forgot") return <ForgotPasswordForm locale={locale} />;
  if (mode === "reset") return <ResetPasswordForm locale={locale} token={token} />;
  return <SignInForm locale={locale} />;
}

