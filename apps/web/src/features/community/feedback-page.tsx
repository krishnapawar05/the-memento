import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Star } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

type FeedbackItem = {
  id: string;
  kind: "FEEDBACK" | "SUGGESTION" | "COMPLAINT" | "TESTIMONIAL";
  rating: number | null;
  subject: string;
  message: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "HIDDEN";
  staffResponse: string | null;
  createdAt: string;
};

export function FeedbackPage() {
  const { user, csrfToken, loading } = useAuth();
  const [kind, setKind] = useState<FeedbackItem["kind"]>("FEEDBACK");
  const [rating, setRating] = useState<number>(5);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [attachmentUploadId, setAttachmentUploadId] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    document.title = "Feedback & Reviews | THE MEMENTO";
  }, []);

  const loadHistory = useCallback(() => {
    if (!user) return;
    apiRequest<{ items: FeedbackItem[] }>("/me/feedback")
      .then((res) => setHistory(res.items))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    setError("");
    setNotice("");
    event.target.value = "";
    setAttachmentName("");
    setAttachmentUploadId(null);
    if (file.size > 8 * 1024 * 1024) {
      setError("Select an image up to 8 MB.");
      return;
    }
    setUploading(true);
    try {
      const created = await apiRequest<{ id: string; originalFilename: string }>("/uploads", {
        method: "POST", csrfToken,
        body: { filename: file.name, purpose: "review_attachment", dataBase64: await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Could not read this file."));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        }) },
      });
      setAttachmentUploadId(created.id);
      setAttachmentName(created.originalFilename);
      setNotice(`Attached photo: ${created.originalFilename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await apiRequest<FeedbackItem>("/feedback", {
        method: "POST",
        csrfToken,
        body: {
          kind,
          rating: kind === "SUGGESTION" ? null : rating,
          subject,
          message,
          attachmentUploadId,
        },
      });
      setSubject("");
      setMessage("");
      setAttachmentUploadId(null);
      setAttachmentName("");
      setNotice("Thank you. Your submission has been received and awaits studio review before any public display.");
      loadHistory();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not submit feedback.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="shell community-page">
      <Breadcrumbs current="Feedback & Reviews" />
      <header className="photo-intro">
        <p className="eyebrow">Client voice</p>
        <h1>Feedback & reviews</h1>
        <p className="photo-description">
          Share a reflection on your session, product, or studio experience. Only approved testimonials are shown publicly.
        </p>
      </header>

      {loading ? (
        <LoadingState label="Checking your session…" />
      ) : !user ? (
        <Card className="account-panel community-narrow">
          <h2>Sign in to share feedback</h2>
          <p>We verify feedback against signed-in accounts to keep client reviews authentic and moderated.</p>
          <div className="photo-actions">
            <Button asChild><Link to="/login">Sign in</Link></Button>
            <Button asChild variant="outline"><Link to="/contact">Send a general enquiry</Link></Button>
          </div>
        </Card>
      ) : (
        <div className="community-two-col">
          <Card className="account-panel">
            <h2>Submit feedback</h2>
            {error && <Notification tone="error">{error}</Notification>}
            {notice && <Notification>{notice}</Notification>}
            <form className="auth-form" onSubmit={handleSubmit}>
              <FormField id="feedback-kind" label="Submission type">
                <select
                  id="feedback-kind"
                  className="ui-input"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as FeedbackItem["kind"])}
                >
                  <option value="FEEDBACK">General feedback</option>
                  <option value="TESTIMONIAL">Testimonial (subject to approval)</option>
                  <option value="SUGGESTION">Suggestion</option>
                  <option value="COMPLAINT">Complaint</option>
                </select>
              </FormField>

              {kind !== "SUGGESTION" && (
                <fieldset className="rating-fieldset">
                  <legend>Rating</legend>
                  <div className="rating-stars">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`${value} out of 5 stars`}
                        aria-pressed={rating === value}
                        onClick={() => setRating(value)}
                        className={value <= rating ? "star-btn star-active" : "star-btn"}
                      >
                        <Star size={18} fill={value <= rating ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                    ))}
                    <span className="sample-note">{rating} / 5</span>
                  </div>
                </fieldset>
              )}

              <FormField id="feedback-subject" label="Subject">
                <Input
                  id="feedback-subject"
                  required
                  minLength={2}
                  maxLength={120}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                />
              </FormField>

              <FormField id="feedback-message" label="Your message">
                <textarea
                  id="feedback-message"
                  className="ui-input community-textarea"
                  rows={5}
                  required
                  minLength={5}
                  maxLength={2000}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </FormField>

              <FormField
                id="feedback-attachment"
                label="Optional photo attachment"
                hint="Stored privately and validated server-side (JPEG, PNG or WebP)."
              >
                <input
                  id="feedback-attachment"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  disabled={uploading || submitting}
                />
                {attachmentName && <p className="sample-note">Attached: {attachmentName} <button type="button" onClick={() => {
                  setAttachmentName("");
                  setAttachmentUploadId(null);
                  setNotice("");
                }}>Remove</button></p>}
              </FormField>

              <Button type="submit" disabled={submitting || uploading}>
                {submitting ? "Submitting…" : "Submit feedback"}
              </Button>
            </form>
          </Card>

          <section aria-labelledby="feedback-history-title" className="account-stack">
            <SectionHeading id="feedback-history-title" title="Your submissions" />
            {history.length === 0 ? (
              <EmptyState title="No submissions yet" description="Your feedback and moderation status will appear here." />
            ) : (
              history.map((item) => (
                <Card key={item.id} className="account-panel">
                  <p className="eyebrow">
                    {item.kind} · {item.status}
                    {item.rating ? ` · ${item.rating}/5` : ""}
                  </p>
                  <h3>{item.subject}</h3>
                  <p>{item.message}</p>
                  {item.staffResponse && (
                    <div className="staff-reply-box">
                      <p className="eyebrow">Studio response</p>
                      <p>{item.staffResponse}</p>
                    </div>
                  )}
                </Card>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
