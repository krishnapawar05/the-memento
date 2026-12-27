export type NotificationTemplateKey =
  | "account_verification"
  | "password_reset"
  | "order_confirmation"
  | "order_placed_admin"
  | "payment_confirmed"
  | "payment_failed"
  | "order_status_changed"
  | "booking_confirmation"
  | "booking_approved"
  | "booking_rejected"
  | "booking_reminder"
  | "refund_status"
  | "reward_coin_tx"
  | "promotional_campaign"
  | "support_ticket_reply"
  | "abandoned_cart";

type TemplateOutput = { subject: string; body: string; isMarketing: boolean };

export function renderNotificationTemplate(
  template: NotificationTemplateKey,
  vars: Record<string, string | number> = {},
): TemplateOutput {
  const s = (key: string, fallback = "") => String(vars[key] ?? fallback);
  switch (template) {
    case "account_verification":
      return { subject: "Verify your THE MEMENTO account", body: `Confirm your email address to activate your account. Link expires in 24 hours.`, isMarketing: false };
    case "password_reset":
      return { subject: "Reset your THE MEMENTO password", body: `A password reset was requested for your account. Ignore this message if it was not you.`, isMarketing: false };
    case "order_confirmation":
      return { subject: `Order ${s("orderNumber")} confirmed`, body: `Thank you for your order ${s("orderNumber")}. Total: ${s("total")}.`, isMarketing: false };
    case "order_placed_admin":
      return {
        subject: `New order ${s("orderNumber")} (${s("paymentMethod")})`,
        body: `Order ${s("orderNumber")} placed for ${s("total")} using ${s("paymentMethod")}. Payment status: ${s("paymentStatus")}.`,
        isMarketing: false,
      };
    case "payment_confirmed":
      return { subject: `Payment verified for ${s("orderNumber")}`, body: `Your payment of ${s("amount")} has been verified server-side.`, isMarketing: false };
    case "payment_failed":
      return { subject: `Payment unsuccessful for ${s("orderNumber")}`, body: `Your payment attempt could not be completed. You may retry safely from your order page.`, isMarketing: false };
    case "order_status_changed":
      return { subject: `Order ${s("orderNumber")} status: ${s("status")}`, body: `Your order status has been updated to ${s("status")}. ${s("note")}`.trim(), isMarketing: false };
    case "booking_confirmation":
      return { subject: `Booking ${s("bookingNumber")} received`, body: `Your photography session request for ${s("date")} at ${s("slot")} has been received.`, isMarketing: false };
    case "booking_approved":
      return { subject: `Booking ${s("bookingNumber")} approved`, body: `Your session scheduled for ${s("date")} at ${s("slot")} is confirmed.`, isMarketing: false };
    case "booking_rejected":
      return { subject: `Booking ${s("bookingNumber")} update`, body: `We could not accommodate your requested slot. ${s("reason")}`.trim(), isMarketing: false };
    case "booking_reminder":
      return { subject: `Upcoming photography session: ${s("date")}`, body: `Reminder for booking ${s("bookingNumber")} at ${s("slot")}.`, isMarketing: false };
    case "refund_status":
      return { subject: `Refund update for ${s("orderNumber")}`, body: `Refund status: ${s("status")}. Amount: ${s("amount")}.`, isMarketing: false };
    case "reward_coin_tx":
      return { subject: "THE MEMENTO reward coins update", body: `${s("direction")} of ${s("amount")} coins (${s("source")}).`, isMarketing: false };
    case "promotional_campaign":
      return { subject: s("headline", "New studio offer at THE MEMENTO"), body: s("description", "Explore current approved offers on THE MEMENTO."), isMarketing: true };
    case "support_ticket_reply":
      return { subject: `Reply on ticket ${s("ticketNumber")}`, body: `THE MEMENTO support team replied to your ticket (${s("status")}).`, isMarketing: false };
    case "abandoned_cart":
      return { subject: "Your keepsakes are waiting", body: "You left personalised keepsakes in your bag. Return anytime to review availability.", isMarketing: true };
  }
}

export const ALL_TEMPLATES: NotificationTemplateKey[] = [
  "account_verification",
  "password_reset",
  "order_confirmation",
  "order_placed_admin",
  "payment_confirmed",
  "payment_failed",
  "order_status_changed",
  "booking_confirmation",
  "booking_approved",
  "booking_rejected",
  "booking_reminder",
  "refund_status",
  "reward_coin_tx",
  "promotional_campaign",
  "support_ticket_reply",
  "abandoned_cart",
];
