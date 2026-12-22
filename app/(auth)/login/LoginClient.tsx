"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Mark from "@/components/Mark";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/authClient";
import { errorMessage } from "@/lib/errors";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [registerOverride, setRegister] = useState<boolean | null>(null);
  const register = registerOverride ?? params.get("mode") === "signup";
  const [visible, show] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let mounted = true;
    auth
      .getSession()
      .then((session) => {
        if (mounted && session) router.replace("/dashboard");
      })
      .catch((error) => {
        if (mounted) setError(errorMessage(error));
      });
    return () => {
      mounted = false;
    };
  }, [router]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      await auth.signIn(email, password, register);
      router.replace(register ? "/onboarding" : "/dashboard");
    } catch (error) {
      setError(errorMessage(error));
      setLoading(false);
    }
  };

  return (
    <main className="entry">
      <div className="entry-panel">
        <Link href="/" className="entry-brand">
          <Mark />
          FinDash
        </Link>
        <div className="entry-form">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Save research pages, pin forecasts and track your portfolio. No market data key needed."
              : "Sign in to open your saved research and dashboards."}
          </p>
          <form onSubmit={submit}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <label htmlFor="password">Password</label>
            <div className="password">
              <input
                id="password"
                type={visible ? "text" : "password"}
                placeholder={
                  register ? "Choose a password" : "Enter your password"
                }
                autoComplete={register ? "new-password" : "current-password"}
                required
                minLength={10}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {register && (
              <p className="hint">
                {password.length < 10
                  ? "Use at least 10 characters."
                  : "✓ Minimum length met."}{" "}
                Save it somewhere safe. Email reset is unavailable.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="submit" disabled={loading}>
              {loading
                ? "Opening workspace…"
                : register
                  ? "Create account"
                  : "Sign in"}{" "}
              <ArrowRight size={17} />
            </button>
          </form>
          <button
            className="switch-mode"
            disabled={loading}
            onClick={() => {
              setRegister(!register);
              show(false);
              setError(null);
            }}
          >
            {register
              ? "Already have an account? Sign in"
              : "New here? Create an account"}
          </button>
          <p className="hint text-center">
            Device pages stay here until you choose to copy them.{" "}
            <Link className="underline" href="/privacy">
              Privacy
            </Link>
          </p>
        </div>
        <Link className="skip" href="/">
          <ArrowLeft size={16} />
          Continue without an account
        </Link>
      </div>
      <section className="auth-art">
        <h2>A place to think in numbers.</h2>
        <p>
          Read a filing, test an assumption and keep the reasoning beside your
          forecast.
        </p>
      </section>
    </main>
  );
}
