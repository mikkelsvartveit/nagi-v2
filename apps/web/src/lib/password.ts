import { verifyPassword as verifyScrypt } from "better-auth/crypto";
import bcrypt from "bcryptjs";

// Accounts imported from PocketBase keep their bcrypt hashes.
export function verifyPassword({ hash, password }: { hash: string; password: string }) {
  return hash.startsWith("$2") ? bcrypt.compare(password, hash) : verifyScrypt({ hash, password });
}
