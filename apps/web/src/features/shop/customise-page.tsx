import { useCallback, useRef, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { DesignView } from "./design-view";
import { adjustments, drawDesign, type Edits } from "./artwork";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import {
  formatMoney,
  type ProductDetailDto,
  type SavedCustomisationDto,
  type UploadResponse,
} from "./api";

const TEXT_COLOURS = [
  { label: "Charcoal", hex: "#171717" },
  { label: "Warm Ivory", hex: "#F4EFE8" },
  { label: "Muted Gold", hex: "#B69A78" },
] as const;

const FONTS = ["Playfair Display", "Inter", "Georgia"] as const;

export function CustomisePage() {
  const { productSlug = "" } = useParams();
  const [params] = useSearchParams();
  const { user, csrfToken } = useAuth();

  const [product, setProduct] = useState<ProductDetailDto | null>(null);
  const [variantId, setVariantId] = useState(params.get("variant") ?? "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [customText, setCustomText] = useState("");
  const [fontFamily, setFontFamily] = useState<(typeof FONTS)[number]>("Playfair Display");
  const [textColour, setTextColour] = useState("#171717");
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);

  const [upload, setUpload] = useState<UploadResponse | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedList, setSavedList] = useState<SavedCustomisationDto[]>([]);

  useEffect(() => {
    apiRequest<ProductDetailDto>("/products/" + encodeURIComponent(productSlug))
      .then((res) => {
        setProduct(res);
        setVariantId((current) =>
          res.variants.some((v) => v.id === current) ? current : (res.variants[0]?.id ?? ""),
        );
        document.title = `Personalise ${res.name} | THE MEMENTO`;
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Product unavailable."));
  }, [productSlug]);

  const loadSaved = useCallback(async (productId: string) => {
    if (!user) return;
    try {
      const res = await apiRequest<{ items: SavedCustomisationDto[] }>(
        `/customisations?productId=${encodeURIComponent(productId)}`,
      );
      setSavedList(res.items);
    } catch {
      // Ignore silent list fetch error
    }
  }, [user]);

  useEffect(() => {
    if (product && user) void loadSaved(product.id);
  }, [product, user, loadSaved]);

  const variant = useMemo(
    () => product?.variants.find((v) => v.id === variantId) ?? product?.variants[0] ?? null,
    [product, variantId],
  );

  const [photo,setPhoto]=useState<HTMLImageElement | null>(null);
  const [enlarged,setEnlarged]=useState<HTMLCanvasElement | null>(null);
  const [progress,setProgress]=useState<number | null>(null);
  const controller=useRef<AbortController | null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const [settings,setSettings]=useState(adjustments);
  const [size,setSize]=useState<{width:number;height:number} | null>(null);
  const edits:Edits={...settings,upscale:Boolean(enlarged),width:size?.width??variant?.printWidthPx??1200,height:size?.height??variant?.printHeightPx??1500};
  const validSize=edits.width>=64 && edits.height>=64 && edits.width<=4096 && edits.height<=4096;
  const design={edits:validSize?edits:{...edits,width:1200,height:1200},x:panX,y:panY,zoom,rotation,customText,fontFamily,textColour};
  async function enhance(){
    if(!photo)return;
    const control=new AbortController();
    controller.current=control;
    setError("");setProgress(0);
    try{
      const {upscale}=await import("./upscale");
      const next=await upscale(photo,setProgress,control.signal);
      if(!control.signal.aborted){
        setEnlarged(next);
        setSize({width:next.width,height:next.height});
      }
    }catch{
      if(!control.signal.aborted)setError("AI enlargement could not run on this device. Try a smaller image.");
    }finally{setProgress(null);}
  }
  function download(){
    const output=document.createElement("canvas");
    drawDesign(output,enlarged??photo,design,4096);
    output.toBlob(blob=>{
      if(!blob){setError("Could not export this size.");return;}
      const a=document.createElement("a");
      a.download=productSlug+"-artwork.png";a.href=URL.createObjectURL(blob);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }

  // Client-side live estimate (server performs authoritative check on save).
  const printEstimate = useMemo(() => {
    const reqW = variant?.printWidthPx ?? 1200;
    const reqH = variant?.printHeightPx ?? 1200;
    if (!upload && localPreview) return { status: "PENDING", note: "Sign in and upload your photo for a print check." };
    if (!upload) {
      return {
        status: product?.customConfig?.requiresPhoto ? "FAILED" : "PENDING",
        note: product?.customConfig?.requiresPhoto
          ? `Upload a photo (${reqW}×${reqH} px minimum) to validate print readiness.`
          : "No photo uploaded. Text-only layout preview is active.",
      };
    }
    const retained=Math.min(1,(rotation%180?upload.heightPx:upload.widthPx)/edits.width/zoom,
      (rotation%180?upload.widthPx:upload.heightPx)/edits.height/zoom);
    const effW=Math.floor(edits.width*retained);
    const effH=Math.floor(edits.height*retained);
    const ratio = Math.min(effW / reqW, effH / reqH);
    if (ratio >= 1) return { status: "PASSED", note: `Meets ${reqW}×${reqH} px minimum (${effW}×${effH} px effective).` };
    if (ratio >= 0.7) return { status: "WARNING", note: `Slightly below recommended ${reqW}×${reqH} px (${effW}×${effH} px effective).` };
    return { status: "FAILED", note: `Resolution too low (${effW}×${effH} px vs ${reqW}×${reqH} px required).` };
  }, [upload, variant, zoom, product, localPreview, rotation, edits.width, edits.height]);

  useEffect(() => () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
  }, [localPreview]);

  async function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setNotice("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Image must be smaller than 8 MB.");
      return;
    }

    setUploading(true);
    setPhoto(null); setEnlarged(null); setSize(null);
    setUpload(null);
    setLocalPreview(null);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      setPhoto(image);
      setLocalPreview(url);
      if (!user) {
        setNotice("Previewing locally. Sign in to upload privately and validate print resolution.");
        return;
      }
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const res = await apiRequest<UploadResponse>("/uploads", {
        method: "POST", csrfToken,
        body: { filename: file.name, dataBase64, purpose: "customisation" },
      });
      setUpload(res);
      setNotice(`Uploaded privately (${res.widthPx}×${res.heightPx} px).`);
    } catch (err) {
      setPhoto(null);
      setLocalPreview(null);
      URL.revokeObjectURL(url);
      setError(err instanceof ClientApiError ? err.message : "This image could not be opened. Choose another photograph.");
    } finally {

      setUploading(false);
    }
  }

  async function saveDesign(event: FormEvent) {
    event.preventDefault();
    if (!product || !variant) return;
    if (!user) {
      setError("Sign in to save your personalised design.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await apiRequest<SavedCustomisationDto>("/customisations", {
        method: "POST",
        csrfToken,
        body: {
          productId: product.id,
          variantId: variant.id,
          uploadId: upload?.id ?? null,
          customText,
          fontFamily,
          textColour,
          crop: { x: panX, y: panY, zoom, rotation, edits },
        },
      });
      setNotice(`Design saved. Server print check: ${saved.printCheckStatus} — ${saved.printCheckNotes}`);
      await loadSaved(product.id);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not save design.");
    } finally {
      setSaving(false);
    }
  }

  if (error && !product) {
    return (
      <div className="shell shop-page">
        <Breadcrumbs current="Customisation" />
        <ErrorState title="Customiser unavailable" description={error} />
      </div>
    );
  }

  if (!product) {
    return <div className="shell shop-page"><LoadingState label="Loading customiser…" /></div>;
  }

  if (!product.customisable) {
    return (
      <div className="shell shop-page">
        <Breadcrumbs current={product.name} />
        <Notification>This piece is not currently customisable.</Notification>
        <Button asChild variant="outline"><Link to={`/shop/products/${product.slug}`}>Back to product</Link></Button>
      </div>
    );
  }

  const previewSrc = localPreview ?? upload?.previewUrl;

  return (
    <div className="shell shop-page">
      <Breadcrumbs current={`Personalise ${product.name}`} />
      <header className="customise-header">
        <div>
          <p className="eyebrow">Customisation studio</p>
          <h1>Personalise {product.name}.</h1>
          <p className="sample-note">
            Screen preview only — decorative mockups are not print-ready files. Resolution and manufacturing rules are validated before acceptance.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to={`/shop/products/${product.slug}`}><ArrowLeft size={16} aria-hidden="true" /> Back to product</Link>
        </Button>
      </header>

      <div className={"customise-layout"+(photo || customText ? " has-artwork":"")}>
        <section className="customise-stage" aria-label="Product preview mockup">
          {previewSrc && <img hidden src={previewSrc} alt="Your uploaded preview" />}
          {variant && <DesignView product={product} variant={variant} photo={enlarged??photo} design={design}
            onPan={(x,y)=>{setPanX(Math.max(-40,Math.min(40,Math.round(x))));setPanY(Math.max(-40,Math.min(40,Math.round(y))));}} />}
          {!photo && !customText && <p className="sample-note">Add a photo or text to personalise the model.</p>}
          <div className={`print-check-box print-check-${printEstimate.status.toLowerCase()}`} role="status">
            <strong>Print check: {printEstimate.status}</strong>
            <p>{printEstimate.note}</p>
          </div>
        </section>

        <form className="customise-controls" onSubmit={saveDesign}>
          {error && <Notification tone="error">{error}</Notification>}
          {notice && <Notification>{notice} {!user && <Link className="text-link" to="/login">Sign in</Link>}</Notification>}

          <FormField id="cust-variant" label="Variant & size">
            <select
              id="cust-variant"
              className="ui-select"
              value={variantId}
              onChange={(e) => { setVariantId(e.target.value); setSize(null); }}
            >
              {product.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {formatMoney(v.effectivePriceMinor, v.currency)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="cust-photo" label="Upload photograph" hint="JPEG, PNG or WebP, max 8 MB. Stored privately.">
            <input id="cust-photo" type="file" disabled={uploading || saving || progress!==null} accept="image/jpeg,image/png,image/webp" onChange={onFileSelected} className="ui-file" />
          </FormField>

          <fieldset className="custom-fieldset">
            <legend>Crop & positioning</legend>
            <div className="art-size">
              {(["width","height"] as const).map(axis=><label key={axis}>{axis==="width"?"Width":"Height"} (px)
                <Input type="number" required min={64} max={4096} value={edits[axis]||""} onChange={e=>setSize({width:edits.width,height:edits.height,[axis]:Math.trunc(+e.target.value)})}/>
              </label>)}
              <button type="button" className="text-link" onClick={()=>setSize(null)}>Fit product</button>
            </div>
            <p className="sample-note">64–4096 px per side. Different proportions add margins. Physical size follows your variant.</p>
            <FormField id="cust-zoom" label={`Zoom (${zoom.toFixed(1)}×)`}>
              <input id="cust-zoom" type="range" min="1" max="3" step="0.1" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
            </FormField>
            <FormField id="cust-pan-x" label="Horizontal position">
              <input id="cust-pan-x" type="range" min="-40" max="40" step="1" value={panX} onChange={(e) => setPanX(Number(e.target.value))} />
            </FormField>
            <FormField id="cust-pan-y" label="Vertical position">
              <input id="cust-pan-y" type="range" min="-40" max="40" step="1" value={panY} onChange={(e) => setPanY(Number(e.target.value))} />
            </FormField>
            <div className="photo-actions">
              <Button type="button" variant="outline" onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}>
                <RotateCw size={15} aria-hidden="true" /> Rotate 90°
              </Button>
              <Button type="button" variant="outline" onClick={() => { setZoom(1); setPanX(0); setPanY(0); setRotation(0); }}>
                Reset crop
              </Button>
            </div>
          </fieldset>

          <fieldset className="custom-fieldset" disabled={!photo || uploading}>
            <legend>Photo enhancement</legend>
            <div className="photo-actions">
              <Button type="button" variant="outline" onClick={()=>setSettings({brightness:104,contrast:109,colour:108,warmth:2,sharpness:32})}>Enhance</Button>
              <Button type="button" variant="outline" onClick={()=>setSettings(adjustments)}>Reset tones</Button>
            </div>
            {([["brightness","Brightness",50,150],["contrast","Contrast",50,150],["colour","Saturation",0,200],["warmth","Warmth",-50,50],["sharpness","Sharpness",0,100]] as const).map(([key,label,min,max])=>
              <FormField key={key} id={"adjust-"+key} label={label+" · "+settings[key]}>
                <input id={"adjust-"+key} type="range" min={min} max={max} value={settings[key]} onChange={e=>setSettings({...settings,[key]:+e.target.value})}/>
              </FormField>)}
            {progress!==null ? <Button type="button" variant="outline" onClick={()=>controller.current?.abort()}>Cancel AI upscale ({progress}%)</Button>
             : enlarged ? <Button type="button" variant="outline" onClick={()=>{setEnlarged(null);setSize(null);}}>Undo AI upscale</Button>
             : <Button type="button" variant="outline" disabled={!photo || Math.max(photo.width,photo.height)>2048} onClick={()=>void enhance()}>AI upscale 2×</Button>}
            <p className="sample-note">On-device AI for originals up to 2048 px per side. Print checks still use the original photo.</p>
          </fieldset>
          <FormField id="cust-text" label="Custom text (optional)" hint="Max 120 characters.">
            <Input id="cust-text" maxLength={120} value={customText} onChange={(e) => setCustomText(e.target.value)} placeholder="e.g. Forever & Always · 2026" />
          </FormField>

          <FormField id="cust-font" label="Font style">
            <select id="cust-font" className="ui-select" value={fontFamily} onChange={(e) => setFontFamily(e.target.value as (typeof FONTS)[number])}>
              {FONTS.map((font) => <option key={font} value={font}>{font}</option>)}
            </select>
          </FormField>

          <fieldset className="custom-fieldset">
            <legend>Text colour</legend>
            <div className="variant-pills">
              {TEXT_COLOURS.map((ink) => (
                <button
                  key={ink.hex}
                  type="button"
                  aria-pressed={textColour === ink.hex}
                  onClick={() => setTextColour(ink.hex)}
                >
                  <span className="colour-dot" style={{ backgroundColor: ink.hex }} aria-hidden="true" />
                  {ink.label}
                </button>
              ))}
            </div>
          </fieldset>

          <Button type="button" variant="outline" disabled={!validSize || (!photo && !customText) || progress!==null} onClick={download}>Download artwork</Button>
          <Button type="submit" disabled={uploading || saving || progress!==null || !validSize}>
            {saving ? "Saving design…" : uploading ? "Validating upload…" : "Save personalised design"}
          </Button>
        </form>
      </div>

      {savedList.length > 0 && (
        <section className="photo-section" aria-labelledby="saved-designs-title">
          <h2 id="saved-designs-title">Your saved designs</h2>
          <div className="account-summary-grid">
            {savedList.map((item) => (
              <Card key={item.id} className="account-panel">
                <p className="eyebrow">Print check: {item.printCheckStatus}</p>
                <h3>{item.variant?.label ?? "Selected variant"}</h3>
                <p>{item.customText || "No custom text"}</p>
                <p className="account-muted">{item.printCheckNotes}</p>
                {item.printCheckStatus !== "FAILED" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await apiRequest("/cart/items", {
                          method: "POST",
                          csrfToken,
                          body: { variantId: item.variantId, quantity: 1, customisationId: item.id },
                        });
                        setNotice("Personalised design added to your shopping bag.");
                      } catch (err) {
                        setError(err instanceof ClientApiError ? err.message : "Could not add design to bag.");
                      }
                    }}
                  >
                    Add design to bag
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
