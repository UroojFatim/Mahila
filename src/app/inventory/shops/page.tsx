"use client";

import React, { useEffect, useState } from "react";

type Shop = {
  key: string; name: string; domain: string; quota: number; used: number; active: boolean;
};

export default function ShopsAdminPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { setOrigin(window.location.origin); }, []);

  const load = async () => {
    try {
      const res = await fetch("/api/inventory/shops");
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) { setShops(data.shops); setErr(""); }
      else if (res.status === 401) setErr("Not logged in (HTTP 401) — inventory session missing/expired. Log out and back into /inventory, then reload this page.");
      else setErr(`Couldn't load shops (HTTP ${res.status}). Check the dev server terminal for a MongoDB/server error.`);
    } catch (e) {
      setErr(`Couldn't reach the server: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    setErr("");
    if (!name || !domain) { setErr("Enter both a shop name and a domain."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/inventory/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, domain }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) { setName(""); setDomain(""); await load(); }
      else if (res.status === 401) setErr("Not logged in (HTTP 401) — your inventory session is missing or expired. Log out and back into /inventory, then retry.");
      else setErr(data?.message || `Create failed (HTTP ${res.status}). Check the dev server terminal for a MongoDB/server error.`);
    } catch (e) {
      setErr(`Create failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setBusy(false); }
  };

  const toggle = async (key: string, active: boolean) => {
    await fetch("/api/inventory/shops", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, active }),
    });
    await load();
  };

  const snippet = (s: Shop) =>
    `<div class="aivm-tryon" data-garment="https://${s.domain}/PATH/TO/PRODUCT-IMAGE.jpg"></div>\n` +
    `<script src="${origin}/w.js" data-shop="${s.key}"></script>`;

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-xl font-bold text-[#861010]">Try-On Pilot Shops</h1>

      {err && (
        <p className="mt-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border p-4">
        <label className="text-sm">Shop name
          <input value={name} onChange={(e) => setName(e.target.value)}
            className="mt-1 block rounded border px-2 py-1" placeholder="Acme Clothing" />
        </label>
        <label className="text-sm">Domain (host only)
          <input value={domain} onChange={(e) => setDomain(e.target.value)}
            className="mt-1 block rounded border px-2 py-1" placeholder="acme.com" />
        </label>
        <button onClick={create} disabled={busy}
          className="rounded-lg bg-[#861010] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? "Creating…" : "Create shop + key"}
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {shops.map((s) => (
          <div key={s.key} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{s.name} <span className="text-xs text-gray-500">({s.domain})</span></div>
                <div className="text-xs text-gray-500">
                  key <code>{s.key}</code> · used {s.used}/{s.quota} · {s.active ? "active" : "disabled"}
                </div>
              </div>
              <button onClick={() => toggle(s.key, !s.active)}
                className="rounded border px-3 py-1 text-xs">
                {s.active ? "Disable" : "Enable"}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded bg-gray-50 p-3 text-xs">{snippet(s)}</pre>
            <button
              onClick={() => navigator.clipboard?.writeText(snippet(s))}
              className="mt-2 rounded border px-3 py-1 text-xs">Copy snippet</button>
          </div>
        ))}
        {shops.length === 0 && <p className="text-sm text-gray-500">No shops yet — create one above.</p>}
      </div>
    </div>
  );
}
