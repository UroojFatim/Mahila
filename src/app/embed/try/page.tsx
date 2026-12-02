/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, Upload, Sparkles, Download, Loader2 } from "lucide-react";

const PRESETS = [
  { id: "model1.jpg", label: "Model 1" },
  { id: "model2.jpg", label: "Model 2" },
  { id: "model3.jpg", label: "Model 3" },
  { id: "model4.jpg", label: "Model 4" },
];

export default function EmbedTryPage() {
  const [shop, setShop] = useState("");
  const [garmentUrl, setGarmentUrl] = useState("");
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [quotaReached, setQuotaReached] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setShop(q.get("shop") || "");
    setGarmentUrl(q.get("garment") || "");
  }, []);

  const personPreview = uploadPreview || `/tryon-models/${presetId}`;

  const close = () => window.parent?.postMessage("aivm:close", "*");

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    setUploadFile(f);
    setUploadPreview(URL.createObjectURL(f));
    setResult("");
    setError("");
  };

  const clearUpload = () => {
    setUploadFile(null);
    setUploadPreview("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const runTryOn = async () => {
    setError("");
    if (!shop || !garmentUrl) { setError("This try-on link is misconfigured."); return; }
    setLoading(true);
    setResult("");
    setStatusMsg("Submitting…");
    try {
      const fd = new FormData();
      fd.append("shop", shop);
      fd.append("garmentUrl", garmentUrl);
      if (uploadFile) fd.append("personFile", uploadFile);
      else fd.append("presetId", presetId);

      const res = await fetch("/api/embed/tryon", { method: "POST", body: fd });
      const data = await res.json();
      if (res.status === 409 || data?.quotaReached) {
        setQuotaReached(true);
        throw new Error(data?.message || "Trial limit reached.");
      }
      if (!res.ok || !data?.jobId) {
        throw new Error(data?.message || "Try-on failed. Please try again.");
      }

      const jobId: string = data.jobId;
      const startedAt = Date.now();
      const TIMEOUT_MS = 15 * 60 * 1000;
      setStatusMsg("Warming up the try-on engine — the first try can take ~60–90s…");

      while (true) {
        await new Promise((r) => setTimeout(r, 4000));
        if (Date.now() - startedAt > TIMEOUT_MS) throw new Error("Timed out. Please try again.");

        const sres = await fetch(`/api/tryon/status?id=${encodeURIComponent(jobId)}`);
        const sdata = await sres.json();
        if (sdata?.status === "COMPLETED" && sdata?.result) { setResult(sdata.result); break; }
        if (!sres.ok || ["FAILED", "CANCELLED", "TIMED_OUT"].includes(sdata?.status)) {
          throw new Error(sdata?.message || "Try-on failed. Please try again.");
        }
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setStatusMsg(
          sdata?.status === "IN_PROGRESS"
            ? `Generating your try-on… (${elapsed}s)`
            : `Warming up the try-on engine — first try ~60–90s… (${elapsed}s)`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try-on failed.");
    } finally {
      setLoading(false);
      setStatusMsg("");
    }
  };

  return (
    <div className="min-h-screen w-full bg-white p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-[#861010]">
              <Sparkles className="h-5 w-5" /> AI Virtual Mirror
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              See this outfit on a model — or upload your own photo.
            </p>
          </div>
          <button onClick={close} className="rounded-full p-1 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {quotaReached ? (
          <div className="mt-10 rounded-2xl border border-gray-200 p-8 text-center">
            <h2 className="text-lg font-bold text-gray-800">Trial limit reached</h2>
            <p className="mt-2 text-sm text-gray-500">
              This shop’s free try-on trial is used up. Contact us to keep it live on your store.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-gray-800">Choose a model</h4>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { setPresetId(p.id); clearUpload(); setResult(""); }}
                    className={`relative overflow-hidden rounded-lg border-2 transition ${
                      !uploadFile && presetId === p.id
                        ? "border-[#861010] ring-2 ring-[#861010]/30"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <img src={`/tryon-models/${p.id}`} alt={p.label} className="h-28 w-full object-cover" />
                  </button>
                ))}
              </div>

              <div className="mt-3 flex items-center gap-3">
                <button
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:border-[#861010] hover:text-[#861010]"
                >
                  <Upload className="h-4 w-4" /> Upload your photo
                </button>
                {uploadFile && (
                  <span className="text-xs text-gray-500">
                    {uploadFile.name} · <button onClick={clearUpload} className="underline hover:text-[#861010]">remove</button>
                  </span>
                )}
                <input ref={fileRef} type="file" accept="image/*" onChange={onPick} className="hidden" />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <figure className="text-center">
                <img src={personPreview} alt="You" className="h-56 w-full rounded-lg object-cover bg-gray-50" />
                <figcaption className="mt-1 text-xs text-gray-500">{uploadFile ? "Your photo" : "Model"}</figcaption>
              </figure>
              <figure className="text-center">
                {garmentUrl ? (
                  <img src={garmentUrl} alt="Garment" className="h-56 w-full rounded-lg object-contain bg-gray-50" />
                ) : (
                  <div className="h-56 w-full rounded-lg bg-gray-50" />
                )}
                <figcaption className="mt-1 text-xs text-gray-500">Outfit</figcaption>
              </figure>
              <figure className="text-center">
                <div className="relative h-56 w-full rounded-lg bg-gray-50 overflow-hidden flex items-center justify-center">
                  {loading ? (
                    <div className="flex flex-col items-center gap-2 text-gray-500 px-2 text-center">
                      <Loader2 className="h-6 w-6 animate-spin" />
                      <span className="text-xs">{statusMsg || "Generating…"}</span>
                    </div>
                  ) : result ? (
                    <img src={result} alt="Try-on result" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xs text-gray-400 px-2 text-center">Your try-on result appears here</span>
                  )}
                </div>
                <figcaption className="mt-1 text-xs text-gray-500">Result</figcaption>
              </figure>
            </div>

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                onClick={runTryOn}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#861010] px-5 py-3 text-sm font-bold text-white shadow hover:bg-[#6e0d0d] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {loading ? "Generating…" : "Try It On"}
              </button>
              {result && (
                <a
                  href={result}
                  download="tryon.jpg"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 hover:border-gray-500"
                >
                  <Download className="h-4 w-4" /> Download
                </a>
              )}
            </div>

            <p className="mt-3 text-[11px] leading-snug text-gray-400">
              AI-generated preview for illustration. Actual fit and colour may vary. Your photo is processed to create the preview and is not stored.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
