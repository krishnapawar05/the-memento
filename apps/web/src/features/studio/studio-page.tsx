import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Download, RotateCw, ShoppingBag, Sparkles, Upload } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney, type ProductDetailDto, type UploadResponse } from "@/features/shop/api";

type StudioConfig = {
  productTypes: Array<{ key: string; label: string; productSlug: string; reqWidthPx: number; reqHeightPx: number }>;
  examplePrompts: string[];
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
  { id: "enhance", label: "Photo enhancement (active)" },
  { id: "crop_resize", label: "Crop & resize (active)" },
  { id: "text_to_image", label: "Text-to-image generation" },
  { id: "image_to_image", label: "Image-to-image generation" },
  { id: "background_removal", label: "Background removal" },
  { id: "background_replacement", label: "Background replacement" },
] as const;

export function StudioPage() {
  const { user, csrfToken } = useAuth();
  const [config, setConfig] = useState<StudioConfig | null>(null);
  const [history, setHistory] = useState<StudioHistory | null>(null);
  const [productDetail, setProductDetail] = useState<ProductDetailDto | null>(null);

  const [productType, setProductType] = useState("photo-frame");
  const [operation, setOperation] = useState<string>("enhance");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("Editorial warm film");
  const [templateId, setTemplateId] = useState<string>("golden-mat");
  const [upload, setUpload] = useState<UploadResponse | null>(null);
  const [consent, setConsent] = useState(false);

  const [brightness, setBrightness] = useState(1.05);
  const [contrast, setContrast] = useState(1.05);
  const [saturation, setSaturation] = useState(1.05);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [customText, setCustomText] = useState("");

  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [activeDesign, setActiveDesign] = useState<StudioDesign | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "AI Product Studio | THE MEMENTO";
    apiRequest<StudioConfig>("/studio/config")
      .then((res) => {
        setConfig(res);
        if (res.styles[0]) setStyle(res.styles[0]);
      })
      .catch(() => setError("Could not load studio configuration."));
  }, []);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<StudioHistory>("/studio/history");
      setHistory(res);
    } catch {
      // Silent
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

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    setError("");
    setNotice("");
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<UploadResponse>("/uploads", {
          method: "POST",
          csrfToken,
          body: { filename: file.name, dataBase64: String(reader.result ?? ""), purpose: "ai_input" },
        });
        setUpload(res);
        setNotice(`Uploaded privately (${res.widthPx}×${res.heightPx} px). Confirm consent to process.`);
      } catch (err) {
        setError(err instanceof ClientApiError ? err.message : "Upload failed.");
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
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
          inputUploadId: upload?.id ?? null,
          consentAccepted: consent,
          variantId: variantId || null,
          edit: { brightness, contrast, saturation, rotation, customText, fontFamily: "Playfair Display", textColour: "#171717" },
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new ClientApiError(response.status, payload?.error?.code ?? "STUDIO_ERROR", payload?.error?.message ?? "Generation failed.");
      }
      setActiveDesign(payload.design);
      setNotice(`Design processed (${payload.design.widthPx}×${payload.design.heightPx} px). Print check: ${payload.design.printCheckStatus}.`);
      await loadHistory();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Generation could not complete.");
      await loadHistory();
    } finally {
      setBusy(false);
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

  const previewUrl = activeDesign?.previewUrl ?? upload?.previewUrl ?? null;

  return (
    <div className="shell studio-page">
      <Breadcrumbs current="AI Product Studio" />
      <header className="photo-intro">
        <p className="eyebrow">AI Product Studio</p>
        <h1>Design a keepsake only you could make.</h1>
        <p className="photo-description">
          Combine your photograph, creative prompts, presets and product templates — validated privately for print quality before purchase.
        </p>
      </header>

      {config && !config.liveAiConfigured && (
        <Notification>
          Live external AI generation awaits provider credentials (OPENAI_API_KEY). Local photo enhancement, crop, resize, rotation, presets and print-quality checks are active right now.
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
                  const avail = config.capabilities[op.id]?.available;
                  return (
                    <option key={op.id} value={op.id}>
                      {op.label}{!avail ? " (API key pending)" : ""}
                    </option>
                  );
                })}
              </select>
            </FormField>

            <FormField id="studio-upload" label="Photograph upload" hint="JPEG, PNG or WebP (max 8 MB). Private storage.">
              <input id="studio-upload" type="file" accept="image/jpeg,image/png,image/webp" disabled={!user || uploading} onChange={onUpload} className="ui-file" />
            </FormField>

            {upload && (
              <label className="checkbox-row">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>I confirm I have rights to use and process this photograph.</span>
              </label>
            )}

            <FormField id="studio-prompt" label="Prompt">
              <textarea id="studio-prompt" className="ui-select" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the mood, border or layout you want…" />
            </FormField>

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
            <div className="mockup-frame">
              <div className="mockup-print-area">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Private design preview"
                    style={{
                      transform: activeDesign ? undefined : `rotate(${rotation}deg)`,
                      filter: activeDesign ? undefined : `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`,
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

            {activeDesign && (
              <div className={`print-check-box print-check-${activeDesign.printCheckStatus.toLowerCase()}`} role="status">
                <strong>Print check: {activeDesign.printCheckStatus} (preview only — not automatically print-ready)</strong>
                <p>{activeDesign.printCheckNotes}</p>
              </div>
            )}

            <Card className="account-panel">
              <h2>Image editing adjustments</h2>
              <FormField id="st-bright" label={`Brightness (${brightness.toFixed(2)})`}><input id="st-bright" type="range" min="0.7" max="1.4" step="0.05" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} /></FormField>
              <FormField id="st-contrast" label={`Contrast (${contrast.toFixed(2)})`}><input id="st-contrast" type="range" min="0.8" max="1.35" step="0.05" value={contrast} onChange={(e) => setContrast(Number(e.target.value))} /></FormField>
              <FormField id="st-sat" label={`Saturation (${saturation.toFixed(2)})`}><input id="st-sat" type="range" min="0.6" max="1.4" step="0.05" value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} /></FormField>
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
                  <a href={activeDesign.previewUrl} download={`${activeDesign.productType}.png`}>
                    <Download size={16} aria-hidden="true" /> Download preview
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
                  <Button type="button" variant="outline" onClick={() => setActiveDesign(d)}>Open in canvas</Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
