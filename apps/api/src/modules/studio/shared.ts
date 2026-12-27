import type { Prisma } from "@prisma/client";

export const STUDIO_PRODUCT_TYPES = [
  { key: "photo-frame", label: "Personalised photo frames", productSlug: "portrait-frame", reqWidthPx: 1200, reqHeightPx: 1500 },
  { key: "wedding-album", label: "Wedding photo albums", productSlug: "heirloom-album", reqWidthPx: 1600, reqHeightPx: 1600 },
  { key: "canvas-wall-art", label: "Canvas wall art", productSlug: "gallery-canvas", reqWidthPx: 1600, reqHeightPx: 2000 },
  { key: "couple-gift", label: "Couple photo gifts", productSlug: "anniversary-keepsake-set", reqWidthPx: 1000, reqHeightPx: 1400 },
  { key: "birthday-gift", label: "Birthday photo gifts", productSlug: "birthday-memory-frame", reqWidthPx: 1200, reqHeightPx: 1200 },
  { key: "photo-mug", label: "Photo mugs", productSlug: "everyday-mug", reqWidthPx: 900, reqHeightPx: 900 },
  { key: "photo-cushion", label: "Photo cushions", productSlug: "woven-photo-cushion", reqWidthPx: 1400, reqHeightPx: 1400 },
  { key: "custom-poster", label: "Customised posters", productSlug: "archival-poster-print", reqWidthPx: 1400, reqHeightPx: 1980 },
  { key: "collage-frame", label: "Collage frames", productSlug: "collage-story-frame", reqWidthPx: 1800, reqHeightPx: 1200 },
  { key: "calendar", label: "Personalised calendars", productSlug: "desk-keepsake-calendar", reqWidthPx: 1000, reqHeightPx: 1400 },
  { key: "photo-book", label: "Custom photo books", productSlug: "linen-story-book", reqWidthPx: 1400, reqHeightPx: 1750 },
  { key: "anniversary-gift", label: "Anniversary gifts", productSlug: "anniversary-keepsake-set", reqWidthPx: 1000, reqHeightPx: 1400 },
] as const;

export const EXAMPLE_PROMPTS = [
  "Create a premium wedding photo frame with an elegant golden border.",
  "Convert this couple photograph into a cinematic romantic poster.",
  "Create a luxury birthday collage using my uploaded pictures.",
  "Design a minimalistic family photo canvas.",
  "Create a vintage-style personalised photo album cover.",
] as const;

export const DEFAULT_STYLES = [
  "Premium",
  "Minimalistic",
  "Vintage",
  "Cinematic",
  "Romantic",
  "Classic",
  "Floral",
  "Modern",
  "Festive",
] as const;

export const DEFAULT_TEMPLATES = [
  { id: "wedding-frame", label: "Elegant wedding frame", description: "Warm ivory mat with muted gold hairline rule for wedding portraits.", style: "Premium" },
  { id: "minimal-canvas", label: "Minimal family canvas", description: "Full-bleed soft tonal presentation balanced for wall display.", style: "Minimalistic" },
  { id: "vintage-album", label: "Vintage photo album", description: "Subtle linen warmth and archival heirloom proportions.", style: "Vintage" },
  { id: "birthday-collage", label: "Birthday collage", description: "Multi-photo celebration grid arranged with balanced gutters.", style: "Festive" },
  { id: "romantic-poster", label: "Romantic couple poster", description: "Generous gallery margin framed for cinematic couple portraits.", style: "Romantic" },
  { id: "anniversary-gift", label: "Anniversary gift", description: "Timeless keepsake layout with classic balanced framing.", style: "Classic" },
  { id: "photo-calendar", label: "Personalised photo calendar", description: "Clean portrait header crop sized for desk or wall calendars.", style: "Modern" },
] as const;

export const BACKGROUND_PRESETS = [
  { id: "warm-ivory", label: "Warm Ivory", hex: "#F4EFE8" },
  { id: "soft-beige", label: "Soft Beige", hex: "#E8DED2" },
  { id: "white", label: "Pure White", hex: "#FFFFFF" },
  { id: "muted-gold", label: "Muted Gold", hex: "#B69A78" },
  { id: "charcoal", label: "Charcoal", hex: "#171717" },
  { id: "rose-blush", label: "Rose Blush", hex: "#F2E4E1" },
  { id: "sage-mist", label: "Sage Mist", hex: "#DCE2DC" },
] as const;

export const DEFAULT_ENABLED_OPS = [
  "crop_resize",
  "enhance",
  "collage",
  "text_to_image",
  "image_to_image",
  "background_removal",
  "background_replacement",
] as const;

const UNSAFE_TERMS = [
  /\b(nsfw|explicit|porn|nude|nudity|erotic)\b/i,
  /\b(gore|dismember|behead|self[- ]harm|suicide)\b/i,
  /\b(deepfake|non[- ]consensual)\b/i,
];

export function checkPromptSafety(prompt: string): { safe: boolean; reason?: string } {
  for (const pattern of UNSAFE_TERMS) {
    if (pattern.test(prompt)) {
      return { safe: false, reason: "Prompt contains content disallowed by our safety policy." };
    }
  }
  return { safe: true };
}

export async function ensureStudioConfig(tx: Prisma.TransactionClient) {
  return tx.aiStudioConfig.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      enabledOps: [...DEFAULT_ENABLED_OPS],
      styles: [...DEFAULT_STYLES],
      templates: DEFAULT_TEMPLATES as unknown as Prisma.InputJsonValue,
      maxPerUserDay: 10,
      maxGlobalDay: 500,
      safetyEnabled: true,
    },
  });
}
