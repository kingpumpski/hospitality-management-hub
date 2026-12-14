"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

function BrandMark() {
  return (
    <span className="ghop-signin-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 42 42" fill="none">
        <path d="M21 4.5 36 13v16L21 37.5 6 29V13L21 4.5Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M27.8 17.1a8.1 8.1 0 1 0 1.1 7.4h-7.1v-4.2h11.1v2.1c0 7-5.2 12-12 12a13 13 0 1 1 10.7-20.4l-3.8 2.7Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function SignInExperience() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [videoUnavailable, setVideoUnavailable] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setError("Sign-in is not configured for this environment yet. Please contact your platform administrator.");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError("We couldn't sign you in with those details. Check your email and password, then try again.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("We couldn't complete sign-in. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset() {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Enter your work email first, and we'll send a password reset link if the account is eligible.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Password recovery is not configured for this environment yet.");
      return;
    }

    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });
      if (resetError) {
        setError("We couldn't request a reset link right now. Please try again or contact your administrator.");
      } else {
        setNotice("If an eligible account exists for that address, a password reset link is on its way.");
      }
    } catch {
      setError("We couldn't request a reset link. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ghop-signin-page">
      <section className="ghop-signin-visual" aria-label="A warm welcome to hospitality operations">
        <div className="ghop-signin-video-wrap">
          {!videoUnavailable ? (
            <video
              className="ghop-signin-video"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster="/images/hospitality-reception-poster.jpg"
              onError={() => setVideoUnavailable(true)}
              aria-hidden="true"
            >
              <source src="https://videos.pexels.com/video-files/5378932/5378932-hd_1920_1080_25fps.mp4" type="video/mp4" />
            </video>
          ) : (
            <div className="ghop-signin-video-fallback" role="img" aria-label="Warmly lit luxury hotel reception" />
          )}
        </div>
        <div className="ghop-signin-visual-shade" />
        <div className="ghop-signin-visual-top">
          <a className="ghop-signin-brand" href="/" aria-label="GHOP home">
            <BrandMark />
            <span><strong>GHOP</strong><small>GLOBAL HOSPITALITY OPERATIONS</small></span>
          </a>
          <span className="ghop-signin-edition">THE HOSPITALITY OPERATING SYSTEM</span>
        </div>

        <div className="ghop-signin-story">
          <span className="ghop-signin-overline"><i /> MADE FOR THE ART OF HOSPITALITY</span>
          <h1>Every detail.<br /><em>Beautifully</em> in sync.</h1>
          <p>Bring your people, properties and daily operations together — so every guest experience feels effortless.</p>
          <div className="ghop-signin-proof">
            <div className="ghop-signin-proof-avatars" aria-hidden="true"><span>F</span><span>M</span><span>A</span><span>+</span></div>
            <div><strong>One connected experience</strong><small>From the front desk to the final farewell</small></div>
          </div>
        </div>

        <div className="ghop-signin-visual-footer">
          <span>THOUGHTFULLY CONNECTED HOSPITALITY</span>
          <span>01 — 04 <i /></span>
        </div>
        <div className="ghop-signin-floating-note">
          <span className="ghop-signin-note-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M4 19V9l8-5 8 5v10M8 19v-6h8v6M2 19h20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
          <span><small>THE GUEST EXPERIENCE</small><strong>Starts with your team.</strong></span>
          <span className="ghop-signin-note-spark">✳</span>
        </div>
      </section>

      <section className="ghop-signin-panel">
        <div className="ghop-signin-panel-inner">
          <div className="ghop-signin-mobile-brand"><BrandMark /><strong>GHOP</strong></div>
          <div className="ghop-signin-welcome">
            <span className="ghop-signin-kicker">YOUR WORKSPACE AWAITS</span>
            <h2>Welcome <em>back.</em></h2>
            <p>Sign in to continue creating exceptional experiences.</p>
          </div>

          <form className="ghop-signin-form" onSubmit={handleSubmit}>
            <label htmlFor="ghop-email">Work email</label>
            <div className="ghop-signin-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="m4.5 7 7.5 6 7.5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              <input id="ghop-email" name="email" type="email" autoComplete="username" placeholder="you@yourproperty.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>

            <div className="ghop-signin-password-label">
              <label htmlFor="ghop-password">Password</label>
              <button type="button" className="ghop-signin-text-button" onClick={handlePasswordReset} disabled={busy}>Forgot password?</button>
            </div>
            <div className="ghop-signin-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
              <input id="ghop-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button className="ghop-signin-eye" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>

            {error ? <p className="ghop-signin-feedback error" role="alert">{error}</p> : null}
            {notice ? <p className="ghop-signin-feedback success" role="status">{notice}</p> : null}

            <button className="ghop-signin-submit" type="submit" disabled={busy}>
              <span>{busy ? "SECURELY SIGNING IN…" : "SIGN IN TO YOUR WORKSPACE"}</span>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 12h14m-5.5-5.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </form>

          <div className="ghop-signin-security"><span><svg viewBox="0 0 20 20" fill="none"><path d="M10 2.5 16 5v4.4c0 4-2.5 6.7-6 8.1-3.5-1.4-6-4.1-6-8.1V5l6-2.5Z" stroke="currentColor" strokeWidth="1.4"/><path d="m7.2 9.8 1.8 1.8 3.8-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg> SECURE ACCESS</span><span>Protected by encrypted authentication</span></div>
          <p className="ghop-signin-help">Need access? <a href="mailto:platform-admin@hospitality.example">Contact your platform administrator</a></p>
        </div>
        <footer className="ghop-signin-footer"><span>© {new Date().getFullYear()} GHOP</span><span>BUILT FOR HOSPITALITY, EVERYWHERE.</span></footer>
      </section>
    </main>
  );
}
