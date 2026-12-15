"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import styles from "../admin.module.css";

export default function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    if (form.get("next") !== form.get("repeat")) {
      setError("New passwords do not match.");
      return;
    }
    form.set("action", "changePassword");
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
      if (response.ok && result.changed) setChanged(true);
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
        </> : <>
          <h1>Change password</h1>
          <form method="post" onSubmit={submit}>
            <label>Current password
              <input type="password" name="current" required maxLength={256} autoComplete="current-password" />
            </label>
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
            <button className="primary" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
          </form>
          <Link href="/admin"><ArrowLeft size={16} /> Back to dashboard</Link>
        </>}
      </div>
    </main>
  );
}
