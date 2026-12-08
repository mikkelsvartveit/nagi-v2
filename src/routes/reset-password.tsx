import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AuthLayout, Field, FormError, SubmitButton } from "#/components/auth-card";
import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";
import { seo } from "#/lib/seo";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search): { token?: string; error?: string } => ({
    token: typeof search.token === "string" ? search.token : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  head: () => ({ meta: seo("Choose a new password - Nagi", "Choose a new Nagi password") }),
  component: ResetPassword,
});

const signInLink = (
  <Link to="/login" className="text-primary font-medium hover:underline">
    Back to sign in
  </Link>
);

function ResetPassword() {
  const { token, error: linkError } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; passwordConfirm?: string }>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token || linkError) {
    return (
      <AuthLayout
        title="Link expired"
        subtitle="This password reset link is invalid or has expired"
        footer={signInLink}
      >
        <Button asChild className="w-full">
          <Link to="/forgot-password">Send a new link</Link>
        </Button>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password updated" subtitle="Sign in with your new password" footer="">
        <Button asChild className="w-full">
          <Link to="/login">Sign in</Link>
        </Button>
      </AuthLayout>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const next: typeof errors = {};
    if (password.length < 8) next.password = "Password must be at least 8 characters";
    if (password !== passwordConfirm) next.passwordConfirm = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (error) {
      if (error.code === "INVALID_TOKEN")
        return setFormError("This link is invalid or has expired. Request a new one.");
      return setFormError(error.message ?? "Something went wrong. Please try again.");
    }
    setDone(true);
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="You'll be signed out on all devices"
      footer={signInLink}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="password"
          label="New password"
          type="password"
          placeholder="Create a password"
          autoComplete="new-password"
          required
          error={errors.password}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Field
          id="passwordConfirm"
          label="Confirm new password"
          type="password"
          placeholder="Confirm your password"
          autoComplete="new-password"
          required
          error={errors.passwordConfirm}
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
        />
        <FormError>{formError}</FormError>
        <SubmitButton loading={loading} loadingText="Saving...">
          Save new password
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
