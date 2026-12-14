import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

const digest = (password: string) =>
  createHash("sha256").update(password, "utf8").digest("base64");

export async function hashPassword(password: string): Promise<string> {
  return `sha256-bcrypt:${await bcrypt.hash(digest(password), 12)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  return stored.startsWith("sha256-bcrypt:")
    ? bcrypt.compare(digest(password), stored.slice(14))
    : bcrypt.compare(password, stored);
}
