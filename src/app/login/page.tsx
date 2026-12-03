"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Clapperboard, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [setupReady, setSetupReady] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Session check failed.");
        return response.json() as Promise<{ configured?: boolean }>;
      })
      .then((data) => { if (active) setSetupReady(data.configured === true); })
      .catch(() => { if (active) setSetupReady(null); });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to sign in. Please try again.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Could not connect to STORYFORGE. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-brand-mark"><Clapperboard size={23} /></div>
          <div>
            <div className="login-brand-name">STORYFORGE <span>AI</span></div>
            <div className="login-brand-caption">CREATOR STUDIO</div>
          </div>
        </div>

        <div className="login-lock"><LockKeyhole size={21} /></div>
        <div className="login-eyebrow">PRIVATE WORKSPACE</div>
        <h1>Welcome back.</h1>
        <p className="login-description">Sign in to continue to your STORYFORGE creator workspace.</p>

        {setupReady === false && <div className="login-setup-warning" role="status"><AlertCircle size={17} /><div><strong>Sign-in setup is incomplete</strong><p>The app owner must add STORYFORGE_ACCESS_PASSWORD and STORYFORGE_SESSION_SECRET (32+ characters) in Vercel → Project Settings → Environment Variables, then redeploy.</p></div></div>}

        <form onSubmit={submit} className="login-form">
          <label htmlFor="storyforge-password">Workspace password</label>
          <div className="login-password-wrap">
            <input
              id="storyforge-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your access password"
              autoComplete="current-password"
              autoFocus
              required
              maxLength={200}
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {error && <div className="login-error" role="alert"><AlertCircle size={16} />{error}</div>}
          <button className="login-submit" type="submit" disabled={busy || !password}>
            {busy ? "Signing in…" : "Sign in to STORYFORGE"} <ArrowRight size={17} />
          </button>
        </form>

        <div className="login-security"><ShieldCheck size={16} /><span>Protected workspace · Secure session · Sign-in required</span></div>
        <div className="login-footer">© 2026 STORYFORGE AI</div>
      </div>
      <div className="login-side-note"><span /> YOUR STORY. YOUR STUDIO. YOUR WORKFLOW.</div>
    </main>
  );
}
