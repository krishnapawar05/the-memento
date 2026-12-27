import { useCallback, useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Copy, Download, Heart, Link2, Trash2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/forms";
import { AccountShell } from "@/features/account/account-pages";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import type { Asset } from "@/features/photography/api";
import { AssetImage } from "@/features/photography/components";

type AlbumSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  visibility: string;
  service: { slug: string; title: string } | null;
  imageCount: number;
  isOwner: boolean;
  canDownload: boolean;
};

type UploadSummary = {
  id: string;
  originalFilename: string;
  purpose: string;
  widthPx: number;
  heightPx: number;
  createdAt: string;
  previewUrl: string;
};

type DesignSummary = {
  id: string;
  title: string;
  productType: string;
  widthPx: number;
  heightPx: number;
  printCheckStatus: string;
  createdAt: string;
  previewUrl: string;
};

type GalleryIndex = {
  albums: AlbumSummary[];
  uploads: UploadSummary[];
  designs: DesignSummary[];
};

type GalleryImageItem = {
  id: string;
  caption: string;
  asset: Asset;
  favourited: boolean;
  downloadUrl: string | null;
};

type ShareRow = {
  id: string;
  allowDownloads: boolean;
  expiresAt: string;
  createdAt: string;
};

type AlbumDetail = {
  album: {
    id: string;
    title: string;
    description: string;
    service: { slug: string; title: string } | null;
    isOwner: boolean;
    canDownload: boolean;
  };
  images: GalleryImageItem[];
  shares: ShareRow[];
};

type SharedAlbumView = {
  albumTitle: string;
  albumDescription: string;
  expiresAt: string;
  allowDownloads: boolean;
  images: Array<{ id: string; caption: string; asset: Asset; downloadUrl?: string | null }>;
};

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function MyGalleryListPage() {
  const { user } = useAuth();
  const [data, setData] = useState<GalleryIndex | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setError("");
    apiRequest<GalleryIndex>("/me/galleries")
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load your gallery."));
  }, [user]);

  return (
    <AccountShell title="My Gallery">
      {error && <ErrorState title="Gallery unavailable" description={error} />}
      {!error && !data && <LoadingState label="Loading your private gallery…" />}
      {data && (
        <div className="account-stack">
          <section className="community-section" aria-labelledby="private-albums-heading">
            <SectionHeading
              id="private-albums-heading"
              label="Authorised collections"
              title="Private albums"
              description="Albums owned by you or shared exclusively with your account."
            />
            {data.albums.length === 0 ? (
              <EmptyState
                title="No private albums yet"
                description="Photography sessions delivered to your account will appear here once authorised by the studio."
              />
            ) : (
              <div className="community-card-grid">
                {data.albums.map((album) => (
                  <Card key={album.id} className="account-panel">
                    <p className="eyebrow">
                      {album.isOwner ? "Owner" : "Shared access"} · {album.canDownload ? "Downloads enabled" : "View only"}
                    </p>
                    <h3>{album.title}</h3>
                    <p>{album.description || "Private studio collection."}</p>
                    <p className="sample-note">
                      {album.imageCount} {album.imageCount === 1 ? "photograph" : "photographs"}
                      {album.service ? ` · ${album.service.title}` : ""}
                    </p>
                    <Button asChild variant="outline">
                      <Link to={`/account/gallery/${album.id}`}>Open album</Link>
                    </Button>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="community-section" aria-labelledby="saved-designs-heading">
            <SectionHeading
              id="saved-designs-heading"
              label="AI Product Studio"
              title="Saved designs"
              action={<Link className="text-link" to="/studio">Open studio</Link>}
            />
            {data.designs.length === 0 ? (
              <EmptyState
                title="No saved designs yet"
                description="Designs you save inside the AI Product Studio will remain privately linked here."
              />
            ) : (
              <div className="private-media-grid">
                {data.designs.map((design) => (
                  <figure key={design.id} className="private-media-card">
                    <div className="media-tile private-media-frame">
                      <img src={design.previewUrl} alt={design.title} loading="lazy" decoding="async" />
                    </div>
                    <figcaption>
                      <strong>{design.title}</strong>
                      <span>{design.widthPx}×{design.heightPx} px · {design.printCheckStatus.replace(/_/g, " ")}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>

          <section className="community-section" aria-labelledby="private-uploads-heading">
            <SectionHeading
              id="private-uploads-heading"
              label="Customer files"
              title="Your uploads"
              description="Served privately to your signed-in session only."
            />
            {data.uploads.length === 0 ? (
              <EmptyState
                title="No uploaded photographs"
                description="Photos uploaded for customisation, studio drafts, or review attachments will appear here."
              />
            ) : (
              <div className="private-media-grid">
                {data.uploads.map((upload) => (
                  <figure key={upload.id} className="private-media-card">
                    <div className="media-tile private-media-frame">
                      <img src={upload.previewUrl} alt={upload.originalFilename} loading="lazy" decoding="async" />
                    </div>
                    <figcaption>
                      <strong>{upload.originalFilename}</strong>
                      <span>{upload.widthPx}×{upload.heightPx} px · {upload.purpose.replace(/_/g, " ")}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AccountShell>
  );
}

export function MyGalleryAlbumPage() {
  const { albumId = "" } = useParams();
  const { user, csrfToken } = useAuth();
  const [detail, setDetail] = useState<AlbumDetail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  const [expiresInHours, setExpiresInHours] = useState(72);
  const [allowDownloads, setAllowDownloads] = useState(false);
  const [newShareUrl, setNewShareUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!user || !albumId) return;
    setError("");
    apiRequest<AlbumDetail>(`/me/galleries/${encodeURIComponent(albumId)}`)
      .then(setDetail)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load album."));
  }, [user, albumId]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleFavourite(image: GalleryImageItem) {
    setNotice("");
    try {
      if (image.favourited) {
        await apiRequest(`/me/gallery-favourites/${image.id}`, { method: "DELETE", csrfToken });
      } else {
        await apiRequest(`/me/gallery-favourites/${image.id}`, { method: "PUT", csrfToken });
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              images: prev.images.map((item) =>
                item.id === image.id ? { ...item, favourited: !image.favourited } : item,
              ),
            }
          : prev,
      );
    } catch (err) {
      setNotice(err instanceof ClientApiError ? err.message : "Could not update favourite.");
    }
  }

  async function createShare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setBusy(true);
    setNotice("");
    setNewShareUrl("");
    try {
      const created = await apiRequest<ShareRow & { token: string; sharePath: string }>(
        `/me/galleries/${detail.album.id}/shares`,
        {
          method: "POST",
          csrfToken,
          body: { expiresInHours, allowDownloads: allowDownloads && detail.album.canDownload },
        },
      );
      const fullUrl = new URL(created.sharePath, window.location.origin).toString();
      setNewShareUrl(fullUrl);
      setDetail((prev) =>
        prev
          ? { ...prev, shares: [{ id: created.id, allowDownloads: created.allowDownloads, expiresAt: created.expiresAt, createdAt: created.createdAt }, ...prev.shares] }
          : prev,
      );
      setNotice("Expiring share link created. Copy it now — the token is only shown once.");
    } catch (err) {
      setNotice(err instanceof ClientApiError ? err.message : "Could not create share link.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeShare(shareId: string) {
    if (!detail) return;
    setNotice("");
    try {
      await apiRequest(`/me/galleries/${detail.album.id}/shares/${shareId}`, { method: "DELETE", csrfToken });
      setDetail((prev) => (prev ? { ...prev, shares: prev.shares.filter((s) => s.id !== shareId) } : prev));
      setNotice("Share link revoked.");
    } catch (err) {
      setNotice(err instanceof ClientApiError ? err.message : "Could not revoke share link.");
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Share link copied to clipboard.");
    } catch {
      setNotice("Select the share link manually to copy it.");
    }
  }

  function handleKeyNav(event: KeyboardEvent) {
    if (activeIndex === null || !detail) return;
    if (event.key === "ArrowLeft" && activeIndex > 0) setActiveIndex(activeIndex - 1);
    if (event.key === "ArrowRight" && activeIndex < detail.images.length - 1) setActiveIndex(activeIndex + 1);
  }

  const activeImage = activeIndex !== null && detail ? detail.images[activeIndex] ?? null : null;

  return (
    <AccountShell title={detail?.album.title ?? "Private album"}>
      <Link className="text-link" to="/account/gallery"><ArrowLeft size={16} aria-hidden="true" /> Back to My Gallery</Link>
      {error && (
        <ErrorState
          title="Album unavailable"
          description={error}
          action={<Button asChild variant="outline"><Link to="/account/gallery">Return to My Gallery</Link></Button>}
        />
      )}
      {!error && !detail && <LoadingState label="Loading album…" />}
      {detail && (
        <div className="account-stack">
          <Card className="account-panel">
            <p className="eyebrow">
              {detail.album.isOwner ? "Your private album" : "Shared with your account"} ·{" "}
              {detail.album.canDownload ? "Downloads allowed" : "View only"}
            </p>
            <h2>{detail.album.title}</h2>
            <p>{detail.album.description || "Authorised private collection."}</p>
          </Card>

          {notice && <Notification>{notice}</Notification>}

          {detail.images.length > 0 && (
            <div className="photo-actions">
              <Button
                type="button"
                variant={onlyFavourites ? "solid" : "outline"}
                aria-pressed={onlyFavourites}
                onClick={() => setOnlyFavourites((v) => !v)}
              >
                <Heart size={15} fill={onlyFavourites ? "currentColor" : "none"} aria-hidden="true" />
                {onlyFavourites ? "Showing favourites" : `Favourites (${detail.images.filter((i) => i.favourited).length})`}
              </Button>
            </div>
          )}

          {detail.images.length === 0 ? (
            <EmptyState title="No images in this album" description="Images will appear once added by the studio." />
          ) : (onlyFavourites ? detail.images.filter((i) => i.favourited) : detail.images).length === 0 ? (
            <EmptyState title="No favourites yet" description="Tap Favourite on any photograph to collect it here." />
          ) : (
            <div className="private-media-grid">
              {(onlyFavourites ? detail.images.filter((i) => i.favourited) : detail.images).map((image) => {
                const index = detail.images.findIndex((x) => x.id === image.id);
                return (
                <figure key={image.id} className="private-media-card">
                  <button
                    type="button"
                    className="private-media-trigger"
                    onClick={() => setActiveIndex(index)}
                    aria-label={`Open ${image.caption || "photograph"} full screen`}
                  >
                    <span className="media-tile private-media-frame">
                      <AssetImage asset={image.asset} sizes="(max-width: 767px) 92vw, 31vw" />
                    </span>
                  </button>
                  <figcaption>
                    <strong>{image.caption || image.asset.alt}</strong>
                    <div className="private-media-actions">
                      <Button
                        type="button"
                        variant="outline"
                        aria-pressed={image.favourited}
                        onClick={() => toggleFavourite(image)}
                      >
                        <Heart size={15} fill={image.favourited ? "currentColor" : "none"} aria-hidden="true" />
                        {image.favourited ? "Favourited" : "Favourite"}
                      </Button>
                      {image.downloadUrl && (
                        <Button asChild variant="outline">
                          <a href={image.downloadUrl}>
                            <Download size={15} aria-hidden="true" /> Download
                          </a>
                        </Button>
                      )}
                    </div>
                  </figcaption>
                </figure>
                );
              })}
            </div>
          )}

          {detail.album.isOwner && (
            <Card className="account-panel">
              <p className="eyebrow">Private sharing</p>
              <h3>Expiring share links</h3>
              <p>Create a revocable, read-only link for family or friends. Only a digest is stored server-side.</p>
              <form className="community-share-form" onSubmit={createShare}>
                <FormField id="share-hours" label="Expires in (hours)">
                  <Input
                    id="share-hours"
                    type="number"
                    min={1}
                    max={720}
                    value={expiresInHours}
                    onChange={(event) => setExpiresInHours(Number(event.target.value) || 72)}
                  />
                </FormField>
                {detail.album.canDownload && (
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={allowDownloads}
                      onChange={(event) => setAllowDownloads(event.target.checked)}
                    />
                    Allow downloads through this link
                  </label>
                )}
                <Button type="submit" disabled={busy}>
                  <Link2 size={16} aria-hidden="true" /> {busy ? "Creating…" : "Create share link"}
                </Button>
              </form>

              {newShareUrl && (
                <div className="share-token-box">
                  <label htmlFor="generated-share-link">New share link (shown once)</label>
                  <div className="share-token-row">
                    <Input id="generated-share-link" value={newShareUrl} readOnly onFocus={(event) => event.currentTarget.select()} />
                    <Button type="button" variant="outline" onClick={() => copyUrl(newShareUrl)}>
                      <Copy size={16} aria-hidden="true" /> Copy
                    </Button>
                  </div>
                </div>
              )}

              {detail.shares.length > 0 ? (
                <div className="table-scroll">
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Created</th>
                        <th>Expires</th>
                        <th>Downloads</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.shares.map((share) => (
                        <tr key={share.id}>
                          <td>{formatDateTime(share.createdAt)}</td>
                          <td>{formatDateTime(share.expiresAt)}</td>
                          <td>{share.allowDownloads ? "Allowed" : "View only"}</td>
                          <td>
                            <Button type="button" variant="outline" onClick={() => revokeShare(share.id)}>
                              <Trash2 size={14} aria-hidden="true" /> Revoke
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="sample-note">No active share links for this album.</p>
              )}
            </Card>
          )}
        </div>
      )}

      <Dialog open={Boolean(activeImage)} onOpenChange={(open) => { if (!open) setActiveIndex(null); }}>
        <DialogPanel
          title={activeImage?.caption || detail?.album.title || "Photograph"}
          description={detail && activeIndex !== null ? `Photograph ${activeIndex + 1} of ${detail.images.length}` : undefined}
          className="photo-lightbox"
          onKeyDown={handleKeyNav}
        >
          {activeImage && (
            <>
              <div className="photo-lightbox-image">
                <AssetImage asset={activeImage.asset} eager sizes="92vw" />
              </div>
              <div className="photo-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : idx))}
                >
                  <ArrowLeft size={16} aria-hidden="true" /> Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!detail || activeIndex === detail.images.length - 1}
                  onClick={() => setActiveIndex((idx) => (idx !== null && detail && idx < detail.images.length - 1 ? idx + 1 : idx))}
                >
                  Next <ArrowRight size={16} aria-hidden="true" />
                </Button>
                {activeImage.downloadUrl && (
                  <Button asChild>
                    <a href={activeImage.downloadUrl}>
                      <Download size={16} aria-hidden="true" /> Download
                    </a>
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogPanel>
      </Dialog>
    </AccountShell>
  );
}

export function SharedGalleryPage() {
  const { token = "" } = useParams();
  const [data, setData] = useState<SharedAlbumView | null>(null);
  const [error, setError] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    document.title = "Shared Gallery | THE MEMENTO";
    setData(null);
    setError("");
    apiRequest<SharedAlbumView>(`/gallery-shares/${encodeURIComponent(token)}`)
      .then((res) => {
        setData(res);
        document.title = `${res.albumTitle} | THE MEMENTO`;
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "This share link is unavailable."));
  }, [token]);

  const activeImage = activeIndex !== null && data ? data.images[activeIndex] ?? null : null;

  return (
    <div className="shell community-page">
      <Breadcrumbs current={data?.albumTitle ?? "Shared gallery"} />
      {error && (
        <ErrorState
          title="Share link unavailable"
          description={error}
          action={<Button asChild variant="outline"><Link to="/">Return home</Link></Button>}
        />
      )}
      {!error && !data && <LoadingState label="Opening shared gallery…" />}
      {data && (
        <>
          <header className="photo-intro">
            <p className="eyebrow">Private share link · Expires {formatDateTime(data.expiresAt)}</p>
            <h1>{data.albumTitle}</h1>
            {data.albumDescription && <p className="photo-description">{data.albumDescription}</p>}
            <p className="sample-note">
              {data.allowDownloads ? "Downloads authorised by the gallery owner." : "View-only private preview."}
            </p>
          </header>

          {data.images.length === 0 ? (
            <EmptyState title="No photographs in this share" description="This collection currently has no images." />
          ) : (
            <div className="private-media-grid">
              {data.images.map((image, index) => (
                <figure key={image.id} className="private-media-card">
                  <button
                    type="button"
                    className="private-media-trigger"
                    onClick={() => setActiveIndex(index)}
                    aria-label={`View ${image.caption || "photograph"} full screen`}
                  >
                    <span className="media-tile private-media-frame">
                      <AssetImage asset={image.asset} sizes="(max-width: 767px) 92vw, 31vw" />
                    </span>
                  </button>
                  <figcaption>
                    <strong>{image.caption || image.asset.alt}</strong>
                    {image.downloadUrl && (
                      <div className="private-media-actions">
                        <Button asChild variant="outline">
                          <a href={image.downloadUrl}>
                            <Download size={15} aria-hidden="true" /> Download
                          </a>
                        </Button>
                      </div>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}

          <Dialog open={Boolean(activeImage)} onOpenChange={(open) => { if (!open) setActiveIndex(null); }}>
            <DialogPanel
              title={activeImage?.caption || data.albumTitle}
              description={activeIndex !== null ? `Photograph ${activeIndex + 1} of ${data.images.length}` : undefined}
              className="photo-lightbox"
            >
              {activeImage && (
                <>
                  <div className="photo-lightbox-image">
                    <AssetImage asset={activeImage.asset} eager sizes="92vw" />
                  </div>
                  <div className="photo-actions">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={activeIndex === 0}
                      onClick={() => setActiveIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : idx))}
                    >
                      <ArrowLeft size={16} aria-hidden="true" /> Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={activeIndex === data.images.length - 1}
                      onClick={() => setActiveIndex((idx) => (idx !== null && idx < data.images.length - 1 ? idx + 1 : idx))}
                    >
                      Next <ArrowRight size={16} aria-hidden="true" />
                    </Button>
                  </div>
                </>
              )}
            </DialogPanel>
          </Dialog>
        </>
      )}
    </div>
  );
}
