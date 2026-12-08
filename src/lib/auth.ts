import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { username } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { db } from "#/db";
import * as schema from "#/db/schema";
import { verifyPassword } from "#/lib/password";

export const USERNAME_PATTERN = /^[a-z0-9_]+$/;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    password: { verify: verifyPassword },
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
    tanstackStartCookies(),
  ],
});
