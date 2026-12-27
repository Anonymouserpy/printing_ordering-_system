import { requireCustomer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { logout } from "@/app/actions/auth";

export const instant = false;

function formatDate(value: string | Date | null): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default async function CustomerProfilePage() {
  const session = await requireCustomer();

  const rows = (await sql`
    SELECT u.name, u.email, u.created_at,
           p.gmail, p.address
    FROM users u
    LEFT JOIN customer_profiles p ON p.user_id = u.user_id
    WHERE u.user_id = ${session.userId}
    LIMIT 1
  `) as unknown as {
    name: string;
    email: string;
    created_at: string | Date;
    gmail: string | null;
    address: string | null;
  }[];

  const account = rows[0];
  const name = account?.name ?? session.name;
  const email = account?.email ?? "";
  const initial = name.trim().charAt(0).toUpperCase() || "T";

  return (
    <section className="tl-profile">
      <header className="tl-profile-head">
        <span className="tl-eyebrow">YOUR ACCOUNT</span>
        <h1>Your Profile.</h1>
        <p className="tl-profile-sub">
          Your PM GRAFICOS customer details and order contact information.
        </p>
      </header>

      <div className="tl-profile-identity">
        <div className="tl-profile-avatar">{initial}</div>
        <h2>{name}</h2>
        <span className="tl-profile-role">PM GRAFICOS Customer</span>
      </div>

      <div className="tl-profile-card">
        <div className="tl-profile-row">
          <span>Name</span>
          <strong>{name}</strong>
        </div>
        <div className="tl-profile-row">
          <span>Email</span>
          <strong>{email || "—"}</strong>
        </div>
        <div className="tl-profile-row">
          <span>Customer email</span>
          <strong>{account?.gmail || "—"}</strong>
        </div>
        <div className="tl-profile-row">
          <span>Address</span>
          <strong>{account?.address || "—"}</strong>
        </div>
        <div className="tl-profile-row">
          <span>Account type</span>
          <strong>Customer</strong>
        </div>
        <div className="tl-profile-row">
          <span>Member since</span>
          <strong>{formatDate(account?.created_at ?? null)}</strong>
        </div>
      </div>

      <form action={logout} className="tl-profile-actions">
        <button type="submit" className="tl-logout">
          Log Out
        </button>
      </form>
    </section>
  );
}
