import crypto from "crypto";
import { getDatabase } from "@/lib/mongodb";

export type ShopDoc = {
  key: string;
  name: string;
  domain: string;
  quota: number;
  used: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const SHOPS = "embed_shops";
const EVENTS = "embed_events";

/** Strip scheme/path, keep the bare host. "https://www.acme.com/x" -> "www.acme.com" */
function normalizeDomain(input: string): string {
  const v = String(input || "").trim();
  if (!v) return "";
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.toLowerCase();
  } catch {
    return v.toLowerCase();
  }
}

export async function getShopByKey(key: string): Promise<ShopDoc | null> {
  if (!key) return null;
  const db = await getDatabase();
  return (await db.collection<ShopDoc>(SHOPS).findOne({ key })) ?? null;
}

export async function listShops(): Promise<ShopDoc[]> {
  const db = await getDatabase();
  return db.collection<ShopDoc>(SHOPS).find({}).sort({ createdAt: -1 }).toArray();
}

export async function createShop(input: { name: string; domain: string; quota?: number }): Promise<ShopDoc> {
  const db = await getDatabase();
  await db.collection(SHOPS).createIndex({ key: 1 }, { unique: true });
  const now = new Date();
  const doc: ShopDoc = {
    key: `shop_live_${crypto.randomBytes(5).toString("hex")}`,
    name: String(input.name || "").trim() || "Untitled shop",
    domain: normalizeDomain(input.domain),
    quota: Number(input.quota) > 0 ? Number(input.quota) : 50,
    used: 0,
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection<ShopDoc>(SHOPS).insertOne(doc);
  return doc;
}

export async function setShopActive(key: string, active: boolean): Promise<void> {
  const db = await getDatabase();
  await db.collection(SHOPS).updateOne({ key }, { $set: { active, updatedAt: new Date() } });
}

/** Atomically increment usage. Returns the NEW used count (or null if the shop vanished). */
export async function incrementUsed(key: string): Promise<number | null> {
  const db = await getDatabase();
  const res = await db.collection<ShopDoc>(SHOPS).findOneAndUpdate(
    { key },
    { $inc: { used: 1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return res?.used ?? null;
}

export async function logEvent(input: {
  shopKey: string;
  jobId: string;
  personSource: "upload" | "preset";
}): Promise<void> {
  const db = await getDatabase();
  await db.collection(EVENTS).insertOne({
    shopKey: input.shopKey,
    jobId: input.jobId,
    status: "submitted",
    personSource: input.personSource,
    createdAt: new Date(),
  });
}
