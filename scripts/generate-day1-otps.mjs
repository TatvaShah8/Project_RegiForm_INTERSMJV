import fs from "node:fs";
import path from "node:path";
import { randomInt } from "node:crypto";
import { MongoClient } from "mongodb";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const projectRoot = process.cwd();
loadEnvFile(path.join(projectRoot, ".env.local"));
loadEnvFile(path.join(projectRoot, ".env"));

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "intersmjv";
if (!uri) {
  console.error("MONGODB_URI missing");
  process.exit(1);
}

function slugifyPart(v) {
  return String(v || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function buildMatchSlug(team1, team2, matchNo) {
  return `${slugifyPart(team1)}vs${slugifyPart(team2)}${slugifyPart(String(matchNo))}`;
}

function parseVsTeams(label) {
  const parts = String(label || "").split(/\s+VS\s+/i);
  if (parts.length !== 2) return null;
  const t1 = parts[0].trim();
  const t2 = parts[1].trim();
  if (!t1 || !t2) return null;
  return { team1: t1, team2: t2 };
}

async function getDivisionDays(db, division) {
  try {
    const res = await fetch(`http://localhost:3000/api/schedule?division=${division}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.days) && data.days.length > 0) {
        return data.days;
      }
    }
  } catch {
    // Fallback to DB if localhost is not running
  }
  const doc = await db.collection("tournament_schedules").findOne({ division });
  if (doc && Array.isArray(doc.days) && doc.days.length > 0) {
    return doc.days;
  }
  throw new Error(`Failed to load local schedule for ${division}`);
}

async function main() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  const col = db.collection("match_scores");

  const results = [];
  const validMatchKeys = new Set();

  for (const division of ["boys", "girls"]) {
    const days = await getDivisionDays(db, division);
    const day1 = days[0]; // DAY 1 (24 DECEMBER)
    if (!day1) continue;

    for (const sport of day1.sports || []) {
      const sportName = sport.name;
      for (const m of sport.matches || []) {
        for (const p of m.pairings || []) {
          const parsed = parseVsTeams(p.label);
          if (!parsed) continue;
          const matchSlug = buildMatchSlug(parsed.team1, parsed.team2, m.no);
          const matchKey = `${division}:${slugifyPart(sportName)}:${slugifyPart(matchSlug)}`;
          validMatchKeys.add(matchKey);

          const existing = await col.findOne(
            { matchKey },
            { projection: { accessCode: 1 } }
          );

          let code = typeof existing?.accessCode === "string" ? existing.accessCode : null;
          let status = "EXISTING (FIXED)";
          if (!code) {
            code = String(randomInt(100000, 1000000));
            const now = new Date();
            await col.updateOne(
              { matchKey },
              {
                $set: {
                  matchKey,
                  division,
                  sport: sportName,
                  matchSlug,
                  accessCode: code,
                  accessCodeAt: now,
                  accessCodeBy: "day1-fixed-otp",
                  updatedAt: now,
                },
                $setOnInsert: { createdAt: now },
              },
              { upsert: true }
            );
            status = "GENERATED";
          }

          results.push({
            division: division.toUpperCase(),
            sport: sportName,
            matchNo: m.no,
            time: m.time,
            match: `${parsed.team1} vs ${parsed.team2}`,
            code,
            status,
          });
        }
      }
    }
  }

  // Clean up any stale day1-fixed-otp placeholder docs that don't match the current schedule keys
  const cleanup = await col.deleteMany({
    accessCodeBy: "day1-fixed-otp",
    matchKey: { $nin: Array.from(validMatchKeys) },
    status: { $exists: false },
  });
  if (cleanup.deletedCount > 0) {
    console.log(`Cleaned up ${cleanup.deletedCount} stale OTP docs.`);
  }

  console.log(`Total Day 1 Matches: ${results.length}`);
  for (const r of results) {
    console.log(
      `${r.division} | ${r.sport} | M${r.matchNo} (${r.time}) | ${r.match} | OTP: ${r.code} [${r.status}]`
    );
  }

  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
