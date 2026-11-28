import {
  cert,
  initializeApp,
  applicationDefault,
} from "firebase-admin/app";

import { getAuth } from "firebase-admin/auth";
import pkg from "@next/env";
const { loadEnvConfig } = pkg;

loadEnvConfig(process.cwd());

const EXPECTED_PROJECT = "intersmjv";

function parseListFlag(args, prefix) {
  const match = args.find((a) => a.startsWith(prefix));
  if (!match) return [];
  return match
    .slice(prefix.length)
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const isPartial = rawArgs.includes("--partial");
  const branches = parseListFlag(rawArgs, "--branches=");
  const genders = parseListFlag(rawArgs, "--genders=");
  const sports = parseListFlag(rawArgs, "--sports=");
  const completedOnly = rawArgs.includes("--completed-only");

  const uids = [...new Set(rawArgs.filter((a) => !a.startsWith("--")))];

  if (uids.length === 0) {
    throw new Error(
      "Usage: node scripts/assign-gs-claims.mjs <UID...> [--full | --partial --branches=vadodara --genders=male --sports=cricket --completed-only]"
    );
  }

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  let credential;

  if (raw) {
    let account = JSON.parse(raw.trim());

    if (typeof account === "string") {
      account = JSON.parse(account);
    }

    if (account.project_id !== EXPECTED_PROJECT) {
      throw new Error("Incorrect Firebase project.");
    }

    account.private_key = account.private_key.replace(
      /\\n/g,
      "\n"
    );

    credential = cert(account);
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    credential = applicationDefault();
  } else {
    throw new Error("Firebase credentials not configured.");
  }

  const app = initializeApp({
    credential,
    projectId: EXPECTED_PROJECT,
  });

  const auth = getAuth(app);

  // Validate all accounts before changing any claims.
  const users = await Promise.all(
    uids.map(uid => auth.getUser(uid))
  );

  for (const user of users) {
    if (user.disabled) {
      throw new Error("A selected account is disabled.");
    }

    if (!user.emailVerified) {
      throw new Error("A selected account is not verified.");
    }
  }

  for (const user of users) {
    const existingClaims = user.customClaims ?? {};

    if (
      existingClaims.role &&
      existingClaims.role !== "authenticated"
    ) {
      throw new Error("Existing role conflict. Review required.");
    }
  }

  for (const user of users) {
    const nextClaims = isPartial
      ? {
          ...user.customClaims,
          role: "authenticated",
          gsScope: "partial",
          branches,
          genders,
          sports,
          completedOnly,
        }
      : {
          ...user.customClaims,
          role: "authenticated",
          gsScope: "full",
          branches: [],
          genders: [],
          sports: [],
          completedOnly: false,
        };

    await auth.setCustomUserClaims(user.uid, nextClaims);

    const updated = await auth.getUser(user.uid);

    if (
      updated.customClaims?.role !== "authenticated" ||
      updated.customClaims?.gsScope !== nextClaims.gsScope
    ) {
      throw new Error("Claim verification failed.");
    }

    console.log(
      `SUCCESS: ${user.uid} (${updated.email || "no-email"}) -> gsScope=${updated.customClaims.gsScope}`
    );
  }

  console.log("GS custom claims configured.");
}

main().catch(error => {
  console.error("FAILED:", error.code || error.message);
  process.exitCode = 1;
});
