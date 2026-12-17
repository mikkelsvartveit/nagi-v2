import { hashPassword } from "better-auth/crypto";
import bcrypt from "bcryptjs";
import { expect, test } from "vite-plus/test";

import { verifyPassword } from "./password";

test("verifies imported PocketBase bcrypt hashes", async () => {
  const hash = await bcrypt.hash("hunter22", 4);
  expect(await verifyPassword({ hash, password: "hunter22" })).toBe(true);
  expect(await verifyPassword({ hash, password: "wrong" })).toBe(false);
});

test("verifies Better Auth scrypt hashes", async () => {
  const hash = await hashPassword("hunter22");
  expect(await verifyPassword({ hash, password: "hunter22" })).toBe(true);
  expect(await verifyPassword({ hash, password: "wrong" })).toBe(false);
});
