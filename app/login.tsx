"use client";
import { useState } from "react";
import { Send, Eye, EyeOff, ArrowRight, LockKeyhole } from "lucide-react";
export default function Login({ setup }: { setup: boolean }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [show, setShow] = useState(false);
  return (
    <div className="gate">
      <section className="card">
        <div className="logo">
          <i>
            <Send />
          </i>
          <strong>
            DeliveryPilot <u>AI</u>
          </strong>
        </div>
        <div className="flight" />
        <form
          className="stack"
          method="post"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            if (setup && data.get("password") !== data.get("confirm"))
              return setError("Passwords do not match.");
            setBusy(true);
            setError("");
            try {
              const res = await fetch("/api/session", {
                method: "POST",
                headers: { "Content-Type": "application/json", "X-Pilot": "1" },
                body: JSON.stringify({
                  action: setup ? "setup" : "login",
                  name: data.get("name"),
                  password: data.get("password"),
                }),
              });
              if (res.ok) {
                location.replace("/");
                return;
              }
              setError(
                setup
                  ? "Could not create password. Refresh and try again."
                  : "Check your name and password. After five failed attempts, wait one minute.",
              );
            } catch {
              setError("Could not reach DeliveryPilot. Try again.");
            }
            setBusy(false);
          }}
        >
          <div>
            <h1>{setup ? "Create your password" : "Welcome back"}</h1>
            <p>
              {setup
                ? "Set up your personal workspace with 12–128 characters."
                : "Sign in to your meeting workspace."}
            </p>
          </div>
          <label>
            Username
            <input
              required
              name="name"
              autoComplete="username"
              defaultValue="Shanmukh Praveen"
              readOnly={setup}
            />
          </label>
          <label>
            Password
            <div className="password">
              <input
                required
                name="password"
                minLength={12}
                maxLength={128}
                type={show ? "text" : "password"}
                autoComplete={setup ? "new-password" : "current-password"}
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {setup && (
            <label>
              Confirm password
              <input
                required
                name="confirm"
                type="password"
                autoComplete="new-password"
              />
            </label>
          )}
          {error && (
            <div aria-live="assertive" className="warn">
              {error}
            </div>
          )}
          <button disabled={busy} className="primary">
            {busy
              ? "Please wait…"
              : setup
                ? "Create password & sign in"
                : "Sign in"}
            <ArrowRight />
          </button>
          <small>
            <LockKeyhole size={15} /> Personal workspace · Local account
          </small>
        </form>
      </section>
    </div>
  );
}
