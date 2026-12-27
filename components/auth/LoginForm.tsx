"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { login, type AuthState } from "@/app/actions/auth";

const initialState: AuthState = {};

type LoginFormProps = {
  onSwitch?: () => void;
};

export function LoginForm({ onSwitch }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);

  return (
    <>
      <form action={formAction} className="tl-auth-form">
        <div className="tl-auth-group">
          <label htmlFor="signin-email">Email Address</label>
          <input
            id="signin-email"
            name="email"
            type="email"
            placeholder="name@example.com"
            required
            autoComplete="email"
          />
        </div>

        <div className="tl-auth-group">
          <div className="tl-auth-password-label">
            <label htmlFor="signin-password">Password</label>
            <button
              type="button"
              className="tl-auth-link-button"
              onClick={() => setShowForgotHint((value) => !value)}
              aria-expanded={showForgotHint}
            >
              Forgot password?
            </button>
          </div>

          <div className="tl-auth-password-input">
            <input
              id="signin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              className="tl-auth-show-password"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {showForgotHint ? (
            <p className="tl-auth-hint" role="status">
              Password resets are handled by the studio staff. Please contact the
              shop to reset your password.
            </p>
          ) : null}
        </div>

        {state.error ? (
          <p className="tl-auth-error" role="alert">
            {state.error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className="tl-auth-submit">
          {pending ? (
            "Signing in..."
          ) : (
            <>
              Sign In <span aria-hidden="true">→</span>
            </>
          )}
        </button>
      </form>

      <div className="tl-auth-card-footer">
        <span>Don&apos;t have an account?</span>
        {onSwitch ? (
          <button
            type="button"
            className="tl-auth-link-button"
            onClick={onSwitch}
          >
            Create account
          </button>
        ) : (
          <Link href="/register">Create account</Link>
        )}
      </div>
    </>
  );
}
