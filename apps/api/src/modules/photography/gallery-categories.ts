export const galleryCategoryOverrides = {
  events: "Events",
  "product-photography": "Product photography",
} as const;

export function galleryCategoryTitle(slug: string) {
  return Object.entries(galleryCategoryOverrides).find(([key]) => key === slug)?.[1];
}
