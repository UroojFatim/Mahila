import { NextRequest, NextResponse } from "next/server";
import { readPresetB64, fetchExternalGarmentB64, submitTryonJob } from "@/lib/tryon/submit";
import { getShopByKey, incrementUsed, logEvent } from "@/lib/embed/shops";
import { originAllowed, quotaLeft } from "@/lib/embed/policy";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const shopKey = (form.get("shop") as string) || "";
    const garmentUrl = (form.get("garmentUrl") as string) || "";
    const presetId = (form.get("presetId") as string) || "";
    const personFile = form.get("personFile") as File | null;

    // 1) Key must exist and be active.
    const shop = await getShopByKey(shopKey);
    if (!shop || !shop.active) {
      return NextResponse.json({ message: "This try-on is not active." }, { status: 403 });
    }

    // 2) Request must come from the shop's registered domain (misuse deterrent).
    const ok = originAllowed(request.headers.get("origin"), request.headers.get("referer"), shop.domain);
    if (!ok) {
      return NextResponse.json({ message: "This try-on key is not allowed on this site." }, { status: 403 });
    }

    // 3) Quota.
    if (quotaLeft(shop) <= 0) {
      return NextResponse.json(
        { message: "Trial limit reached — contact us to keep it live.", quotaReached: true },
        { status: 409 },
      );
    }

    // 4) Build person b64 (upload wins over preset).
    let person_b64: string;
    let personSource: "upload" | "preset";
    if (personFile && typeof personFile.arrayBuffer === "function") {
      person_b64 = Buffer.from(await personFile.arrayBuffer()).toString("base64");
      personSource = "upload";
    } else if (presetId) {
      person_b64 = await readPresetB64(presetId);
      personSource = "preset";
    } else {
      return NextResponse.json({ message: "Choose a model or upload a photo" }, { status: 400 });
    }

    // 5) Garment b64 (public URL only — SSRF guarded inside).
    const garment_b64 = await fetchExternalGarmentB64(garmentUrl);

    // 6) Submit, then count + log. (Count on submit — see spec §5.)
    const { jobId, status } = await submitTryonJob(person_b64, garment_b64);
    const used = await incrementUsed(shop.key);
    await logEvent({ shopKey: shop.key, jobId, personSource });

    return NextResponse.json({ jobId, status, used, quota: shop.quota });
  } catch (err) {
    console.error("embed tryon error:", err);
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Try-on failed" },
      { status: 500 },
    );
  }
}
