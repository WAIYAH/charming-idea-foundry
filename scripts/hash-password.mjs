#!/usr/bin/env node
// Prints a password hash in the same format the API stores (src/server/auth/password.ts).
// Use it for the local seed and to bootstrap the first admin in production:
//
//   node scripts/hash-password.mjs "a strong password"
//   pnpm wrangler d1 execute uoem-cribs-db --remote --command \
//     "UPDATE users SET role = 'admin', is_verified = 1 WHERE phone = '2547XXXXXXXX'"
//
// Requires Node 22.18+ / 24 (runs the TypeScript module directly).
import { hashPassword } from "../src/server/auth/password.ts";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: node scripts/hash-password.mjs "<password of 8+ characters>"');
  process.exit(1);
}

console.log(await hashPassword(password));
