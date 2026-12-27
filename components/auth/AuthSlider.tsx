"use client";

import { useState } from "react";
import Image from "next/image";
import { DM_Sans, Outfit } from "next/font/google";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import "./auth.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--tl-auth-font-body",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--tl-auth-font-head",
});

const AUTH_SLIDES = [
  { src: "/auth/tshirts.jpg", alt: "" },
  { src: "/auth/hoodies.jpg", alt: "" },
  { src: "/auth/polos.jpg", alt: "" },
];

type AuthSliderProps = {
  initialMode?: "signin" | "signup";
};

export function AuthSlider({ initialMode = "signin" }: AuthSliderProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);

  return (
    <main
      className={`tl-auth tl-auth--slider ${dmSans.variable} ${outfit.variable}`}
      data-mode={mode}
    >
      <div className="tl-auth-slides" aria-hidden="true">
        {AUTH_SLIDES.map((slide, index) => (
          <div
            key={slide.src}
            className={`tl-auth-slide tl-auth-slide-${index + 1}`}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              sizes="100vw"
              preload
              fetchPriority={index === 0 ? "high" : "auto"}
            />
          </div>
        ))}
      </div>

      <div className="tl-auth-overlay" aria-hidden="true" />

      <nav className="tl-auth-navbar">
        <div className="tl-auth-brand">
          <Image
            src="/pm-graficos-logo.png"
            alt="PM GRAFICOS"
            width={1302}
            height={927}
            priority
          />
          <span className="tl-auth-brand-name">PM GRAFICOS</span>
        </div>

        <span className="tl-auth-caption">CUSTOM PRINTING STUDIO</span>
      </nav>

      <section className="tl-auth-container">
        <div
          className={`tl-auth-slider ${mode === "signup" ? "is-signup" : ""}`}
          data-mode={mode}
        >
          <div className="tl-auth-forms">
            <div
              className={`tl-auth-form-panel tl-auth-form-panel--signin ${mode === "signin" ? "is-active" : ""}`}
              aria-hidden={mode !== "signin"}
              inert={mode !== "signin" ? true : undefined}
            >
              <header className="tl-auth-heading">
                <span className="tl-auth-eyebrow">YOUR CREATIVE WORKSPACE</span>
                <h1>
                  Welcome
                  <br />
                  <span>Back.</span>
                </h1>
                <p>
                  Sign in to manage your designs, printing orders, and creations.
                </p>
              </header>
              <LoginForm onSwitch={() => setMode("signup")} />
            </div>

            <div
              className={`tl-auth-form-panel tl-auth-form-panel--signup ${mode === "signup" ? "is-active" : ""}`}
              aria-hidden={mode !== "signup"}
              inert={mode !== "signup" ? true : undefined}
            >
              <header className="tl-auth-heading">
                <span className="tl-auth-eyebrow">JOIN OUR CREATIVE COMMUNITY</span>
                <h1>
                  Create
                  <br />
                  <span>Account.</span>
                </h1>
                <p>
                  Start creating, customizing, and managing your own T-shirt
                  printing designs.
                </p>
              </header>
              <RegisterForm onSwitch={() => setMode("signin")} />
            </div>
          </div>

          <div className="tl-auth-cover">
            <div
              className={`tl-auth-cover-content tl-auth-cover-content--signup ${mode === "signin" ? "is-visible" : ""}`}
              inert={mode !== "signin" ? true : undefined}
            >
              <span className="tl-auth-eyebrow">NEW HERE?</span>
              <h2>Join PM GRAFICOS</h2>
              <p>
                Create an account to start designing and managing your printing
                orders.
              </p>

            </div>

            <div
              className={`tl-auth-cover-content tl-auth-cover-content--signin ${mode === "signup" ? "is-visible" : ""}`}
              inert={mode !== "signup" ? true : undefined}
            >
              <span className="tl-auth-eyebrow">WELCOME BACK</span>
              <h2>Already a member?</h2>
              <p>
                Sign in to continue managing your designs and printing orders.
              </p>

            </div>
          </div>
        </div>
      </section>

      <footer className="tl-auth-footer">
        <span>© 2026 PM GRAFICOS</span>
        <span>DESIGNED FOR CREATORS.</span>
      </footer>
    </main>
  );
}