"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

export function LoginScreen() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const auth = getSupabase().auth;
    const { error, data } =
      mode === "signin"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (error) setMessage(error.message);
    else if (mode === "signup" && !data.session) setMessage("Check your inbox to confirm your email, then sign in.");
    setBusy(false);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="mb-8">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-2xl text-card">R</div>
        <h1 className="text-3xl font-semibold tracking-tight">Money, mapped.</h1>
        <p className="mt-2 text-ink-soft">Track what you earn, spend, save and invest against your goals.</p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field"
        />
        <input
          type="password"
          required
          minLength={8}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          placeholder="Password (8+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
        />
        <button disabled={busy} className="btn-primary w-full">
          {busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
      {message && <p className="mt-4 text-sm text-ink-soft">{message}</p>}
      <button
        onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        className="mt-6 text-sm text-ink-soft underline underline-offset-4"
      >
        {mode === "signin" ? "First time? Create your account" : "Already have an account? Sign in"}
      </button>
    </div>
  );
}
