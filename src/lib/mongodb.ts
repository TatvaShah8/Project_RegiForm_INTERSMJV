import "server-only";
import { MongoClient } from "mongodb";

const cache = globalThis as typeof globalThis & {
  smjvMongo?: Promise<MongoClient>;
  smjvIndexes?: Promise<unknown>;
  smjvDiamondIndexes?: Promise<unknown>;
  smjvAdminAccessIndexes?: Promise<unknown>;
  smjvScheduleIndexes?: Promise<unknown>;
  smjvMatchScoreIndexes?: Promise<unknown>;
  smjvFoodLogIndexes?: Promise<unknown>;
  smjvFoodMenuIndexes?: Promise<unknown>;
  smjvLogisticsLogIndexes?: Promise<unknown>;
  smjvEntryLogIndexes?: Promise<unknown>;
  smjvCulturalEntryLogIndexes?: Promise<unknown>;
};

export async function mongoClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI environment variable is missing. Please add it to your Vercel Project Settings > Environment Variables."
    );
  }
  if (!cache.smjvMongo) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    cache.smjvMongo = client.connect().catch(async error => {
      cache.smjvMongo = undefined;
      await client.close();
      throw error;
    });
  }
  return await cache.smjvMongo;
}

export async function database() {
  return (await mongoClient()).db(process.env.MONGODB_DB || "intersmjv");
}

export async function registrations() {
  const collection = (await database()).collection("registrations");
  // Database constraints arbitrate concurrent requests.
  if (!cache.smjvIndexes) {
    cache.smjvIndexes = collection.createIndexes([
      { key: { passNo: 1 } },
      ...["firebaseUid", "email", "phone", "grnumber"].map(field => ({
        key: { [field]: 1 as const }, unique: true,
      })),
      { key: { branch: 1, gender: 1, jerseyNumber: 1 }, unique: true,
        partialFilterExpression: { jerseyNumber: { $type: "number" } } },
    ]).catch(error => {
      cache.smjvIndexes = undefined;
      throw error;
    });
  }
  await cache.smjvIndexes;
  return collection;
}

export async function diamondRegistrations() {
  const collection = (await database()).collection("diamond_registrations");
  if (!cache.smjvDiamondIndexes) {
    cache.smjvDiamondIndexes = collection
      .createIndexes(
        ["firebaseUid", "email", "phone"].map((field) => ({
          key: { [field]: 1 as const },
          unique: true,
        }))
      )
      .catch((error) => {
        cache.smjvDiamondIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvDiamondIndexes;
  return collection;
}

export async function adminAccess() {
  const collection = (await database()).collection("admin_access");
  if (!cache.smjvAdminAccessIndexes) {
    cache.smjvAdminAccessIndexes = collection
      .createIndexes([
        { key: { email: 1 }, unique: true },
        {
          key: { firebaseUid: 1 },
          unique: true,
          partialFilterExpression: { firebaseUid: { $type: "string" } },
        },
      ])
      .catch((error) => {
        cache.smjvAdminAccessIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvAdminAccessIndexes;
  return collection;
}

export async function tournamentSchedules() {
  const collection = (await database()).collection("tournament_schedules");
  if (!cache.smjvScheduleIndexes) {
    cache.smjvScheduleIndexes = collection
      .createIndexes([{ key: { division: 1 }, unique: true }])
      .catch((error) => {
        cache.smjvScheduleIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvScheduleIndexes;
  return collection;
}

export async function matchScores() {
  const collection = (await database()).collection("match_scores");
  if (!cache.smjvMatchScoreIndexes) {
    cache.smjvMatchScoreIndexes = collection
      .createIndexes([{ key: { matchKey: 1 }, unique: true }])
      .catch((error) => {
        cache.smjvMatchScoreIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvMatchScoreIndexes;
  return collection;
}

export async function foodLogs() {
  const collection = (await database()).collection("food_logs");
  if (!cache.smjvFoodLogIndexes) {
    cache.smjvFoodLogIndexes = collection
      .createIndexes([
        { key: { passId: 1, date: 1, meal: 1 }, unique: true },
        { key: { date: 1, meal: 1, scannedAt: -1 } },
      ])
      .catch((error) => {
        cache.smjvFoodLogIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvFoodLogIndexes;
  return collection;
}

export async function logisticsLogs() {
  const collection = (await database()).collection("logistics_logs");
  if (!cache.smjvLogisticsLogIndexes) {
    cache.smjvLogisticsLogIndexes = collection
      .createIndexes([
        { key: { mode: 1, date: 1, scannedAt: -1 } },
        { key: { passId: 1, date: 1, mode: 1 } },
      ])
      .catch((error) => {
        cache.smjvLogisticsLogIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvLogisticsLogIndexes;
  return collection;
}

export async function foodMenus() {
  const collection = (await database()).collection("food_menus");
  if (!cache.smjvFoodMenuIndexes) {
    cache.smjvFoodMenuIndexes = collection
      .createIndexes([{ key: { date: 1, meal: 1 }, unique: true }])
      .catch((error) => {
        cache.smjvFoodMenuIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvFoodMenuIndexes;
  return collection;
}

export async function entryLogs() {
  const collection = (await database()).collection("entry_logs");
  if (!cache.smjvEntryLogIndexes) {
    cache.smjvEntryLogIndexes = collection
      .createIndexes([
        { key: { date: 1, scannedAt: -1 } },
        { key: { passId: 1, date: 1 } },
      ])
      .catch((error) => {
        cache.smjvEntryLogIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvEntryLogIndexes;
  return collection;
}

export async function culturalEntryLogs() {
  const collection = (await database()).collection("cultural_entry_logs");
  if (!cache.smjvCulturalEntryLogIndexes) {
    cache.smjvCulturalEntryLogIndexes = collection
      .createIndexes([
        { key: { date: 1, scannedAt: -1 } },
        { key: { passId: 1, date: 1 } },
      ])
      .catch((error) => {
        cache.smjvCulturalEntryLogIndexes = undefined;
        throw error;
      });
  }
  await cache.smjvCulturalEntryLogIndexes;
  return collection;
}
