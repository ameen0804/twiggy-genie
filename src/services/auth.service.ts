import { UserProfile } from "../types";
import crypto from "crypto";
import { db } from "../config/database";

// User account structure
interface User {
  id: string;
  email: string;
  password_hash: string;
  profile: string;
}

// Persistent login tokens
db.exec(`
  CREATE TABLE IF NOT EXISTS auth_tokens (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Hash passwords securely
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");

  return `${salt}:${hash}`;
}

// Verify a password
function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHash] = storedHash.split(":");

  const hash = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHash, "hex");

  return crypto.timingSafeEqual(hash, originalBuffer);
}

// Register a new user
export function registerUser(
  email: string,
  password: string,
  profile: UserProfile
) {
  const normalizedEmail = email.toLowerCase().trim();

  if (password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  const existingUser = db.prepare(
    "SELECT id FROM users WHERE email = ?"
  ).get(normalizedEmail);

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  const user = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    profile
  };

  db.prepare(`
    INSERT INTO users (id, email, password_hash, profile)
    VALUES (?, ?, ?, ?)
  `).run(
    user.id,
    user.email,
    user.passwordHash,
    JSON.stringify(user.profile)
  );

  const token = crypto.randomBytes(32).toString("hex");

  db.prepare(`
    INSERT INTO auth_tokens (token, user_id)
    VALUES (?, ?)
  `).run(token, user.id);

  return {
    id: user.id,
    email: user.email,
    profile: user.profile,
    token
  };
}

// Log in an existing user
export function loginUser(email: string, password: string) {
  const normalizedEmail = email.toLowerCase().trim();

  const user = db.prepare(
    "SELECT * FROM users WHERE email = ?"
  ).get(normalizedEmail) as User | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new Error("Invalid email or password.");
  }

  const token = crypto.randomBytes(32).toString("hex");

  db.prepare(`
    INSERT INTO auth_tokens (token, user_id)
    VALUES (?, ?)
  `).run(token, user.id);

  return {
    id: user.id,
    email: user.email,
    profile: JSON.parse(user.profile) as UserProfile,
    token
  };
}

// Verify a login token
export function authenticateToken(token: string) {
  const result = db.prepare(
    "SELECT user_id FROM auth_tokens WHERE token = ?"
  ).get(token) as { user_id: string } | undefined;

  return result?.user_id ?? null;
}

// Retrieve a user's dietary profile
export function getUserProfile(userId: string): UserProfile | null {
  const user = db.prepare(
    "SELECT profile FROM users WHERE id = ?"
  ).get(userId) as { profile: string } | undefined;

  return user
    ? JSON.parse(user.profile) as UserProfile
    : null;
}