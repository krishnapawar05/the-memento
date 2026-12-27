import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { Download, RotateCw, ShoppingBag, Sparkles, Trash2, Upload, ZoomIn } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney, type ProductDetailDto, type UploadResponse } from "@/features/shop/api";

type BgPreset = { id: string; label: string; hex: string };

type StudioConfig = {
  productTypes: Array<{ key: string; label: string; productSlug: string; reqWidthPx: number; reqHeightPx: number }>;
  examplePrompts: string[];
  backgroundPresets: BgPreset[];
  enabledOps: string[];
  styles: string[];
  templates: Array<{ id: string; label: string; description: string; style: string }>;
  maxPerUserDay: number;
  liveAiConfigured: boolean;
  localEditingReady: boolean;
  capabilities: Record<string, { available: boolean; mode: string }>;
};

type StudioDesign = {
  id: string;
  title: string;
  productType: string;
  variantId: string | null;
  widthPx: number;
  heightPx: number;
  printCheckStatus: "PASSED" | "WARNING" | "FAILED";
  printCheckNotes: string;
  previewUrl: string;
  createdAt: string;
};

type StudioRequest = {
  id: string;
  productType: string;
  operation: string;
  style: string;
  status: string;
  provider: string;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
};

type StudioHistory = {
  requests: StudioRequest[];
  designs: StudioDesign[];
  quota: { usedToday: number; limitToday: number; remainingToday: number };
};

const OPERATIONS = [
  { id: "enhance", label: "Photo enhancement (local sharp)" },
  { id: "crop_resize", label: "Crop & resize (local sharp)" },
  { id: "collage", label: "Multi-photo collage (2–4 photos)" },
  { id: "background_removal", label: "Background removal (transparent PNG)" },
  { id: "background_replacement", label: "Background replacement (solid/preset)" },
  { id: "text_to_image", label: "Text-to-image generation (AI)" },
  { id: "image_to_image", label: "Image-to-image generation (AI)" },
] as const;

const ASPECT_RATIOS = ["original", "1:1", "4:5", "3:2", "16:9"] as const;

export function StudioPage() {
  const { user, csrfToken } = useAuth();
  const [config, setConfig] = useState<StudioConfig | null>(null);
  const [history, setHistory] = useState<StudioHistory | null>(null);
  const [productDetail, setProductDetail] = useState<ProductDetailDto | null>(null);

  const [productType, setProductType] = useState("photo-frame");
  const [operation, setOperation] = useState<string>("enhance");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("Premium");
  const [templateId, setTemplateId] = useState<string>("wedding-frame");
  const [uploads, setUploads] = useState<UploadResponse[]>([]);
  const [consent, setConsent] = useState(false);

  const [brightness, setBrightness] = useState(1.05);
  const [contrast, setContrast] = useState(1.05);
  const [saturation, setSaturation] = useState(1.05);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [denoise, setDenoise] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [aspectRatio, setAspectRatio] = useState<(typeof ASPECT_RATIOS)[number]>("original");
  const [bgColour, setBgColour] = useState("#F4EFE8");
  const [customText, setCustomText] = useState("");

  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [activeDesign, setActiveDesign] = useState<StudioDesign | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [zoomedPreview, setZoomedPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "AI Product Studio | THE MEMENTO";
    apiRequest<StudioConfig>("/studio/config")
      .then((res) => {
        setConfig(res);
        if (res.styles[0]) setStyle(res.styles[0]);
        if (res.templates[0]) setTemplateId(res.templates[0].id);
      })
      .catch(() => setError("Could not load studio configuration."));
  }, []);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<StudioHistory>("/studio/history");
      setHistory(res);
    } catch {
      // Silent background load
    }
  }, [user]);

  useEffect(() => {
    if (user) void loadHistory();
  }, [user, loadHistory]);

  const selectedProductMeta = useMemo(
    () => config?.productTypes.find((p) => p.key === productType) ?? null,
    [config, productType],
  );

  useEffect(() => {
    if (!selectedProductMeta) return;
    apiRequest<ProductDetailDto>(`/products/${encodeURIComponent(selectedProductMeta.productSlug)}`)
      .then((res) => {
        setProductDetail(res);
        setVariantId(res.variants[0]?.id ?? "");
      })
      .catch(() => setProductDetail(null));
  }, [selectedProductMeta]);

  async function ingestFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || !user) return;
    setError("");
    setNotice("");
    setUploading(true);
    try {
      const selected = Array.from(fileList).slice(0, 4);
      const uploaded: UploadResponse[] = [];
      for (const file of selected) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error(`${file.name}: use JPEG, PNG or WebP.`);
        }
        if (file.size > 8 * 1024 * 1024) {
          throw new Error(`${file.name}: exceeds the 8 MB limit.`);
        }
        const dataBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
          reader.readAsDataURL(file);
        });
        const res = await apiRequest<UploadResponse>("/uploads", {
          method: "POST",
          csrfToken,
          body: { filename: file.name, dataBase64, purpose: "ai_input" },
        });
        uploaded.push(res);
      }
      setUploads((prev) => [...prev, ...uploaded].slice(-4));
      setNotice(`Uploaded ${uploaded.length} photo(s) privately. Confirm consent to process.`);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function onUpload(event: ChangeEvent<HTMLInputElement>) {
    void ingestFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (!user || uploading) return;
    void ingestFiles(event.dataTransfer.files);
  }

  async function runGeneration(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      setError("Sign in to use the studio and save private designs.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/v1/studio/generate", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `stu_${crypto.randomUUID()}`,
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
        body: JSON.stringify({
          productType,
          operation,
          prompt,
          style,
          templateId,
          inputUploadId: uploads[0]?.id ?? null,
          inputUploadIds: operation === "collage" ? uploads.map((u) => u.id) : undefined,
          consentAccepted: consent,
          variantId: variantId || null,
          edit: {
            brightness,
            contrast,
            saturation,
            rotation,
            denoise,
            zoom,
            aspectRatio,
            bgColour,
            customText,
            fontFamily: "Playfair Display",
            textColour: "#171717",
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new ClientApiError(response.status, payload?.error?.code ?? "STUDIO_ERROR", payload?.error?.message ?? "Generation failed.");
      }
      setActiveDesign(payload.design);
      setCompareOriginal(false);
      setNotice(`Design processed (${payload.design.widthPx}×${payload.design.heightPx} px). Print check: ${payload.design.printCheckStatus}.`);
      await loadHistory();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Generation could not complete.");
      await loadHistory();
    } finally {
      setBusy(false);
    }
  }

  async function revalidatePrintCheck() {
    if (!activeDesign || !user) return;
    setError("");
    try {
      const updated = await apiRequest<StudioDesign>(`/studio/designs/${activeDesign.id}/validate`, {
        method: "POST",
        csrfToken,
        body: { variantId: variantId || null },
      });
      setActiveDesign(updated);
      setNotice(`Print check updated: ${updated.printCheckStatus}.`);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not validate print quality.");
    }
  }

  async function archiveDesign(designId: string) {
    if (!user) return;
    try {
      await apiRequest(`/studio/designs/${designId}`, { method: "DELETE", csrfToken });
      if (activeDesign?.id === designId) setActiveDesign(null);
      await loadHistory();
      setNotice("Saved design archived.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not remove design.");
    }
  }

  async function addDesignToCart() {
    if (!activeDesign || !variantId || !user) return;
    setError("");
    try {
      await apiRequest("/cart/items", {
        method: "POST",
        csrfToken,
        body: { variantId, quantity, generatedDesignId: activeDesign.id },
      });
      setNotice("Generated design added to your shopping bag.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not add design to bag.");
    }
  }

  const originalUrl = uploads[0]?.previewUrl ?? null;
  const previewUrl = compareOriginal && originalUrl ? originalUrl : activeDesign?.previewUrl ?? originalUrl;

  return (
    <div className="shell studio-page">
      <Breadcrumbs current="AI Product Studio" />
      <header className="photo-intro">
        <p className="eyebrow">AI Product Studio</p>
        <h1>Design a keepsake only you could make.</h1>
        <p className="photo-description">
          Combine your photographs, creative prompts, presets and product templates — validated privately for print quality before purchase.
        </p>
      </header>

      {config && !config.liveAiConfigured && (
        <Notification>
          Live external AI generation awaits provider credentials (OPENAI_API_KEY). Local photo enhancement, crop, aspect ratio, zoom, denoise, rotation, multi-photo collage, solid-backdrop removal/replacement, presets and print-quality checks are active right now.
        </Notification>
      )}
      {!user && (
        <Notification>
          Sign in to upload photographs privately, generate designs and save them to your bag.{" "}
          <Link className="text-link inline-policy-link" to="/login">Sign in</Link>
        </Notification>
      )}
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}

      {!config ? (
        <LoadingState label="Loading studio workspace…" />
      ) : (
        <div className="studio-workspace">
          <form className="studio-panel" onSubmit={runGeneration}>
            <FormField id="studio-product" label="Product type">
              <select id="studio-product" className="ui-select" value={productType} onChange={(e) => setProductType(e.target.value)}>
                {config.productTypes.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
            </FormField>

            <FormField id="studio-op" label="Operation">
              <select id="studio-op" className="ui-select" value={operation} onChange={(e) => setOperation(e.target.value)}>
                {OPERATIONS.map((op) => {
                  const cap = config.capabilities[op.id];
                  const suffix = !cap?.available ? " (API key pending)" : "";
                  return (
                    <option key={op.id} value={op.id}>
                      {op.label}{suffix}
                    </option>
                  );
                })}
              </select>
            </FormField>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              style={{
                border: `1px dashed ${dragging ? "#171717" : "#B69A78"}`,
                background: dragging ? "#E8DED2" : "#F4EFE8",
                padding: "10px",
                borderRadius: "4px",
              }}
            >
              <FormField id="studio-upload" label="Photograph upload (up to 4 for collage)" hint="Drag & drop or choose JPEG, PNG or WebP (max 8 MB). Private storage.">
                <input
                  id="studio-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={!user || uploading}
                  onChange={onUpload}
                  className="ui-file"
                />
              </FormField>
              {uploads.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px", marginTop: "8px" }}>
                  {uploads.map((u, idx) => (
                    <div key={u.id} style={{ position: "relative", border: "1px solid #E8DED2", background: "#fff", padding: "4px" }}>
                      <img src={u.previewUrl} alt={`Uploaded photo ${idx + 1}`} style={{ width: "100%", height: "68px", objectFit: "cover", display: "block" }} />
                      <span className="account-muted" style={{ fontSize: "11px" }}>{u.widthPx}×{u.heightPx}</span>
                      <button
                        type="button"
                        aria-label={`Remove upload ${idx + 1}`}
                        onClick={() => setUploads((prev) => prev.filter((item) => item.id !== u.id))}
                        style={{ position: "absolute", top: "4px", right: "4px", background: "#171717", color: "#fff", borderRadius: "50%", width: "22px", height: "22px", display: "grid", placeItems: "center" }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {uploads.length > 0 && (
              <label className="checkbox-row">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>I confirm I have rights to use and process these photographs.</span>
              </label>
            )}

            <FormField id="studio-prompt" label={`Prompt (${prompt.length}/500)`}>
              <textarea
                id="studio-prompt"
                className="ui-select"
                rows={3}
                maxLength={500}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the mood, border or layout you want…"
              />
            </FormField>
            {prompt && (
              <Button type="button" variant="outline" onClick={() => setPrompt("")}>Clear prompt</Button>
            )}

            <div className="prompt-chips" role="group" aria-label="Example prompts">
              {config.examplePrompts.map((ex) => (
                <button key={ex} type="button" onClick={() => setPrompt(ex)}>{ex}</button>
              ))}
            </div>

            <FormField id="studio-style" label="Design style">
              <select id="studio-style" className="ui-select" value={style} onChange={(e) => setStyle(e.target.value)}>
                {config.styles.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </FormField>

            <fieldset className="custom-fieldset">
              <legend>Preset templates</legend>
              <div className="template-grid">
                {config.templates.map((tpl) => (
                  <button key={tpl.id} type="button" aria-pressed={templateId === tpl.id} onClick={() => { setTemplateId(tpl.id); setStyle(tpl.style); }}>
                    <strong>{tpl.label}</strong>
                    <span>{tpl.description}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <Button type="submit" disabled={!user || busy || uploading}>
              <Sparkles size={16} aria-hidden="true" />
              {busy ? "Processing…" : activeDesign ? "Regenerate" : "Generate"}
            </Button>

            {history && (
              <p className="sample-note">
                Daily studio usage: {history.quota.usedToday} / {history.quota.limitToday} ({history.quota.remainingToday} remaining)
              </p>
            )}
          </form>

          <section className="studio-stage-col" aria-label="Design preview canvas">
            <div className={`mockup-frame mockup-${productType}`}>
              <div
                className="mockup-print-area"
                style={{
                  background: operation === "background_removal"
                    ? "repeating-conic-gradient(#E8DED2 0% 25%, #FFFFFF 0% 50%) 50% / 16px 16px"
                    : operation === "background_replacement"
                      ? bgColour
                      : undefined,
                }}
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={compareOriginal ? "Original uploaded photograph" : "Private design preview"}
                    style={{
                      transform: `${activeDesign && !compareOriginal ? "" : `rotate(${rotation}deg) `}scale(${zoomedPreview ? 1.5 : 1})`,
                      filter: activeDesign && !compareOriginal ? undefined : `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`,
                      transition: "transform 0.2s ease",
                    }}
                  />
                ) : (
                  <div className="mockup-placeholder">
                    <Upload size={26} aria-hidden="true" />
                    <p>{selectedProductMeta?.label ?? "Product preview"}</p>
                    <span>Upload a photograph or enter a prompt to begin</span>
                  </div>
                )}
                {customText && <p className="mockup-text-overlay">{customText}</p>}
              </div>
            </div>

            {previewUrl && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {activeDesign && originalUrl && (
                  <Button type="button" variant="outline" onClick={() => setCompareOriginal((v) => !v)}>
                    {compareOriginal ? "Show generated design" : "Compare original"}
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => setZoomedPreview((z) => !z)}>
                  <ZoomIn size={15} aria-hidden="true" /> {zoomedPreview ? "Reset zoom" : "Zoom 150%"}
                </Button>
              </div>
            )}

            {activeDesign && (
              <div className={`print-check-box print-check-${activeDesign.printCheckStatus.toLowerCase()}`} role="status">
                <strong>Print check: {activeDesign.printCheckStatus} (preview only — not automatically print-ready)</strong>
                <p>{activeDesign.printCheckNotes}</p>
                <Button type="button" variant="outline" onClick={revalidatePrintCheck}>Revalidate for selected size</Button>
              </div>
            )}

            <Card className="account-panel">
              <h2>Image editing & background tools</h2>
              <FormField id="st-aspect" label="Crop aspect ratio">
                <select id="st-aspect" className="ui-select" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as (typeof ASPECT_RATIOS)[number])}>
                  {ASPECT_RATIOS.map((r) => <option key={r} value={r}>{r === "original" ? "Original ratio" : r}</option>)}
                </select>
              </FormField>
              <FormField id="st-zoom" label={`Crop zoom (${zoom.toFixed(2)}×)`}><input id="st-zoom" type="range" min="1" max="2.5" step="0.1" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></FormField>
              <FormField id="st-bright" label={`Brightness (${brightness.toFixed(2)})`}><input id="st-bright" type="range" min="0.7" max="1.4" step="0.05" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} /></FormField>
              <FormField id="st-contrast" label={`Contrast (${contrast.toFixed(2)})`}><input id="st-contrast" type="range" min="0.8" max="1.35" step="0.05" value={contrast} onChange={(e) => setContrast(Number(e.target.value))} /></FormField>
              <FormField id="st-sat" label={`Saturation (${saturation.toFixed(2)})`}><input id="st-sat" type="range" min="0.6" max="1.4" step="0.05" value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} /></FormField>
              <label className="checkbox-row">
                <input type="checkbox" checked={denoise} onChange={(e) => setDenoise(e.target.checked)} />
                <span>Apply noise reduction (median filter)</span>
              </label>
              <FormField id="st-bg" label="Backdrop colour (replace / collage)">
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                  {(config.backgroundPresets ?? []).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      title={p.label}
                      aria-label={`Background ${p.label}`}
                      aria-pressed={bgColour.toLowerCase() === p.hex.toLowerCase()}
                      onClick={() => setBgColour(p.hex)}
                      style={{
                        width: "28px",
                        height: "28px",
                        borderRadius: "50%",
                        background: p.hex,
                        border: bgColour.toLowerCase() === p.hex.toLowerCase() ? "2px solid #171717" : "1px solid #B69A78",
                      }}
                    />
                  ))}
                  <input type="color" aria-label="Custom background colour" value={bgColour} onChange={(e) => setBgColour(e.target.value)} />
                </div>
              </FormField>
              <FormField id="st-text" label="Overlay caption (optional)"><Input id="st-text" maxLength={120} value={customText} onChange={(e) => setCustomText(e.target.value)} /></FormField>
              <Button type="button" variant="outline" onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}>
                <RotateCw size={15} aria-hidden="true" /> Rotate 90°
              </Button>
            </Card>
          </section>

          <aside className="studio-panel" aria-label="Product options and cart">
            <h2>Product configuration</h2>
            {productDetail ? (
              <>
                <p className="account-muted">{productDetail.name}</p>
                <FormField id="st-variant" label="Size & material">
                  <select id="st-variant" className="ui-select" value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                    {productDetail.variants.map((v) => (
                      <option key={v.id} value={v.id}>{v.label} — {formatMoney(v.effectivePriceMinor, v.currency)}</option>
                    ))}
                  </select>
                </FormField>
                <FormField id="st-qty" label="Quantity">
                  <Input id="st-qty" type="number" min={1} max={10} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} />
                </FormField>
              </>
            ) : (
              <p className="account-muted">Product variants load from the published catalogue.</p>
            )}

            <div className="studio-side-actions">
              <Button type="button" disabled={!activeDesign || !variantId || activeDesign.printCheckStatus === "FAILED"} onClick={addDesignToCart}>
                <ShoppingBag size={16} aria-hidden="true" /> Add design to bag
              </Button>
              {activeDesign && (
                <Button asChild variant="outline">
                  <a href={`${activeDesign.previewUrl}?download=1`} download={`${activeDesign.productType}.png`}>
                    <Download size={16} aria-hidden="true" /> Download {activeDesign.printCheckStatus === "PASSED" ? "design" : "preview only"}
                  </a>
                </Button>
              )}
              <Button asChild variant="outline"><Link to="/cart">View shopping bag</Link></Button>
            </div>
          </aside>
        </div>
      )}

      {user && history && (
        <section className="photo-section" aria-labelledby="studio-history-title">
          <h2 id="studio-history-title">Generation history & saved designs</h2>
          {history.designs.length === 0 && history.requests.length === 0 ? (
            <EmptyState title="No studio activity yet" description="Your generated designs and requests will appear privately here." />
          ) : (
            <div className="account-summary-grid">
              {history.designs.map((d) => (
                <Card key={d.id} className="account-panel">
                  <p className="eyebrow">Print check: {d.printCheckStatus}</p>
                  <h3>{d.title}</h3>
                  <p className="account-muted">{d.widthPx}×{d.heightPx} px</p>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <Button type="button" variant="outline" onClick={() => { setActiveDesign(d); setCompareOriginal(false); }}>Open in canvas</Button>
                    <Button type="button" variant="outline" aria-label={`Archive ${d.title}`} onClick={() => void archiveDesign(d.id)}>
                      <Trash2 size={14} aria-hidden="true" /> Remove
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
