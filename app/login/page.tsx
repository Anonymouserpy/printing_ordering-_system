import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSlider } from "@/components/auth/AuthSlider";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "PM GRAFICOS",
};

export const instant = false;

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect(
      session.role === "ADMIN"
        ? "/admin"
        : session.role === "CUSTOMER"
          ? "/customer"
          : "/staff/ordered-items"
    );
  }

  return <AuthSlider initialMode="signin" />;
}