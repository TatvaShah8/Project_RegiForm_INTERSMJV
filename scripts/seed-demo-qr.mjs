import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";
import QRCode from "qrcode";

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
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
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
  console.error("MONGODB_URI is missing in .env.local / .env");
  process.exit(1);
}

const BOYS_OUTDOOR = ["CRICKET", "FOOTBALL", "VOLLEYBALL", "PICKLEBALL"];
const BOYS_INDOOR = ["TABLE TENNIS", "CHESS", "BADMINTON", "CARROM"];
const GIRLS_OUTDOOR = ["CRICKET", "THROWBALL", "TUG OF WAR", "KHO KHO"];
const GIRLS_INDOOR = ["TABLE TENNIS", "CHESS", "BADMINTON", "CARROM", "PICKLEBALL"];

function makeDemoPlayers() {
  const players = [];
  const addGroup = (startIdx, count, gender, branch, outdoor, indoor, tag) => {
    for (let i = 0; i < count; i++) {
      const num = startIdx + i;
      const pad = String(num).padStart(3, "0");
      const passId = `demo-${pad}`;
      const gr = `DEMO${pad}`;
      players.push({
        firebaseUid: `demo-uid-${pad}`,
        email: `demo${pad}@smjv-test.local`,
        phone: `9000000${pad}`,
        mobile: `9000000${pad}`,
        passNo: `#${passId}`,
        grnumber: gr,
        firstName: `Demo${pad}`,
        surname: tag,
        gender,
        branch,
        role: "sports",
        registrationStatus: "completed",
        isVerified: true,
        isDemoTest: true,
        outdoor,
        indoor,
        outdoorSports: outdoor.join(", ") || "None",
        indoorSports: indoor.join(", ") || "None",
        jerseyNumber: num,
        imagePaths: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  };

  addGroup(1, 15, "MALE", "Vadodara", BOYS_OUTDOOR, BOYS_INDOOR, "VadBoy");
  addGroup(16, 15, "MALE", "Bhavnagar", BOYS_OUTDOOR, BOYS_INDOOR, "BhavBoy");
  addGroup(31, 15, "MALE", "Ahmedabad", BOYS_OUTDOOR, BOYS_INDOOR, "AhmBoy");
  addGroup(46, 15, "MALE", "Andheri, Mumbai", BOYS_OUTDOOR, BOYS_INDOOR, "AndBoy");
  addGroup(61, 15, "MALE", "Sandhurst Road, Mumbai", BOYS_OUTDOOR, BOYS_INDOOR, "SanBoy");
  addGroup(76, 15, "MALE", "Pune", BOYS_OUTDOOR, BOYS_INDOOR, "PunBoy");
  addGroup(91, 15, "MALE", "Vallabh Vidyanagar", BOYS_OUTDOOR, BOYS_INDOOR, "VvnBoy");

  return players;
}

const isClean = process.argv.includes("--clean");
const sheetPath = path.join(projectRoot, "public", "demo-qr-sheet.html");

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
await client.connect();
const col = client.db(dbName).collection("registrations");

if (isClean) {
  const res = await col.deleteMany({ isDemoTest: true });
  if (fs.existsSync(sheetPath)) fs.unlinkSync(sheetPath);
  console.log(`Cleaned ${res.deletedCount} demo test players and removed ${sheetPath}`);
  await client.close();
  process.exit(0);
}

await col.deleteMany({ isDemoTest: true });
const players = makeDemoPlayers();
await col.bulkWrite(
  players.map((p) => ({
    updateOne: {
      filter: { firebaseUid: p.firebaseUid },
      update: { $set: p },
      upsert: true,
    },
  }))
);

const cardsHtml = [];
for (const p of players) {
  const passSlug = p.passNo.replace(/^#/, "");
  const qrPayload = `https://smjvyouthfestival.com/pass/${passSlug}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 240,
    margin: 2,
    color: { dark: "#111827", light: "#ffffff" },
  });
  const sportsList = [...p.outdoor, ...p.indoor].join(", ") || "None";
  const divLabel = p.gender === "FEMALE" ? "GIRLS" : "BOYS";
  cardsHtml.push(`
    <div class="card">
      <img src="${qrDataUrl}" alt="${p.grnumber} QR" />
      <div class="meta">
        <div class="badge ${p.gender === "FEMALE" ? "girls" : "boys"}">${divLabel} · ${p.branch}</div>
        <h3>${p.firstName} ${p.surname}</h3>
        <p class="mono">GR: <strong>${p.grnumber}</strong> · Pass: <strong>${p.passNo}</strong></p>
        <p class="sports">${sportsList}</p>
      </div>
    </div>
  `);
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SMJV 2026 — 40 Demo QR Codes for Scoring Test</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #faf4e8; color: #1c1513; margin: 0; padding: 24px; }
    header { max-width: 1200px; margin: 0 auto 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    h1 { margin: 0; font-size: 22px; color: #901c20; }
    p.sub { margin: 4px 0 0; font-size: 13px; color: #5c4f49; }
    button { background: #901c20; color: #fff; border: 0; border-radius: 10px; padding: 10px 16px; font-weight: 700; cursor: pointer; }
    .grid { max-width: 1200px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; }
    .card { background: #fff; border: 1px solid #e3d9cb; border-radius: 16px; padding: 14px; display: flex; flex-direction: column; align-items: center; text-align: center; break-inside: avoid; }
    .card img { width: 170px; height: 170px; display: block; }
    .meta { margin-top: 8px; width: 100%; }
    .badge { display: inline-block; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.04em; }
    .badge.boys { background: #e0f2fe; color: #0369a1; }
    .badge.girls { background: #fce7f3; color: #be185d; }
    h3 { margin: 6px 0 2px; font-size: 15px; }
    .mono { margin: 2px 0; font-family: ui-monospace, monospace; font-size: 12px; }
    .sports { margin: 4px 0 0; font-size: 10.5px; color: #6f625c; line-height: 1.35; }
    @media print {
      body { background: #fff; padding: 10px; }
      header button { display: none; }
      .grid { grid-template-columns: repeat(4, 1fr); gap: 10px; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>SMJV 2026 — 40 Demo Player QR Passes (Testing Only)</h1>
      <p class="sub">Scan any QR with the Scorer Portal camera, or type GR (DEMO01–DEMO40). DEMO39 &amp; DEMO40 are single-sport passes to test sport-mismatch rejection.</p>
    </div>
    <button onclick="window.print()">Print / Save PDF</button>
  </header>
  <main class="grid">
    ${cardsHtml.join("\n")}
  </main>
</body>
</html>
`;

fs.writeFileSync(sheetPath, html, "utf8");
console.log(`Seeded ${players.length} demo players in MongoDB (${dbName}.registrations) and generated ${sheetPath}`);
await client.close();
