import "server-only";
import argon2 from "argon2";

/** Argon2id with the library's current defaults (memory-hard). Never log or return the hash. */
export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Sign-in for an unknown email still spends the same time hashing, so response time does not
 * reveal whether an account exists.
 */
export async function burnPasswordCheck(plain: string): Promise<void> {
  dummyHash ??= argon2.hash("stockwell-timing-equaliser", { type: argon2.argon2id });
  await verifyPassword(await dummyHash, plain);
}
