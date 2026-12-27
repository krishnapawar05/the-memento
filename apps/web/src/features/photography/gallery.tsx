import { ArrowLeft, ArrowRight, ArrowUpRight, Grid2X2, PanelsTopLeft, Share2, ZoomIn, ZoomOut } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EmptyState, Notification } from "@/components/shared/feedback";
import { SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel } from "@/components/ui/dialog";
import { Input } from "@/components/ui/forms";
import { usePublic, type Gallery, type Photo } from "./api";
import { AssetImage, Categories, FetchFeedback, PhotoIntro, PhotographyPage } from "./components";
import { pageNumber, Pagination } from "./portfolio";

function SharePhoto({ photo }: { photo: Photo }) {
  const [message, setMessage] = useState("");
  const url = new URL("/gallery/" + photo.album.slug, window.location.origin);
  url.searchParams.set("photo", photo.id);
  const address = url.toString();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(address);
      setMessage("Link copied.");
    } catch {
      setMessage("Select the link to copy it manually.");
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: photo.caption, text: photo.album.title, url: address });
    } catch {
      // User dismissed native share sheet.
    }
  }

  return <details className="photo-share">
    <summary>Share photograph</summary>
    <div className="photo-share-tools">
      <label htmlFor="photo-share-url">Photograph link</label>
      <Input id="photo-share-url" value={address} readOnly onFocus={(event) => event.currentTarget.select()} />
      <div className="photo-actions">
        <Button type="button" variant="outline" onClick={copyLink}>Copy link</Button>
        {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
          <Button type="button" variant="outline" onClick={nativeShare}><Share2 size={16} aria-hidden="true" /> Share</Button>
        )}
        <a className="text-link" href={"https://wa.me/?text=" + encodeURIComponent(address)} target="_blank" rel="noopener noreferrer">Share to WhatsApp <ArrowUpRight size={16} /></a>
      </div>
      {message && <Notification>{message}</Notification>}
    </div>
  </details>;
}

export function GalleryPage() {
  const { albumSlug } = useParams();
  const [params, setParams] = useSearchParams();
  const category = albumSlug ? "" : params.get("category") ?? "";
  const page = pageNumber(params.get("page"));
  const layout = params.get("layout") === "masonry" ? "masonry" : "grid";
  const currentId = params.get("photo");
  const query = new URLSearchParams({ page: String(page), limit: "9" });
  if (category) query.set("category", category);
  if (albumSlug) query.set("album", albumSlug);
  const result = usePublic<Gallery>("/galleries?" + query);
  const categories = result.lastData?.categories ?? [];
  const photos = result.data?.items ?? [];
  const currentIndex = photos.findIndex((item) => item.id === currentId);
  const shared = usePublic<Photo>(currentId && currentIndex < 0 && result.data ? "/gallery-images/" + encodeURIComponent(currentId) : "");
  const photo = photos[currentIndex] ?? (shared.data && (!albumSlug || shared.data.album.slug === albumSlug) ? shared.data : undefined);
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLDivElement | null>(null);

  function handleTouchStart(event: TouchEvent) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: TouchEvent) {
    if (touchStartX.current === null || zoomed) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      step(delta < 0 ? 1 : -1);
    }
  }

  function replaceState(key: string, value: string, replace = false) {
    setParams((current) => {
      if (value) current.set(key, value); else current.delete(key);
      if (key === "category") {
        current.delete("page");
        current.delete("photo");
      }
      if (key === "page") current.delete("photo");
      return current;
    }, { replace });
  }

  function step(direction: number) {
    const next = currentIndex >= 0 ? photos[currentIndex + direction] : undefined;
    if (next) replaceState("photo", next.id, true);
  }

  function keyNavigation(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    }
  }

  const title = result.data?.album?.title ?? "Public gallery";
  return (
    <PhotographyPage title={title}>
      <div ref={heading} tabIndex={-1}>
        <PhotoIntro label={albumSlug ? "Public album" : "The photography gallery"}
          title={albumSlug && result.data?.album ? result.data.album.title : "A closer look."}
          description={result.data?.album?.description ?? "Explore published photographs by occasion or style."}
          fixture={result.data?.album?.fixture || result.data?.items.some((item) => item.fixture)} />
      </div>
      {albumSlug && <Link className="text-link" to="/gallery"><ArrowLeft size={16} />All public photographs</Link>}
      <Link className="text-link mb-4" to="/account/gallery">Open my private gallery</Link>
      <div className="gallery-controls">
        {!albumSlug && categories.length > 0 && <Categories categories={categories} selected={category}
          onSelect={(value) => replaceState("category", value)} label="Gallery category" />}
        <div className="gallery-switch" role="group" aria-label="Gallery layout">
          <button type="button" aria-pressed={layout === "grid"} onClick={() => replaceState("layout", "grid", true)}><Grid2X2 size={17} />Grid</button>
          <button type="button" aria-pressed={layout === "masonry"} onClick={() => replaceState("layout", "masonry", true)}><PanelsTopLeft size={17} />Masonry</button>
        </div>
      </div>

      {!result.data ? <FetchFeedback error={result.error} retry={result.retry} /> : <>
        {currentId && !photo && (shared.error || (shared.data && albumSlug !== shared.data.album.slug)) &&
          <Notification tone="error">This photograph is unavailable in this gallery.</Notification>}
        {photos.length > 0 ? <div className={"photo-grid photo-grid-" + layout}>
          {photos.map((item) => <button type="button" key={item.id} className="photo-tile" onClick={(event) => {
            trigger.current = event.currentTarget;
            replaceState("photo", item.id);
          }}>
            <span className="media-tile"><AssetImage asset={item.asset} /></span>
            <span className="photo-caption">{item.caption}<ArrowUpRight size={16} aria-hidden="true" /></span>
          </button>)}
        </div> : <EmptyState title="No photographs found" description="Published images will appear here when available." />}
        <Pagination page={page} nextPage={result.data.nextPage} onChange={(value) => replaceState("page", String(value))} />

        {!!result.data.videos.length && <section className="photo-section" aria-labelledby="gallery-videos">
          <SectionHeading id="gallery-videos" title="Films" />
          <div className="photo-panel-grid">{result.data.videos.map((video) => <article className="photo-panel" key={video.id}>
            <h3>{video.title}</h3>
            <video src={video.source} controls preload="none" playsInline aria-label={video.title}>
              <track kind="captions" src={video.captions} srcLang="en" label="English" default />
            </video>
          </article>)}</div>
        </section>}
      </>}

      <Dialog open={Boolean(photo)} onOpenChange={(open) => { if (!open) { setZoomed(false); replaceState("photo", "", true); } }}>
        {photo && <DialogPanel title={photo.caption} description={photo.album.title} className="photo-lightbox"
          onKeyDown={keyNavigation}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (trigger.current?.isConnected) trigger.current.focus(); else heading.current?.focus();
          }}>
          <div className="photo-lightbox-image" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} style={{ overflow: zoomed ? "auto" : "hidden" }}>
            <div style={zoomed ? { transform: "scale(1.65)", transformOrigin: "center top", transition: "transform 180ms ease" } : { transition: "transform 180ms ease" }}>
              <AssetImage asset={photo.asset} eager sizes="95vw" />
            </div>
          </div>
          <div className="lightbox-controls">
            <Button variant="outline" type="button" onClick={() => { setZoomed(false); step(-1); }} disabled={currentIndex <= 0}><ArrowLeft size={16} />Previous photograph</Button>
            <p aria-live="polite">{currentIndex >= 0 ? (currentIndex + 1) + " of " + photos.length : "Shared photograph"}</p>
            <Button variant="outline" type="button" onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed}>
              {zoomed ? <ZoomOut size={16} aria-hidden="true" /> : <ZoomIn size={16} aria-hidden="true" />}
              {zoomed ? "Reset zoom" : "Zoom"}
            </Button>
            <Button variant="outline" type="button" onClick={() => { setZoomed(false); step(1); }} disabled={currentIndex < 0 || currentIndex >= photos.length - 1}>Next photograph<ArrowRight size={16} /></Button>
          </div>
          <SharePhoto key={photo.id} photo={photo} />
        </DialogPanel>}
      </Dialog>
    </PhotographyPage>
  );
}
