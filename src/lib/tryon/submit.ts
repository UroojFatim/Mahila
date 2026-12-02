import { promises as fs } from "fs";
import path from "path";
import { getDatabase } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { isSafeExternalGarmentUrl } from "@/lib/embed/policy";

const PUBLIC_DIR = path.join(process.cwd(), "public");
const PRESET_DIR = path.join(PUBLIC_DIR, "tryon-models");

/** Read a whitelisted preset model file as base64. */
export async function readPresetB64(presetId: string): Promise<string> {
  const safe = path.basename(presetId);
  if (!/^model[0-9]+\.(jpe?g|png)$/i.test(safe)) {
    throw new Error("Invalid model selection");
  }
  const buf = await fs.readFile(path.join(PRESET_DIR, safe));
  return buf.toString("base64");
}

/** STOREFRONT garment resolver: inventory image id | local public path | external URL. (Trusted callers only.) */
export async function getGarmentB64(garmentUrl: string): Promise<string> {
  const invMatch = garmentUrl.match(/\/api\/inventory\/images\/([a-f0-9]{24})/i);
  if (invMatch) {
    const db = await getDatabase();
    const doc = await db.collection("uploaded_images").findOne({ _id: new ObjectId(invMatch[1]) });
    if (!doc?.base64Data) throw new Error("Product image not found");
    return doc.base64Data.split(",")[1] || doc.base64Data;
  }
  if (garmentUrl.startsWith("/")) {
    const safeRel = path.normalize(garmentUrl).replace(/^([/\\])+/, "");
    const buf = await fs.readFile(path.join(PUBLIC_DIR, safeRel));
    return buf.toString("base64");
  }
  const r = await fetch(garmentUrl);
  if (!r.ok) throw new Error("Could not load product image");
  return Buffer.from(await r.arrayBuffer()).toString("base64");
}

/** EMBED garment resolver: ONLY a public http(s) URL, SSRF-guarded. Never reads local files. */
export async function fetchExternalGarmentB64(garmentUrl: string): Promise<string> {
  if (!isSafeExternalGarmentUrl(garmentUrl)) {
    throw new Error("Product image must be a public image URL");
  }
  const r = await fetch(garmentUrl);
  if (!r.ok) throw new Error("Could not load product image");
  return Buffer.from(await r.arrayBuffer()).toString("base64");
}

/** Submit the async RunPod job and return its id. Throws with a readable message on config/API errors. */
export async function submitTryonJob(
  person_b64: string,
  garment_b64: string,
): Promise<{ jobId: string; status: string }> {
  const endpoint = process.env.RUNPOD_TRYON_ENDPOINT_ID;
  const apiKey = process.env.RUNPOD_API_KEY;
  if (!endpoint || !apiKey) {
    throw new Error("Try-on backend not configured (set RUNPOD_TRYON_ENDPOINT_ID and RUNPOD_API_KEY).");
  }
  const rp = await fetch(`https://api.runpod.ai/v2/${endpoint}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ input: { person_b64, garment_b64, category: "dresses", steps: 30 } }),
  });
  const data = await rp.json();
  if (!rp.ok || !data?.id) {
    throw new Error(data?.error || "AI service error");
  }
  return { jobId: data.id, status: data.status || "IN_QUEUE" };
}
