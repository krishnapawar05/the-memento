import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Upload } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney, type UploadResponse } from "@/features/shop/api";
import { usePublic, type Service, type ServiceDetail } from "./api";
import { formatPrice } from "./components";

type AvailabilityResponse = {
  date: string;
  resourceName: string;
  advancePercent: number;
  holdMinutes: number;
  razorpayConfigured: boolean;
  slots: Array<{ startTime: string; endTime: string; label: string; available: boolean; reason: string | null }>;
};

type CreatedBooking = {
  id: string;
  bookingNumber: string;
  bookingStatus: string;
  paymentStatus: string;
  paymentMode: string;
  slotDate: string;
  startTime: string;
  endTime: string;
  totalMinor: number;
  advanceDueMinor: number;
  currency: string;
  razorpayConfigured: boolean;
};

function tomorrowIso(): string {
  const d = new Date(Date.now() + 86400_000);
  return d.toISOString().slice(0, 10);
}

export function BookingFlowPage() {
  const { serviceSlug = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, csrfToken } = useAuth();

  const servicesRes = usePublic<{ items: Service[] }>("/services");
  const detailRes = usePublic<ServiceDetail>("/services/" + encodeURIComponent(serviceSlug));
  const service = detailRes.data;

  const [step, setStep] = useState(1);
  const [packageSlug, setPackageSlug] = useState(params.get("package") ?? "");
  const [addOnSlugs, setAddOnSlugs] = useState<string[]>([]);
  const [slotDate, setSlotDate] = useState(tomorrowIso());
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [startTime, setStartTime] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [requirements, setRequirements] = useState("");
  const [customerName, setCustomerName] = useState(user?.displayName ?? "");
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? "");
  const [paymentMode, setPaymentMode] = useState<"ADVANCE" | "FULL">("ADVANCE");
  const [uploads, setUploads] = useState<UploadResponse[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<CreatedBooking | null>(null);
  const [idempotencyKey] = useState(() => `bkg_${crypto.randomUUID()}`);

  useEffect(() => {
    document.title = (service ? `Book ${service.title}` : "Book photography") + " | THE MEMENTO";
  }, [service]);

  useEffect(() => {
    if (service && (!packageSlug || !service.packages.some((p) => p.slug === packageSlug))) {
      setPackageSlug(service.packages[0]?.slug ?? "");
    }
  }, [service, packageSlug]);

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.displayName);
      if (!customerEmail) setCustomerEmail(user.email);
      if (!customerPhone && user.phone) setCustomerPhone(user.phone);
    }
  }, [user, customerName, customerEmail, customerPhone]);

  useEffect(() => {
    if (!service || !slotDate) return;
    setError("");
    apiRequest<AvailabilityResponse>(
      `/bookings/availability?serviceSlug=${encodeURIComponent(service.slug)}&date=${encodeURIComponent(slotDate)}`,
    )
      .then((res) => {
        setAvailability(res);
        setStartTime((curr) => (res.slots.some((s) => s.startTime === curr && s.available) ? curr : ""));
      })
      .catch((err) => {
        setAvailability(null);
        setError(err instanceof ClientApiError ? err.message : "Could not check slot availability.");
      });
  }, [service, slotDate]);

  const selectedPkg = useMemo(
    () => service?.packages.find((p) => p.slug === packageSlug) ?? null,
    [service, packageSlug],
  );
  const selectedAddOns = useMemo(
    () => service?.addOns.filter((a) => addOnSlugs.includes(a.slug)) ?? [],
    [service, addOnSlugs],
  );
  const totalMinor = (selectedPkg?.amountMinor ?? 0) + selectedAddOns.reduce((sum, a) => sum + (a.amountMinor ?? 0), 0);
  const pct = availability?.advancePercent ?? 30;
  const dueMinor = paymentMode === "FULL" ? totalMinor : Math.round((totalMinor * pct) / 100);

  async function onReferenceUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    setError("");
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<UploadResponse>("/uploads", {
          method: "POST",
          csrfToken,
          body: { filename: file.name, dataBase64: String(reader.result ?? ""), purpose: "booking_reference" },
        });
        setUploads((prev) => [...prev.slice(0, 4), res]);
      } catch (err) {
        setError(err instanceof ClientApiError ? err.message : "Reference upload failed.");
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function submitBooking(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      setError("Please sign in to submit your booking.");
      return;
    }
    if (!service || !selectedPkg || !startTime) {
      setError("Select a package, date and available time slot.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/bookings", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
        body: JSON.stringify({
          serviceSlug: service.slug,
          packageSlug: selectedPkg.slug,
          addOnSlugs,
          slotDate,
          startTime,
          eventLocation,
          requirements,
          customerName,
          customerEmail,
          customerPhone,
          paymentMode,
          referenceUploadIds: uploads.map((u) => u.id),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new ClientApiError(response.status, payload?.error?.code ?? "BOOKING_FAILED", payload?.error?.message ?? "Booking could not be created.");
      }
      setConfirmed(payload as CreatedBooking);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not submit booking.");
    } finally {
      setSubmitting(false);
    }
  }

  if (detailRes.error) {
    return (
      <div className="shell photography-page">
        <Breadcrumbs current="Booking" />
        <ErrorState title="Service unavailable" description={detailRes.error.message} />
      </div>
    );
  }
  if (!service) return <div className="shell photography-page"><LoadingState label="Loading booking options…" /></div>;

  if (confirmed) {
    return (
      <div className="shell photography-page">
        <Breadcrumbs current="Booking confirmed" />
        <Card className="payment-status-card">
          <CheckCircle2 size={36} aria-hidden="true" />
          <p className="eyebrow">Reference · {confirmed.bookingNumber}</p>
          <h1>Booking request recorded.</h1>
          <p className="account-muted">
            {service.title} · {confirmed.slotDate} ({confirmed.startTime}–{confirmed.endTime})
          </p>
          <p>
            Status: <strong>{confirmed.bookingStatus.replace(/_/g, " ")}</strong> · Payment:{" "}
            <strong>{confirmed.paymentStatus}</strong>
          </p>
          {confirmed.totalMinor > 0 && (
            <p className="product-price">
              Due now ({confirmed.paymentMode === "FULL" ? "Full" : `${pct}% advance`}):{" "}
              {formatMoney(confirmed.advanceDueMinor, confirmed.currency)} of {formatMoney(confirmed.totalMinor, confirmed.currency)}
            </p>
          )}
          {!confirmed.razorpayConfigured && (
            <Notification>
              Online Razorpay payment awaits credentials. Your slot is held pending studio confirmation.
            </Notification>
          )}
          <div className="photo-actions">
            <Button asChild><Link to={`/account/bookings/${confirmed.id}`}>View booking details</Link></Button>
            <Button asChild variant="outline"><Link to="/account/bookings">My bookings</Link></Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="shell photography-page">
      <Breadcrumbs current={`Book ${service.title}`} />
      <header className="customise-header">
        <div>
          <p className="eyebrow">Photography booking</p>
          <h1>Book {service.title}.</h1>
          <p className="sample-note">
            Step {step} of 4 · Availability is locked transactionally to prevent double booking.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to={`/photography/${service.slug}`}><ArrowLeft size={16} aria-hidden="true" /> Back to service</Link>
        </Button>
      </header>

      {!user && (
        <Notification>
          Sign in to reserve a slot, upload reference photographs and track your booking.{" "}
          <Link className="text-link inline-policy-link" to="/login">Sign in</Link>
        </Notification>
      )}
      {error && <Notification tone="error">{error}</Notification>}

      <div className="commerce-layout">
        <form id="booking-form" className="account-stack" onSubmit={submitBooking}>
          {step === 1 && (
            <Card className="account-panel">
              <h2>1. Service & package</h2>
              {servicesRes.data && (
                <FormField id="bkg-service" label="Photography service">
                  <select
                    id="bkg-service"
                    className="ui-select"
                    value={service.slug}
                    onChange={(e) => navigate(`/photography/${encodeURIComponent(e.target.value)}/book`)}
                  >
                    {servicesRes.data.items.map((item) => (
                      <option key={item.slug} value={item.slug}>{item.title}</option>
                    ))}
                  </select>
                </FormField>
              )}
              <div className="choice-list">
                {service.packages.map((pkg) => (
                  <label key={pkg.slug} className="choice-card">
                    <input
                      type="radio"
                      name="package"
                      checked={packageSlug === pkg.slug}
                      onChange={() => setPackageSlug(pkg.slug)}
                    />
                    <div>
                      <strong>{pkg.title} — {pkg.fixture && pkg.amountMinor !== null ? "Example " : ""}{formatPrice(pkg)}</strong>
                      <p>{pkg.description}</p>
                      {pkg.durationMinutes && <p>Coverage: {pkg.durationMinutes} minutes</p>}
                    </div>
                  </label>
                ))}
              </div>
              {service.addOns.length > 0 && (
                <fieldset className="custom-fieldset">
                  <legend>Optional add-on services</legend>
                  {service.addOns.map((addOn) => (
                    <label key={addOn.slug} className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={addOnSlugs.includes(addOn.slug)}
                        onChange={(e) =>
                          setAddOnSlugs((prev) =>
                            e.target.checked ? [...prev, addOn.slug] : prev.filter((s) => s !== addOn.slug),
                          )
                        }
                      />
                      <span>{addOn.title} ({formatPrice(addOn)})</span>
                    </label>
                  ))}
                </fieldset>
              )}
              <Button type="button" onClick={() => setStep(2)}>Continue to date & time <ArrowRight size={16} aria-hidden="true" /></Button>
            </Card>
          )}

          {step === 2 && (
            <Card className="account-panel">
              <h2>2. Preferred date & time slot</h2>
              <FormField id="bkg-date" label="Preferred date">
                <Input id="bkg-date" type="date" min={tomorrowIso()} value={slotDate} onChange={(e) => setSlotDate(e.target.value)} required />
              </FormField>
              {availability && (
                <div className="choice-list" role="radiogroup" aria-label="Available time slots">
                  {availability.slots.map((slot) => (
                    <label key={slot.startTime} className={`choice-card${!slot.available ? " choice-disabled" : ""}`}>
                      <input
                        type="radio"
                        name="slot"
                        disabled={!slot.available}
                        checked={startTime === slot.startTime}
                        onChange={() => setStartTime(slot.startTime)}
                      />
                      <div>
                        <strong>{slot.label}</strong>
                        <p>{slot.available ? "Available" : (slot.reason ?? "Unavailable")}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
              <div className="photo-actions">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button>
                <Button type="button" disabled={!startTime} onClick={() => setStep(3)}>Continue to event details <ArrowRight size={16} aria-hidden="true" /></Button>
              </div>
            </Card>
          )}

          {step === 3 && (
            <Card className="account-panel">
              <h2>3. Event details & references</h2>
              <FormField id="bkg-name" label="Your name"><Input id="bkg-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required /></FormField>
              <FormField id="bkg-email" label="Email"><Input id="bkg-email" type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} required /></FormField>
              <FormField id="bkg-phone" label="Phone"><Input id="bkg-phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} required /></FormField>
              <FormField id="bkg-location" label="Event location"><Input id="bkg-location" value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="Venue, neighbourhood or studio" required /></FormField>
              <FormField id="bkg-req" label="Requirements & notes (optional)">
                <textarea id="bkg-req" className="ui-select" rows={3} value={requirements} onChange={(e) => setRequirements(e.target.value)} />
              </FormField>
              <FormField id="bkg-refs" label="Reference photographs (optional, max 5)" hint="Stored privately. Sign in required to upload.">
                <input id="bkg-refs" type="file" accept="image/jpeg,image/png,image/webp" disabled={!user || uploading} onChange={onReferenceUpload} className="ui-file" />
              </FormField>
              {uploads.length > 0 && (
                <p className="sample-note"><Upload size={14} aria-hidden="true" /> {uploads.length} reference image(s) attached privately.</p>
              )}
              <div className="photo-actions">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>Back</Button>
                <Button type="button" disabled={!eventLocation || !customerName || !customerEmail || !customerPhone} onClick={() => setStep(4)}>Review & confirm <ArrowRight size={16} aria-hidden="true" /></Button>
              </div>
            </Card>
          )}

          {step === 4 && (
            <Card className="account-panel">
              <h2>4. Payment preference & confirm</h2>
              {totalMinor > 0 && (
                <div className="choice-list">
                  <label className="choice-card">
                    <input type="radio" name="paymode" checked={paymentMode === "ADVANCE"} onChange={() => setPaymentMode("ADVANCE")} />
                    <div>
                      <strong>Pay {pct}% advance ({formatMoney(Math.round((totalMinor * pct) / 100))})</strong>
                      <p>Reserve your date now; remaining balance settled before delivery.</p>
                    </div>
                  </label>
                  <label className="choice-card">
                    <input type="radio" name="paymode" checked={paymentMode === "FULL"} onChange={() => setPaymentMode("FULL")} />
                    <div>
                      <strong>Pay full amount ({formatMoney(totalMinor)})</strong>
                      <p>Complete booking payment upfront.</p>
                    </div>
                  </label>
                </div>
              )}
              {availability && !availability.razorpayConfigured && (
                <Notification>
                  Razorpay credentials are pending. Submitting will hold your slot pending studio confirmation without charging you online.
                </Notification>
              )}
              <div className="photo-actions">
                <Button type="button" variant="outline" onClick={() => setStep(3)}>Back</Button>
                <Button type="submit" disabled={!user || submitting}>
                  {submitting ? "Submitting…" : "Confirm booking request"} <ArrowRight size={16} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          )}
        </form>

        <aside className="commerce-summary" aria-label="Booking summary">
          <h2>Booking summary</h2>
          <dl className="summary-lines">
            <div><dt>Service</dt><dd>{service.title}</dd></div>
            <div><dt>Package</dt><dd>{selectedPkg?.title ?? "—"}</dd></div>
            <div><dt>Date</dt><dd>{slotDate}</dd></div>
            <div><dt>Time slot</dt><dd>{startTime || "Not selected"}</dd></div>
            {selectedAddOns.length > 0 && <div><dt>Add-ons</dt><dd>{selectedAddOns.length}</dd></div>}
            <div className="summary-total">
              <dt>Estimated total</dt>
              <dd>{totalMinor > 0 ? formatMoney(totalMinor, selectedPkg?.currency ?? "INR") : "On request"}</dd>
            </div>
            {totalMinor > 0 && (
              <div><dt>Due ({paymentMode === "FULL" ? "Full" : `${pct}% adv.`})</dt><dd>{formatMoney(dueMinor, selectedPkg?.currency ?? "INR")}</dd></div>
            )}
          </dl>
        </aside>
      </div>
    </div>
  );
}
