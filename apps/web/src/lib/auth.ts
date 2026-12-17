import { betterAuth } from "better-auth";
import { eq } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, username } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { db } from "#/db";
import * as schema from "#/db/schema";
import { actionEmail, emailEnabled, sendEmail } from "#/lib/email.server";
import { verifyPassword } from "#/lib/password";

export const USERNAME_PATTERN = /^[a-z0-9_]+$/;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    password: { verify: verifyPassword },
    requireEmailVerification: emailEnabled,
    revokeSessionsOnPasswordReset: true,
    // The reset link was delivered to the inbox, which proves ownership.
    onPasswordReset: async ({ user }) => {
      await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, user.id));
    },
    // Not awaited, so response timing doesn't reveal whether the account exists.
    sendResetPassword: emailEnabled
      ? async ({ user, url }) => {
          void sendEmail(
            user.email,
            "Reset your Nagi password",
            actionEmail({
              heading: "Reset your password",
              body: `Someone asked to reset the password for your Nagi account. Click the button below to choose a new one. The link expires in 1 hour.`,
              buttonText: "Reset password",
              url,
              footer:
                "If you didn't ask for this, you can ignore this email. Your password won't change.",
            }),
          );
        }
      : undefined,
  },
  emailVerification: {
    sendOnSignUp: emailEnabled,
    sendOnSignIn: emailEnabled,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail(
        user.email,
        "Verify your email for Nagi",
        actionEmail({
          heading: "Verify your email",
          body: `Confirm your email address to finish setting up your Nagi account. The link expires in 24 hours.`,
          buttonText: "Verify email",
          url,
          footer: "If you didn't create a Nagi account, you can ignore this email.",
        }),
      );
    },
  },
  user: {
    additionalFields: {
      bio: { type: "string", required: false, defaultValue: "", input: false },
      isPublic: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 20,
      usernameValidator: (value) => USERNAME_PATTERN.test(value),
      usernameNormalization: false,
      displayUsername: false,
    }),
    bearer(),
    tanstackStartCookies(),
  ],
});
