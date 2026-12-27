import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Notification } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

export function ReviewForm({ kind, target }: { kind: "product" | "service"; target: string }) {
  const { user, csrfToken, loading } = useAuth();
  const [state, setState] = useState<"idle" | "saving" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError("");
    setState("saving");
    try {
      await apiRequest(`/reviews/${kind}/${encodeURIComponent(target)}`, {
        method: "POST", csrfToken,
        body: {
          rating: Number(fields.get("rating")),
          quote: fields.get("quote"),
          ...(kind === "product" ? { title: fields.get("title") } : {}),
        },
      });
      setState("sent");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not send your review. Try again.");
      setState("idle");
    }
  }

  if (loading) return null;
  if (!user) return <Link className="text-link" to="/login">Sign in to write a review</Link>;
  if (state === "sent") return <Notification>Your review is awaiting approval.</Notification>;
  return (
    <details className="community-narrow">
      <summary className="cursor-pointer py-3 font-semibold">Write a review</summary>
      <form className="auth-form" onSubmit={submit}>
        <p>Approved reviews show your display name publicly.</p>
        <FormField label="Rating" id="review-rating">
          <select className="ui-input" required name="rating" id="review-rating" defaultValue="">
            <option disabled value="">Choose a rating</option>
            {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} out of 5</option>)}
          </select>
        </FormField>
        {kind === "product" && <FormField label="Review title" id="review-title">
          <Input id="review-title" name="title" required minLength={2} maxLength={100} />
        </FormField>}
        <FormField label="Your review" id="review-quote">
          <textarea className="ui-input community-textarea" id="review-quote" name="quote" required minLength={5} maxLength={1500} />
        </FormField>
        {error && <Notification tone="error">{error}</Notification>}
        <Button type="submit" disabled={state === "saving"}>Submit review</Button>
      </form>
    </details>
  );
}
