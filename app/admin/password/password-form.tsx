"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import styles from "../admin.module.css";

export default function PasswordForm({ recovery = false }: { recovery?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  const token = useRef("");
  const [linkReady, setLinkReady] = useState(false);
  const title = recovery ? "Reset password" : "Change password";

  useEffect(() => {
    if (!recovery) return;
    let pending: AbortController | undefined;
    function verifyLink() {
      if (window.location.hash) {
        token.current = window.location.hash.slice(1);
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      if (!token.current) return;
      pending?.abort();
      pending = new AbortController();
      const { signal } = pending;
      const body = new FormData();
      body.set("action", "checkResetLink");
      body.set("token", token.current);
      fetch("/api/admin", {
        method: "POST", headers: { "X-Store-Admin": "1" }, body, signal,
      }).then(response => response.json()).then(result => {
        if (signal.aborted) return;
        if (result.valid) setLinkReady(true);
        else setError(result.error || "Couldn’t verify the link.");
      }).catch(() => {
        if (!signal.aborted) setError("Couldn’t verify the link. Reopen it to try again.");
      });
    }
    // Opening a link while already on the recovery page only changes the fragment.
    function onHashChange() {
      if (!window.location.hash) return;
      setChanged(false);
      setLinkReady(false);
      setError("");
      verifyLink();
    }
    verifyLink();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      pending?.abort();
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [recovery]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    if (form.get("next") !== form.get("repeat")) {
      setError("New passwords do not match.");
      return;
    }
    form.set("action", recovery ? "resetPassword" : "changePassword");
    if (recovery) form.set("token", token.current);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin", {
        method: "POST", headers: { "X-Store-Admin": "1" }, body: form,
      });
      if (response.status === 401) {
        window.location.replace("/admin");
        return;
      }
      const result = await response.json();
      if (response.ok && result.changed) {
        token.current = "";
        setChanged(true);
      }
      else setError(result.error || "Couldn’t change your password. Try again.");
    } catch {
      setError("Couldn’t confirm the change. Check your connection and sign in again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.owner}>
      <div className={styles.login}>
        <Image src="/ruth-rose-luxe.png" alt="Ruth Rose Luxe" width={98} height={85} unoptimized />
        {changed ? <>
          <h1>Password changed</h1>
          <div className={styles.success} role="status"><Check size={18} />You’re signed out on all devices.</div>
          <button className="primary" onClick={() => window.location.replace("/admin")}>Sign in again</button>
        </> : recovery && !linkReady ? <>
          <h1>Forgot password?</h1>
          {error && <div className={styles.error} role="alert">{error}</div>}
          <p>Contact your store developer through your usual private channel. Once they verify your identity, they can send a single-use link that expires in 15 minutes.</p>
          <small>Already received a link? Open the full link from the original message.</small>
          <Link href="/admin"><ArrowLeft size={16} /> Back to sign in</Link>
        </> : <>
          <h1>{title}</h1>
          <form method="post" onSubmit={submit}>
            {!recovery && <label>Current password
              <input type="password" name="current" required maxLength={256} autoComplete="current-password" />
            </label>}
            <label>New password
              <input type="password" name="next" required minLength={14} maxLength={256} autoComplete="new-password"
                aria-describedby="password-help" />
              <small id="password-help">Use at least 14 characters.</small>
            </label>
            <label>Confirm new password
              <input type="password" name="repeat" required minLength={14} maxLength={256} autoComplete="new-password" />
            </label>
            <small>Changing your password signs you out on all devices.</small>
            {error && <div className={styles.error} role="alert">{error}</div>}
            <button className="primary" disabled={busy}>{busy ? "Saving…" : title}</button>
          </form>
          <Link href="/admin"><ArrowLeft size={16} /> {recovery ? "Back to sign in" : "Back to dashboard"}</Link>
        </>}
      </div>
    </main>
  );
}
