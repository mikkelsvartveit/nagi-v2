import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { AuthLayout, Field, FormError, FormNotice, SubmitButton } from "#/components/auth-card";
import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";
import { seo } from "#/lib/seo";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: seo(
      "Create account - Nagi",
      "Create a Nagi account and join the back-to-basics social media platform",
    ),
  }),
  component: Register,
});

type Errors = Partial<
  Record<"username" | "email" | "password" | "passwordConfirm" | "general", string>
>;

function validateUsername(value: string) {
  if (!value) return "Username is required";
  if (value.length < 3) return "Username must be at least 3 characters";
  if (value.length > 20) return "Username must be at most 20 characters";
  if (!/^[a-z0-9_]+$/.test(value))
    return "Username can only contain lowercase letters, numbers, and underscores";
}

function Register() {
  const router = useRouter();
  const [form, setForm] = useState({
    username: "",
    name: "",
    email: "",
    password: "",
    passwordConfirm: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);

  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    const usernameError = validateUsername(form.username);
    if (usernameError) next.username = usernameError;
    if (!form.email) next.email = "Email is required";
    if (!form.password) next.password = "Password is required";
    else if (form.password.length < 8) next.password = "Password must be at least 8 characters";
    if (form.password !== form.passwordConfirm) next.passwordConfirm = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    const { data, error } = await authClient.signUp.email({
      username: form.username,
      name: form.name.trim(),
      email: form.email,
      password: form.password,
      callbackURL: "/verify-email",
    });
    if (error) {
      const code = error.code ?? "";
      const message = error.message ?? "Something went wrong. Please try again.";
      if (code.includes("USERNAME")) setErrors({ username: message });
      else if (code.includes("EMAIL") || code.includes("USER_ALREADY_EXISTS"))
        setErrors({ email: message });
      else if (code.includes("PASSWORD")) setErrors({ password: message });
      else setErrors({ general: message });
      setLoading(false);
      return;
    }
    // A token means the account is signed in already (no email verification configured).
    if (data.token) {
      await router.invalidate();
      await router.navigate({ to: "/home" });
      return;
    }
    setRegistered(true);
  }

  if (registered) return <CheckEmail email={form.email} />;

  return (
    <AuthLayout
      title="Create an account"
      subtitle="Join Nagi today"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="username"
          label="Username"
          placeholder="your_username"
          autoComplete="username"
          required
          error={errors.username}
          {...bind("username")}
        />
        <Field
          id="name"
          label={
            <>
              Name <span className="text-muted-foreground font-normal">(optional)</span>
            </>
          }
          placeholder="Your display name"
          autoComplete="name"
          hint="This shows up as your name on your profile"
          {...bind("name")}
        />
        <Field
          id="email"
          label="Email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          required
          error={errors.email}
          {...bind("email")}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          placeholder="Create a password"
          autoComplete="new-password"
          required
          error={errors.password}
          {...bind("password")}
        />
        <Field
          id="passwordConfirm"
          label="Confirm Password"
          type="password"
          placeholder="Confirm your password"
          autoComplete="new-password"
          required
          error={errors.passwordConfirm}
          {...bind("passwordConfirm")}
        />
        <FormError>{errors.general}</FormError>
        <SubmitButton loading={loading} loadingText="Creating account...">
          Create account
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}

function CheckEmail({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  async function resend() {
    setState("sending");
    await authClient.sendVerificationEmail({ email, callbackURL: "/verify-email" });
    setState("sent");
  }

  return (
    <AuthLayout
      title="Check your email"
      subtitle="One last step to finish creating your account"
      footer={
        <Link to="/login" className="text-primary font-medium hover:underline">
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-4">
        <FormNotice>
          We sent a verification link to <b>{email}</b>. Open it to finish creating your account.
        </FormNotice>
        <Button
          variant="outline"
          className="w-full"
          disabled={state !== "idle"}
          onClick={() => void resend()}
        >
          {state === "sent" ? "Link sent" : state === "sending" ? "Sending..." : "Resend link"}
        </Button>
      </div>
    </AuthLayout>
  );
}
