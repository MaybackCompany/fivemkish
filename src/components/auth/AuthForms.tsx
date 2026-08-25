"use client";

import Image from "next/image";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Mail } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { opinlyIdentify, opinlyTrack } from "@/lib/opinly-pixel";
import {
  authRouteWithCallback,
  resolveAuthCallback,
} from "@/components/auth/routing";

type AuthMode = "sign-in" | "sign-up" | "forgot" | "reset";

interface AuthFormsProps {
  mode: AuthMode;
  locale: string;
  token?: string;
  callbackUrl?: string;
  initialError?: string | null;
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

type FetchRequest = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

type AuthRequestResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export async function requestAuthJson<T>(
  endpoint: string,
  body: Record<string, unknown>,
  request: FetchRequest = fetch,
): Promise<AuthRequestResult<T>> {
  try {
    const response = await request(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status === 429) {
      return { ok: false, error: rateLimitMessage(response) };
    }
    if (!response.ok) {
      return { ok: false, error: await parseApiError(response) };
    }
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return {
      ok: false,
      error: "We couldn't reach the server. Check your connection and try again.",
    };
  }
}

export async function requestVerificationCodeResend(
  email: string,
  locale: string,
  request: FetchRequest = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const response = await request("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, locale }),
    });

    if (response.status === 429) {
      return { ok: false, error: rateLimitMessage(response) };
    }
    if (!response.ok) {
      return { ok: false, error: await parseApiError(response) };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "We couldn't send a new code. Check your connection and try again.",
    };
  }
}

export function SocialButtons({
  locale,
  callbackUrl,
  onBeforeSignIn,
  tailarkLogin = false,
}: {
  locale?: string;
  callbackUrl?: string;
  onBeforeSignIn?: () => void;
  tailarkLogin?: boolean;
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
    <div
      className={tailarkLogin ? "grid grid-cols-2 gap-3" : "grid grid-cols-1 gap-2"}
      aria-label="Sign in options"
    >
      {socialProviders.map((provider) => {
        const isLoading = configuredProviders === null;
        const isConfigured = Boolean(configuredProviders?.[provider.id]);

        if (isLoading || !isConfigured) {
          return (
            <Button
              key={provider.id}
              type="button"
              variant="outline"
              disabled
              title={
                isLoading
                  ? `Checking ${provider.label} OAuth`
                  : `${provider.label} OAuth is not configured yet`
              }
              className="w-full"
            >
              <Image
                src={provider.logo}
                alt=""
                width={18}
                height={18}
                className="size-[18px] object-contain"
              />
              <span>{provider.label}</span>
            </Button>
          );
        }

        return (
          <Button
            key={provider.id}
            type="button"
            variant="outline"
            disabled={pendingProvider !== null}
            onClick={() => {
              onBeforeSignIn?.();
              setPendingProvider(provider.id);
              void signIn(provider.id, {
                callbackUrl: resolveAuthCallback(locale ?? "en", callbackUrl),
              });
            }}
            className="w-full"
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
          </Button>
        );
      })}
      {tailarkLogin ? (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => document.getElementById("email")?.focus()}
        >
          <Mail />
          Email
        </Button>
      ) : null}
    </div>
  );
}

function Divider({ tailarkLogin = false }: { tailarkLogin?: boolean }) {
  if (tailarkLogin) {
    return (
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="bg-border border-card h-0.5 border-b" />
        <div className="text-muted-foreground text-center text-xs uppercase">
          or continue with
        </div>
        <div className="bg-border border-card h-0.5 border-b" />
      </div>
    );
  }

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
  invalid = false,
  describedBy,
  tailarkLogin = false,
}: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
  tailarkLogin?: boolean;
}) {
  if (tailarkLogin) {
    return (
      <div className="space-y-2.5">
        <label htmlFor={id} className="block">
          {label}
        </label>
        <Input
          id={id}
          name={id}
          type={type}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          required
        />
      </div>
    );
  }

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
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="w-full rounded-lg border border-border bg-foreground/5 px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand/70 focus:bg-brand/10"
        required
      />
    </div>
  );
}

function StatusMessage({ state, id }: { state: SubmitState; id?: string }) {
  if (!state.error && !state.success) return null;
  return (
    <div
      id={id}
      role={state.error ? "alert" : "status"}
      aria-live={state.error ? "assertive" : "polite"}
      className={`rounded-lg border px-4 py-3 text-sm ${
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
  tailarkLogin = false,
}: {
  children: string;
  loading: boolean;
  tailarkLogin?: boolean;
}) {
  if (tailarkLogin) {
    return (
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? (
          <>
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {children}…
          </>
        ) : (
          children
        )}
      </Button>
    );
  }

  return (
    <button
      type="submit"
      disabled={loading}
      className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {loading ? (
        <>
          <Loader2 className="mr-2 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {children}…
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function SignInForm({
  locale,
  callbackUrl,
  initialError,
}: {
  locale: string;
  callbackUrl?: string;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<SubmitState>(() => ({
    ...initialState,
    error: initialError ?? null,
  }));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const result = await requestAuthJson<{ redirectTo?: string }>(
      "/api/auth/password-login",
      { email, password, locale },
    );
    if (!result.ok) {
      setState({ loading: false, error: result.error, success: null });
      return;
    }

    router.push(resolveAuthCallback(locale, callbackUrl, result.data.redirectTo));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <SocialButtons locale={locale} callbackUrl={callbackUrl} tailarkLogin />
      <Divider tailarkLogin />
      <form action="" className="space-y-6" onSubmit={onSubmit}>
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={setEmail}
          invalid={Boolean(state.error)}
          describedBy={state.error ? "sign-in-status" : undefined}
          tailarkLogin
        />
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block">
              Password
            </label>
            <Link
              href={authRouteWithCallback(locale, "/forgot-password", callbackUrl)}
              className="text-muted-foreground hover:text-primary text-sm"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(state.error) || undefined}
            aria-describedby={state.error ? "sign-in-status" : undefined}
            required
          />
        </div>
        <StatusMessage state={state} id="sign-in-status" />
        <PrimaryButton loading={state.loading} tailarkLogin>
          Sign in
        </PrimaryButton>
      </form>
    </div>
  );
}

export function SignUpForm({
  locale,
  callbackUrl,
}: {
  locale: string;
  callbackUrl?: string;
}) {
  const [state, setState] = useState<SubmitState>(initialState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<"form" | "code">("form");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const result = await requestAuthJson<Record<string, never>>(
      "/api/auth/register",
      { email, password, locale },
    );
    if (!result.ok) {
      setState({ loading: false, error: result.error, success: null });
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
        <VerifyCodeForm locale={locale} email={email} callbackUrl={callbackUrl} />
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
    <div className="space-y-6">
      <SocialButtons locale={locale} callbackUrl={callbackUrl} tailarkLogin />
      <Divider tailarkLogin />
      <form action="" className="space-y-6" onSubmit={onSubmit}>
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={setEmail}
          invalid={Boolean(state.error)}
          describedBy={state.error ? "sign-up-status" : undefined}
          tailarkLogin
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create your password"
          value={password}
          onChange={setPassword}
          invalid={Boolean(state.error)}
          describedBy={state.error ? "sign-up-status" : undefined}
          tailarkLogin
        />
        <StatusMessage state={state} id="sign-up-status" />
        <PrimaryButton loading={state.loading} tailarkLogin>
          Create account
        </PrimaryButton>
      </form>
    </div>
  );
}

// Step 2 of signup: the user types the 6-digit code emailed by /register.
// Verifying the code finalizes the account (emailVerified) and establishes the
// session in one round-trip, so there is no separate sign-in step.
function VerifyCodeForm({
  locale,
  email,
  callbackUrl,
}: {
  locale: string;
  email: string;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [state, setState] = useState<SubmitState>(initialState);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const result = await requestAuthJson<{ redirectTo?: string }>(
      "/api/auth/verify-code",
      { email, code, locale },
    );
    if (!result.ok) {
      setState({ loading: false, error: result.error, success: null });
      return;
    }

    setState({ loading: false, error: null, success: "Verified. Taking you in..." });
    router.push(resolveAuthCallback(locale, callbackUrl, result.data.redirectTo));
    router.refresh();
  }

  async function onResend() {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setState({ loading: false, error: null, success: null });

    const result = await requestVerificationCodeResend(email, locale);
    setResending(false);
    if (!result.ok) {
      setState({ loading: false, error: result.error, success: null });
      return;
    }

    // A failed request must remain immediately retryable. The success message
    // and cooldown begin only after the endpoint confirms a 2xx response.
    setCooldown(60);
    setState({ loading: false, error: null, success: "New code sent. Check your inbox." });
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
          aria-invalid={Boolean(state.error) || undefined}
          aria-describedby={state.error ? "verification-status" : undefined}
          className="w-full rounded-lg border border-border bg-foreground/5 px-4 py-3 text-center text-lg font-semibold tracking-[0.5em] text-foreground outline-none transition-colors placeholder:tracking-[0.5em] placeholder:text-muted-foreground focus:border-brand/70 focus:bg-brand/10"
          required
        />
      </div>
      <StatusMessage state={state} id="verification-status" />
      <PrimaryButton loading={state.loading}>Verify and continue</PrimaryButton>
      <button
        type="button"
        onClick={onResend}
        disabled={resending || cooldown > 0}
        className="w-full text-center text-sm font-semibold text-brand transition-colors hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
      >
        {resending
          ? "Sending new code..."
          : cooldown > 0
            ? `Resend code in ${cooldown}s`
            : "Resend code"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm({
  locale,
}: {
  locale: string;
}) {
  const [state, setState] = useState<SubmitState>(initialState);
  const [email, setEmail] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    const result = await requestAuthJson<Record<string, never>>(
      "/api/auth/request-password-reset",
      { email, locale },
    );
    if (!result.ok) {
      setState({ loading: false, error: result.error, success: null });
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
      invalid={Boolean(state.error)}
      describedBy={state.error ? "forgot-password-status" : undefined}
      />
      <StatusMessage state={state} id="forgot-password-status" />
      <PrimaryButton loading={state.loading}>Send reset link</PrimaryButton>
    </form>
  );
}

export function ResetPasswordForm({
  locale,
  token,
  callbackUrl,
}: {
  locale: string;
  token?: string;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<SubmitState>(initialState);
  const [password, setPassword] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });

    if (!token) {
      setState({
        loading: false,
        error: "This reset link is missing or invalid. Request a new link.",
        success: null,
      });
      return;
    }

    const result = await requestAuthJson<Record<string, never>>(
      "/api/auth/reset-password",
      { token, password },
    );
    if (!result.ok) {
      setState({ loading: false, error: result.error, success: null });
      return;
    }

    setState({ loading: false, error: null, success: "Password updated. Redirecting..." });
    setTimeout(
      () => router.push(authRouteWithCallback(locale, "/sign-in", callbackUrl)),
      800,
    );
  }

  if (!token) {
    return (
      <div className="space-y-5">
        <StatusMessage
          state={{
            loading: false,
            error: "This reset link is missing or invalid. Request a new link.",
            success: null,
          }}
        />
        <Link
          href={authRouteWithCallback(locale, "/forgot-password", callbackUrl)}
          className="flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Request a new link
        </Link>
      </div>
    );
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
      invalid={Boolean(state.error)}
      describedBy={state.error ? "reset-password-status" : undefined}
      />
      <StatusMessage state={state} id="reset-password-status" />
      <PrimaryButton loading={state.loading}>Update password</PrimaryButton>
    </form>
  );
}

export function AuthForm({
  mode,
  locale,
  token,
  callbackUrl,
  initialError,
}: AuthFormsProps) {
  if (mode === "sign-up") {
    return <SignUpForm locale={locale} callbackUrl={callbackUrl} />;
  }
  if (mode === "forgot") {
    return <ForgotPasswordForm locale={locale} />;
  }
  if (mode === "reset") {
    return (
      <ResetPasswordForm
        locale={locale}
        token={token}
        callbackUrl={callbackUrl}
      />
    );
  }
  return (
    <SignInForm
      locale={locale}
      callbackUrl={callbackUrl}
      initialError={initialError}
    />
  );
}
