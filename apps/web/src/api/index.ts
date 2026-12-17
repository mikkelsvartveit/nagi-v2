import { db } from "#/db";
import { auth } from "#/lib/auth";
import { emailEnabled } from "#/lib/email.server";
import { deleteMedia } from "#/lib/media.server";
import { createApiApp, type ApiAuth, type AuthResult } from "./app";

function authErrorMessage(code: string | undefined, fallback?: string): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Invalid email or password";
    case "EMAIL_NOT_VERIFIED":
      return "Verify your email before signing in. We sent a new verification link.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists";
    case "USERNAME_IS_ALREADY_TAKEN":
    case "USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER":
      return "That username is already taken";
    case "PASSWORD_TOO_SHORT":
      return "Password must be at least 8 characters";
    case "INVALID_EMAIL":
      return "Invalid email address";
    default:
      return fallback ?? "Something went wrong. Please try again.";
  }
}

async function parseAuthResponse(res: Response, allowUnverified = false): Promise<AuthResult> {
  const data = (await res.json().catch(() => null)) as {
    token?: string | null;
    user?: { id: string };
    code?: string;
    message?: string;
  } | null;

  if (!res.ok || !data?.user?.id) {
    return {
      ok: false,
      message: authErrorMessage(data?.code, data?.message),
      code: data?.code,
    };
  }

  const token = res.headers.get("set-auth-token") ?? data.token ?? null;
  if (!token) {
    if (allowUnverified) {
      return {
        ok: true,
        token: null,
        requiresVerification: true,
        userId: data.user.id,
      };
    }
    return { ok: false, message: "Could not create a session. Please try again." };
  }

  return {
    ok: true,
    token,
    requiresVerification: false,
    userId: data.user.id,
  };
}

const liveAuth: ApiAuth = {
  async getSessionUserId(headers) {
    const session = await auth.api.getSession({ headers });
    return session?.user.id ?? null;
  },
  async signInEmail(email, password) {
    const res = await auth.api.signInEmail({
      body: { email, password, callbackURL: "/verify-email" },
      asResponse: true,
    });
    return parseAuthResponse(res);
  },
  async signUpEmail(input) {
    const res = await auth.api.signUpEmail({
      body: {
        username: input.username,
        name: input.name,
        email: input.email,
        password: input.password,
        callbackURL: "/verify-email",
      },
      asResponse: true,
    });
    return parseAuthResponse(res, true);
  },
  async signOut(headers) {
    await auth.api.signOut({ headers });
  },
};

export const api = createApiApp({
  getDb: () => db,
  getAuth: () => liveAuth,
  emailEnabled,
  deleteMedia,
  baseUrl: (requestUrl) => process.env.BETTER_AUTH_URL ?? new URL(requestUrl).origin,
});
