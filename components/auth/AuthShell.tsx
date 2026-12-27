import Image from "next/image";
import { DM_Sans, Outfit } from "next/font/google";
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

type AuthShellProps = {
  variant: "login" | "register";
  eyebrow: string;
  titleLineOne: string;
  titleLineTwo: string;
  description: string;
  captionIndex: string;
  captionText: string;
  children: React.ReactNode;
};

export function AuthShell({
  variant,
  eyebrow,
  titleLineOne,
  titleLineTwo,
  description,
  captionIndex,
  captionText,
  children,
}: AuthShellProps) {
  return (
    <main className={`tl-auth tl-auth--${variant} ${dmSans.variable} ${outfit.variable}`}>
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
        <div className="tl-auth-card">
          <header className="tl-auth-heading">
            <span className="tl-auth-eyebrow">{eyebrow}</span>

            <h1>
              {titleLineOne}
              <br />
              <span>{titleLineTwo}</span>
            </h1>

            <p>{description}</p>
          </header>

          {children}
        </div>

        <div className="tl-auth-side-caption" aria-hidden="true">
          <span>{captionIndex} / CREATE</span>
          <span>{captionText}</span>
        </div>
      </section>

      <footer className="tl-auth-footer">
        <span>© 2026 PM GRAFICOS</span>
        <span>DESIGNED FOR CREATORS.</span>
      </footer>
    </main>
  );
}
