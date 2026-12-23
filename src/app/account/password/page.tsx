import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

// Signed-out visitors are sent to sign in by the proxy before this renders.
export default function NewPasswordPage() {
  return (
    <AuthShell title="Choose a new password" intro="You'll use it the next time you sign in with your email.">
      <NewPasswordForm />
    </AuthShell>
  );
}
