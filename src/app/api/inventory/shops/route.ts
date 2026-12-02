import { NextRequest, NextResponse } from "next/server";
import { getInventorySession } from "@/lib/inventoryAuth";
import { listShops, createShop, setShopActive } from "@/lib/embed/shops";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!getInventorySession(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const shops = await listShops();
  return NextResponse.json({ ok: true, shops });
}

export async function POST(request: NextRequest) {
  if (!getInventorySession(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await request.json();
  const name = String(body.name || "").trim();
  const domain = String(body.domain || "").trim();
  if (!name || !domain) {
    return NextResponse.json({ ok: false, message: "name and domain are required" }, { status: 400 });
  }
  const shop = await createShop({ name, domain, quota: Number(body.quota) || 50 });
  return NextResponse.json({ ok: true, shop });
}

export async function PATCH(request: NextRequest) {
  if (!getInventorySession(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await request.json();
  const key = String(body.key || "").trim();
  if (!key) return NextResponse.json({ ok: false, message: "key is required" }, { status: 400 });
  await setShopActive(key, Boolean(body.active));
  return NextResponse.json({ ok: true });
}
