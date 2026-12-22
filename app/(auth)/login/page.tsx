import { redirect } from "next/navigation";
import { Suspense } from "react";
import LoginClient from "./LoginClient";
export default function LoginPage() {
  if (process.env.NEXT_PUBLIC_GUEST_ONLY === "true") redirect("/");
  return (
    <Suspense fallback={<p className="p-8">Loading sign in…</p>}>
      <LoginClient />
    </Suspense>
  );
}
