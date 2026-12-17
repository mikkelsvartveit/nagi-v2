import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { AuthLayout, Field, FormError, FormNotice, SubmitButton } from "#/components/auth-card";
import { authClient } from "#/lib/auth-client";
import { getEmailEnabled } from "#/lib/nagi.functions";
import { seo } from "#/lib/seo";

export const Route = createFileRoute("/login")({
  loader: () => getEmailEnabled(),
  head: () => ({ meta: seo("Sign in - Nagi", "Sign in to your Nagi account") }),
  component: Login,
});

function Login() {
  const router = useRouter();
  const emailEnabled = Route.useLoaderData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setUnverified("");
    if (!email || !password) return setError("Please fill in all fields");

    setLoading(true);
    const { error } = await authClient.signIn.email({
      email,
      password,
      callbackURL: "/verify-email",
    });
    if (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") setUnverified(email);
      else setError("Invalid email or password");
      setLoading(false);
      return;
    }
    await router.invalidate();
    await router.navigate({ to: "/home" });
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your Nagi account"
      footer={
        <>
          Don't have an account?{" "}
          <Link to="/register" className="text-primary font-medium hover:underline">
            Sign up
          </Link>
        </>
      }
    >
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
        <Field
          id="password"
          label={
            <span className="flex w-full items-center justify-between">
              Password
              {emailEnabled && (
                <Link
                  to="/forgot-password"
                  search={email ? { email } : {}}
                  className="text-muted-foreground text-xs font-normal hover:underline"
                >
                  Forgot password?
                </Link>
              )}
            </span>
          }
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FormError>{error}</FormError>
        {unverified && (
          <FormNotice>
            Verify your email before signing in. We sent a new link to <b>{unverified}</b>.
          </FormNotice>
        )}
        <SubmitButton loading={loading} loadingText="Signing in...">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
