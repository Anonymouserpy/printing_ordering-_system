"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { register, type AuthState } from "@/app/actions/auth";

const initialState: AuthState = {};

type RegisterFormProps = {
  onSwitch?: () => void;
};

export function RegisterForm({ onSwitch }: RegisterFormProps) {
  const [state, formAction, pending] = useActionState(register, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <>
      <form action={formAction} className="tl-auth-form">
        <div className="tl-auth-group">
          <label htmlFor="signup-name">Full Name</label>
          <input
            id="signup-name"
            name="name"
            type="text"
            placeholder="Enter your full name"
            required
            autoComplete="name"
          />
        </div>

        <div className="tl-auth-group">
          <label htmlFor="signup-email">Email (Gmail)</label>
          <input
            id="signup-email"
            name="email"
            type="email"
            placeholder="name@gmail.com"
            required
            autoComplete="email"
          />
        </div>

        <div className="tl-auth-group">
          <label htmlFor="signup-password">Password</label>
          <div className="tl-auth-password-input">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              required
              minLength={6}
              autoComplete="new-password"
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
        </div>

        <div className="tl-auth-group">
          <label htmlFor="signup-confirmPassword">Confirm Password</label>
          <div className="tl-auth-password-input">
            <input
              id="signup-confirmPassword"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              placeholder="Confirm your password"
              required
              minLength={6}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="tl-auth-show-password"
              onClick={() => setShowConfirm((value) => !value)}
              aria-label={showConfirm ? "Hide password" : "Show password"}
              title={showConfirm ? "Hide password" : "Show password"}
            >
              {showConfirm ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {state.error ? (
          <p className="tl-auth-error" role="alert">
            {state.error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className="tl-auth-submit">
          {pending ? (
            "Creating account..."
          ) : (
            <>
              Create Account <span aria-hidden="true">→</span>
            </>
          )}
        </button>
      </form>

      <div className="tl-auth-card-footer">
        <span>Already have an account?</span>
        {onSwitch ? (
          <button
            type="button"
            className="tl-auth-link-button"
            onClick={onSwitch}
          >
            Sign in
          </button>
        ) : (
          <Link href="/login">Sign in</Link>
        )}
      </div>
    </>
  );
}
