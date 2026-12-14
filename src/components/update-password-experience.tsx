"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function UpdatePasswordExperience() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 10) {
      setError("Choose a password with at least 10 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Password updates are not configured for this environment.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError("This password reset link may have expired. Request a new link and try again.");
      } else {
        setComplete(true);
        window.setTimeout(() => router.replace("/sign-in"), 1800);
      }
    } catch {
      setError("We couldn't update your password. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ghop-password-page">
      <section className="ghop-password-card">
        <span className="ghop-signin-brand-mark"><svg viewBox="0 0 42 42" fill="none"><path d="M21 4.5 36 13v16L21 37.5 6 29V13L21 4.5Z" stroke="currentColor" strokeWidth="1.5"/><path d="M27.8 17.1a8.1 8.1 0 1 0 1.1 7.4h-7.1v-4.2h11.1v2.1c0 7-5.2 12-12 12a13 13 0 1 1 10.7-20.4l-3.8 2.7Z" fill="currentColor"/></svg></span>
        <span className="ghop-signin-kicker">ACCOUNT SECURITY</span>
        <h1>Set a new password</h1>
        <p>Choose a strong password to secure your hospitality workspace.</p>
        {complete ? (
          <div className="ghop-signin-feedback success" role="status">Your password has been updated. Taking you back to sign in…</div>
        ) : (
          <form className="ghop-signin-form" onSubmit={handleSubmit}>
            <label htmlFor="new-password">New password</label>
            <div className="ghop-signin-input-wrap"><input id="new-password" type="password" autoComplete="new-password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="At least 10 characters"/></div>
            <label htmlFor="confirm-password" style={{ marginTop: 20 }}>Confirm new password</label>
            <div className="ghop-signin-input-wrap"><input id="confirm-password" type="password" autoComplete="new-password" minLength={10} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required placeholder="Enter the password again"/></div>
            {error ? <p className="ghop-signin-feedback error" role="alert">{error}</p> : null}
            <button className="ghop-signin-submit" type="submit" disabled={busy}><span>{busy ? "UPDATING PASSWORD…" : "UPDATE PASSWORD"}</span><span aria-hidden="true">→</span></button>
          </form>
        )}
        <Link className="ghop-password-back" href="/sign-in">Back to sign in</Link>
      </section>
    </main>
  );
}
