export type MediaAssetDto = {
  stem: string;
  alt: string;
  width: number;
  height: number;
  variantWidths: number[];
};

export type ProductImageDto = {
  id?: string;
  alt: string;
  variantId?: string | null;
  asset: MediaAssetDto;
};

export type ProductCategoryDto = {
  slug: string;
  name: string;
  description: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  fixture: boolean;
  cover: MediaAssetDto | null;
  productCount: number;
};

export type StockState = "in_stock" | "low_stock" | "out_of_stock";

export type ProductCardDto = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  fixture: boolean;
  featured: boolean;
  trending: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  customisable: boolean;
  tags: string[];
  category: { slug: string; name: string };
  image: ProductImageDto | null;
  secondaryImage: ProductImageDto | null;
  currency: string;
  minPriceMinor: number | null;
  maxPriceMinor: number | null;
  compareAtPriceMinor: number | null;
  stockState: StockState;
  totalAvailable: number;
  variantSummary: {
    sizes: string[];
    colours: Array<{ name: string; hex: string }>;
    materials: string[];
    count: number;
  };
};

export type CompareProductDto = ProductCardDto & {
  description: string;
  skus: string[];
};

export type ProductVariantDto = {
  id: string;
  sku: string;
  label: string;
  size: string;
  colour: string;
  colourHex: string;
  material: string;
  priceMinor: number;
  discountedPriceMinor: number | null;
  effectivePriceMinor: number;
  currency: string;
  printWidthPx: number | null;
  printHeightPx: number | null;
  available: number;
  stockState: StockState;
};

export type ProductReviewDto = {
  id: string;
  rating: number;
  title: string;
  quote: string;
  attribution: string;
  createdAt: string;
};

export type ProductDetailDto = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  fixture: boolean;
  featured: boolean;
  trending: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  customisable: boolean;
  customConfig: { templateStyle?: string; requiresPhoto?: boolean; printAreaLabel?: string } | null;
  tags: string[];
  category: { slug: string; name: string };
  images: ProductImageDto[];
  variants: ProductVariantDto[];
  reviews: ProductReviewDto[];
  related: ProductCardDto[];
  recommended: ProductCardDto[];
};

export type ProductsResponse = {
  items: ProductCardDto[];
  total: number;
  page: number;
  limit: number;
  nextPage: number | null;
  facets: {
    sizes: string[];
    colours: Array<{ name: string; hex: string }>;
    materials: string[];
  };
};

export type CollectionsResponse = {
  featured: ProductCardDto[];
  trending: ProductCardDto[];
  bestSellers: ProductCardDto[];
  newArrivals: ProductCardDto[];
};

export type WishlistRow = {
  id: string;
  createdAt: string;
  product: {
    id: string;
    slug: string;
    name: string;
    subtitle: string;
    fixture: boolean;
    customisable: boolean;
    category: { slug: string; name: string };
    image: ProductImageDto | null;
    minPriceMinor: number | null;
    currency: string;
  };
};

export type UploadResponse = {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
  validationStatus: "READY" | "REJECTED";
  validationMessage: string | null;
  previewUrl: string;
};

export type SavedCustomisationDto = {
  id: string;
  productId: string;
  variantId: string;
  uploadId: string | null;
  customText: string;
  fontFamily: string;
  textColour: string;
  cropJson: { edits?: import("./artwork").Edits; x: number; y: number; zoom: number; rotation: number };
  printCheckStatus: "PASSED" | "WARNING" | "FAILED";
  printCheckNotes: string;
  printCheckDetails: {
    requiredWidthPx: number;
    requiredHeightPx: number;
    uploadedWidthPx: number | null;
    uploadedHeightPx: number | null;
    effectiveWidthPx: number | null;
    effectiveHeightPx: number | null;
    coverageRatio: number | null;
    zoom: number;
    screenPreviewOnly: true;
  };
  createdAt: string;
  variant?: { label: string; sku: string; printWidthPx: number | null; printHeightPx: number | null };
  upload?: { id: string; originalFilename: string; widthPx: number; heightPx: number } | null;
};

export function formatMoney(amountMinor: number | null, currency = "INR"): string {
  if (amountMinor === null) return "Pricing on request";
  const formatter = new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 });
  return formatter.format(amountMinor / 100);
}

export function stockLabel(state: StockState, available?: number): string {
  if (state === "out_of_stock") return "Out of stock";
  if (state === "low_stock") return available !== undefined ? `Low stock (${available} left)` : "Low stock";
  return "In stock";
}
