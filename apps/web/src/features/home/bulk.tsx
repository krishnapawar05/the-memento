import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";

function QuoteForm() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [sent,setSent] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await apiRequest("/contact-enquiries", { method: "POST", body: {
        name:values.get("name"), email:values.get("email"), phone:values.get("phone"),
        topic:"Wedding and bulk quote", message:values.get("message"),
        bulk:{product:values.get("product"),quantity:Number(values.get("quantity")),eventDate:values.get("eventDate")},
      }});
      setSent(true);
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : "Could not submit your enquiry. Try again.");
    } finally { setBusy(false); }
  }
  if (sent) return <p role="status">Thank you. Your enquiry has been received.</p>;
  return <form className="quote-form" onSubmit={submit}>
    <label>Preferred product<input name="product" required minLength={2} maxLength={100} placeholder="e.g. Wedding albums"/></label>
    <label>Quantity<input name="quantity" type="number" min={1} required/></label>
    <label>Event date<input name="eventDate" type="date" required/></label>
    <label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={120} required/></label>
    <label>Email address<input type="email" name="email" autoComplete="email" required/></label>
    <label>Phone (optional)<input type="tel" name="phone" autoComplete="tel" maxLength={24}/></label>
    <label>Customisation requirements<textarea name="message" rows={3} minLength={5} maxLength={1800} required/></label>
    {error && <p role="alert">{error}</p>}
    <Button disabled={busy}>{busy ? "Sending…" : "Send enquiry"}</Button>
  </form>;
}

export function Bulk() {
  return <section className="shell wedding" id="bulk">
    <img loading="lazy" alt="Wedding invitation, wax seal and a printed wedding portrait" src="/images/invitation-768.webp" srcSet="/images/invitation-480.webp 480w, /images/invitation-768.webp 768w, /images/invitation-1200.webp 1200w" sizes="(max-width:700px) 94vw, 38vw" width={768} height={512}/>
    <div><p className="eyebrow">Wedding & bulk orders</p>
      <h2>One celebration, many keepsakes</h2>
      <p>Plan your wedding albums, invitations, custom marriage prints, personalised frames and return gifts in one enquiry.</p>
      <Dialog><DialogTrigger className="ui-button ui-button-solid">Request a quote <ArrowRight size={16}/></DialogTrigger>
        <DialogPanel title="Wedding & bulk order enquiry" description="Tell us about your event and the products you have in mind."><QuoteForm/></DialogPanel>
      </Dialog>
    </div>
  </section>;
}
