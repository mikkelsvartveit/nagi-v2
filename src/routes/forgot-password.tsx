import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { AuthLayout, Field, FormError, FormNotice, SubmitButton } from "#/components/auth-card";
import { authClient } from "#/lib/auth-client";
import { getEmailEnabled } from "#/lib/nagi.functions";
import { seo } from "#/lib/seo";

export const Route = createFileRoute("/forgot-password")({
  validateSearch: (search): { email?: string } =>
    typeof search.email === "string" ? { email: search.email } : {},
  beforeLoad: async () => {
    if (!(await getEmailEnabled())) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: seo("Reset password - Nagi", "Reset the password for your Nagi account") }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const search = Route.useSearch();
  const [email, setEmail] = useState(search.email ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email) return setError("Please enter your email");

    setLoading(true);
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });
    setLoading(false);
    if (error) return setError(error.message ?? "Something went wrong. Please try again.");
    setSentTo(email);
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one"
      footer={
        <>
          Remembered it?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {sentTo ? (
        <FormNotice>
          If there's a Nagi account for <b>{sentTo}</b>, we've sent it a link to reset the password.
          The link expires in 1 hour.
        </FormNotice>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field
            id="email"
            label="Email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FormError>{error}</FormError>
          <SubmitButton loading={loading} loadingText="Sending link...">
            Send reset link
          </SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
