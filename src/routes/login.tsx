import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { AuthLayout, Field, FormError, SubmitButton } from "#/components/auth-card";
import { authClient } from "#/lib/auth-client";
import { seo } from "#/lib/seo";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: seo("Sign in - Nagi", "Sign in to your Nagi account") }),
  component: Login,
});

function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email || !password) return setError("Please fill in all fields");

    setLoading(true);
    const { error } = await authClient.signIn.email({ email, password });
    if (error) {
      setError("Invalid email or password");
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
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FormError>{error}</FormError>
        <SubmitButton loading={loading} loadingText="Signing in...">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
