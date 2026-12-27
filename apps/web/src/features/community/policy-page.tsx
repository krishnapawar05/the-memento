import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { apiRequest } from "@/features/auth/api";

export type PolicyKind = "privacy" | "terms" | "shipping" | "refunds";

type ContentBlock = {
  key: string;
  section: string;
  heading: string;
  subheading: string | null;
  body: string;
};

const policyDefinitions: Record<PolicyKind, { title: string; lead: string; sections: Array<{ heading: string; detail: string }> }> = {
  privacy: {
    title: "Privacy policy",
    lead: "Draft policy structure covering how customer accounts, private photographs and order data are handled.",
    sections: [
      { heading: "Data collected", detail: "Final list of account, booking, order, payment reference and analytics fields pending B2World legal approval." },
      { heading: "Private photographs & AI inputs", detail: "Customer uploads and generated designs are stored privately with owner-only access checks and require explicit consent before any public display." },
      { heading: "Retention & deletion", detail: "Approved retention schedules for galleries, AI assets, support records and audit logs pending legal confirmation (Decision D09)." },
      { heading: "Contact & grievances", detail: "Designated grievance officer name, address and official email pending B2World sign-off." },
    ],
  },
  terms: {
    title: "Terms & conditions",
    lead: "Draft legal structure governing bookings, personalised products and use of THE MEMENTO platform.",
    sections: [
      { heading: "Bookings & scheduling", detail: "Booking hold expiry, rescheduling windows and force-majeure rules pending final business approval." },
      { heading: "Custom & AI-assisted products", detail: "Customer content rights, print-quality approval checks and intellectual property terms pending legal review." },
      { heading: "Payments & pricing", detail: "Authoritative server-side pricing, taxes, promotional rules and gateway terms pending final finance sign-off." },
      { heading: "Limitation of liability & jurisdiction", detail: "Governing law and dispute-resolution clauses pending B2World legal counsel review." },
    ],
  },
  shipping: {
    title: "Shipping policy",
    lead: "Draft structure covering delivery timelines, carriers, serviceability and packaging for keepsake orders.",
    sections: [
      { heading: "Production & dispatch", detail: "Approved turnaround estimates for framed prints, albums, canvas wall art and custom gifts pending operations sign-off." },
      { heading: "Delivery charges & service areas", detail: "Final shipping rate table, free-shipping thresholds and pincode coverage pending approval (Decision D06)." },
      { heading: "Tracking & damaged goods", detail: "Courier tracking integration and claim window for transit damage pending B2World confirmation." },
    ],
  },
  refunds: {
    title: "Refund & cancellation policy",
    lead: "Draft structure for order cancellations, personalised items, photography advances and refund timelines.",
    sections: [
      { heading: "Personalised product orders", detail: "Cancellation cut-off prior to print production and non-returnable custom item terms pending B2World approval (Decision D06)." },
      { heading: "Photography booking advances", detail: "Refund percentages, notice periods and rescheduling fee schedules pending approval." },
      { heading: "Refund processing", detail: "Gateway refund timelines and reconciliation procedures through Razorpay once live credentials are active." },
    ],
  },
};

export function PolicyPage({ kind }: { kind: PolicyKind }) {
  const policy = policyDefinitions[kind];
  const [published, setPublished] = useState<ContentBlock | null>(null);

  useEffect(() => {
    document.title = `${policy.title} | THE MEMENTO`;
    let active = true;
    apiRequest<{ items: ContentBlock[] }>("/site-content")
      .then((res) => {
        if (!active) return;
        const match = res.items.find(
          (block) =>
            block.key === `policy-${kind}` ||
            (block.section === "policies" && block.key === kind),
        );
        setPublished(match ?? null);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [kind, policy.title]);

  return (
    <div className="shell community-page">
      <Breadcrumbs current={policy.title} />
      <header className="photo-intro">
        <p className="eyebrow">{published ? "Legal & policies · Published" : "Legal & policies · Draft structure"}</p>
        <h1>{published?.heading || policy.title}</h1>
        <p className="photo-description">{published?.subheading || policy.lead}</p>
      </header>

      {published ? (
        <Card className="account-panel">
          {published.body.split(/\n{2,}/).map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </Card>
      ) : (
        <>
          <Notification>
            This page presents a structured draft outline only. Official legal wording has not yet been approved by B2World (pending Decisions D06 and D09). Publish a CMS block with key <code>policy-{kind}</code> in Admin Content to replace it.
          </Notification>

          <div className="policy-sections">
            {policy.sections.map((section) => (
              <Card key={section.heading} className="account-panel">
                <h2>{section.heading}</h2>
                <p>{section.detail}</p>
              </Card>
            ))}
          </div>
        </>
      )}

      <p className="sample-note">
        Questions about policies? <Link className="text-link" to="/contact">Contact B2World support</Link>
      </p>
    </div>
  );
}
