import { Link, createFileRoute, redirect } from "@tanstack/react-router";

import { AuthLayout } from "#/components/auth-card";
import { Button } from "#/components/ui/button";
import { seo } from "#/lib/seo";

// Better Auth redirects here after a verification link is opened; on success the
// user is already signed in, so we only render something when the link failed.
export const Route = createFileRoute("/verify-email")({
  validateSearch: (search): { error?: string } =>
    typeof search.error === "string" ? { error: search.error } : {},
  beforeLoad: ({ search }) => {
    if (!search.error) throw redirect({ to: "/home" });
  },
  head: () => ({ meta: seo("Verify email - Nagi", "Verify your Nagi email address") }),
  component: VerifyEmailFailed,
});

function VerifyEmailFailed() {
  return (
    <AuthLayout
      title="Link expired"
      subtitle="This verification link is invalid or has expired. Sign in and we'll send you a new one."
      footer=""
    >
      <Button asChild className="w-full">
        <Link to="/login">Sign in</Link>
      </Button>
    </AuthLayout>
  );
}
