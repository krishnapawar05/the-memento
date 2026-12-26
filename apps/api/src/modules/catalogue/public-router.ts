import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { found } from "../../http/errors.js";
import { slug } from "../photography/public-router.js";
import { availableStock, effectivePriceMinor, stockState } from "./shared.js";

export const cataloguePublic = Router();

const includeFixtures = process.env.NODE_ENV !== "production" && process.env.MEMENTO_SHOW_FIXTURES === "true";
const source = includeFixtures ? {} : { fixture: false };
const published = { ...source, status: "PUBLISHED" as const };
const mediaWhere = { ...source, rightsCleared: true } satisfies Prisma.MediaAssetWhereInput;

const assetSelect = {
  stem: true,
  alt: true,
  width: true,
  height: true,
  variantWidths: true,
} satisfies Prisma.MediaAssetSelect;

const variantSelect = {
  id: true,
  sku: true,
  label: true,
  size: true,
  colour: true,
  colourHex: true,
  material: true,
  priceMinor: true,
  discountedPriceMinor: true,
  currency: true,
  printWidthPx: true,
  printHeightPx: true,
  position: true,
  inventory: { select: { onHand: true, reserved: true, reorderPoint: true } },
} satisfies Prisma.ProductVariantSelect;

const productListSelect = {
  id: true,
  slug: true,
  name: true,
  subtitle: true,
  fixture: true,
  featured: true,
  trending: true,
  newArrival: true,
  bestSeller: true,
  customisable: true,
  tags: true,
  createdAt: true,
  position: true,
  category: { select: { slug: true, name: true } },
  images: {
    where: { asset: mediaWhere },
    orderBy: { position: "asc" as const },
    take: 2,
    select: { id: true, alt: true, asset: { select: assetSelect } },
  },
  variants: {
    where: published,
    orderBy: { position: "asc" as const },
    select: variantSelect,
  },
} satisfies Prisma.ProductSelect;

type RawProductCard = Prisma.ProductGetPayload<{ select: typeof productListSelect }>;

function mapProductCard(product: RawProductCard) {
  const prices = product.variants.map(effectivePriceMinor);
  const minPriceMinor = prices.length ? Math.min(...prices) : null;
  const maxPriceMinor = prices.length ? Math.max(...prices) : null;
  const lowestVariant = product.variants.find((v) => effectivePriceMinor(v) === minPriceMinor) ?? product.variants[0] ?? null;
  const totalAvailable = product.variants.reduce((sum, v) => sum + availableStock(v.inventory), 0);
  const overallStock =
    totalAvailable <= 0
      ? "out_of_stock"
      : product.variants.some((v) => stockState(v.inventory) === "in_stock")
        ? "in_stock"
        : "low_stock";

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    subtitle: product.subtitle,
    fixture: product.fixture,
    featured: product.featured,
    trending: product.trending,
    newArrival: product.newArrival,
    bestSeller: product.bestSeller,
    customisable: product.customisable,
    tags: product.tags,
    category: product.category,
    image: product.images[0] ?? null,
    secondaryImage: product.images[1] ?? null,
    currency: lowestVariant?.currency ?? "INR",
    minPriceMinor,
    maxPriceMinor,
    compareAtPriceMinor:
      lowestVariant && lowestVariant.discountedPriceMinor !== null ? lowestVariant.priceMinor : null,
    stockState: overallStock,
    totalAvailable,
    variantSummary: {
      sizes: [...new Set(product.variants.map((v) => v.size))],
      colours: [...new Map(product.variants.map((v) => [v.colour, { name: v.colour, hex: v.colourHex }])).values()],
      materials: [...new Set(product.variants.map((v) => v.material))],
      count: product.variants.length,
    },
  };
}

cataloguePublic.get("/storefront", async (_request, response) => {
  const groups = await db.productCategory.findMany({
    where: published,
    orderBy: [{ position: "asc" }, { slug: "asc" }],
    select: {
      name: true, slug: true,
      cover: { select: { ...assetSelect, fixture: true, rightsCleared: true } },
      products: {
        where: { ...published, variants: { some: published }, images: { some: { asset: mediaWhere } } },
        orderBy: [{ featured: "desc" }, { position: "asc" }, { slug: "asc" }],
        select: productListSelect,
      },
    },
  });
  response.set("Cache-Control", "no-store").json({
    groups: groups.filter(g => g.products.length).map(({ name, slug, cover, products }) => ({
      name, slug,
      cover: cover?.rightsCleared && (!cover.fixture || includeFixtures) ? cover : products[0]?.images[0]?.asset,
      products: products.map(p => {
        const card = mapProductCard(p);
        const variant = p.variants.find(v => effectivePriceMinor(v) === card.minPriceMinor && availableStock(v.inventory) > 0);
        return { ...card, secondaryImage: undefined, purchase: variant && { id: variant.id, label: variant.label } };
      }),
    })),
  });
});

cataloguePublic.get("/categories", async (_request, response) => {
  const items = await db.productCategory.findMany({
    where: published,
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: {
      slug: true,
      name: true,
      description: true,
      fixture: true,
      cover: { select: assetSelect },
      _count: { select: { products: { where: published } } },
    },
  });
  response.json({
    items: items.map(({ _count, ...rest }) => ({ ...rest, productCount: _count.products })),
  });
});

cataloguePublic.get("/collections", async (_request, response) => {
  const [featured, trending, bestSellers, newArrivals] = await Promise.all([
    db.product.findMany({
      where: { ...published, featured: true, category: published },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      take: 4,
      select: productListSelect,
    }),
    db.product.findMany({
      where: { ...published, trending: true, category: published },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      take: 4,
      select: productListSelect,
    }),
    db.product.findMany({
      where: { ...published, bestSeller: true, category: published },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      take: 4,
      select: productListSelect,
    }),
    db.product.findMany({
      where: { ...published, newArrival: true, category: published },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 4,
      select: productListSelect,
    }),
  ]);
  response.json({
    featured: featured.map(mapProductCard),
    trending: trending.map(mapProductCard),
    bestSellers: bestSellers.map(mapProductCard),
    newArrivals: newArrivals.map(mapProductCard),
  });
});

const listQuerySchema = z.object({
  collection: z.literal("prints").optional(),
  q: z.string().trim().max(100).optional(),
  category: slug.optional(),
  size: z.string().trim().max(40).optional(),
  colour: z.string().trim().max(40).optional(),
  material: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
  maxPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
  featured: z.enum(["true", "false"]).optional(),
  trending: z.enum(["true", "false"]).optional(),
  bestSeller: z.enum(["true", "false"]).optional(),
  newArrival: z.enum(["true", "false"]).optional(),
  customisable: z.enum(["true", "false"]).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "newest", "name"]).default("featured"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

cataloguePublic.get("/products", async (request, response) => {
  const query = listQuerySchema.parse(request.query);
  const variantFilter: Prisma.ProductVariantWhereInput = {
    ...published,
    ...(query.size ? { size: { equals: query.size, mode: "insensitive" } } : {}),
    ...(query.colour ? { colour: { equals: query.colour, mode: "insensitive" } } : {}),
    ...(query.material ? { material: { equals: query.material, mode: "insensitive" } } : {}),
  };

  const where: Prisma.ProductWhereInput = {
    ...published,
    category: { ...published, ...(query.category ? { slug: query.category } : {}) },
    variants: { some: variantFilter },
    ...(query.featured === "true" ? { featured: true } : {}),
    ...(query.trending === "true" ? { trending: true } : {}),
    ...(query.bestSeller === "true" ? { bestSeller: true } : {}),
    ...(query.newArrival === "true" ? { newArrival: true } : {}),
    ...(query.customisable === "true" ? { customisable: true } : {}),
    ...(query.collection === "prints" ? { tags: { hasSome: ["print", "prints"] } } : {}),
    ...(query.q
      ? {
          OR: [
            { category: { name: { contains: query.q, mode: "insensitive" } } },
            { name: { contains: query.q, mode: "insensitive" } },
            { subtitle: { contains: query.q, mode: "insensitive" } },
            { description: { contains: query.q, mode: "insensitive" } },
            { tags: { has: query.q.toLowerCase() } },
          ],
        }
      : {}),
  };

  const [allMatching, facetVariants] = await Promise.all([
    db.product.findMany({
      where,
      select: productListSelect,
      orderBy:
        query.sort === "newest"
          ? [{ createdAt: "desc" }, { id: "asc" }]
          : query.sort === "name"
            ? [{ name: "asc" }, { id: "asc" }]
            : [{ featured: "desc" }, { position: "asc" }, { id: "asc" }],
    }),
    db.productVariant.findMany({
      where: { ...published, product: { ...published, category: published } },
      select: { size: true, colour: true, colourHex: true, material: true },
    }),
  ]);

  let cards = allMatching.map(mapProductCard);
  if (query.minPrice !== undefined) {
    cards = cards.filter((c) => c.minPriceMinor !== null && c.minPriceMinor >= query.minPrice!);
  }
  if (query.maxPrice !== undefined) {
    cards = cards.filter((c) => c.minPriceMinor !== null && c.minPriceMinor <= query.maxPrice!);
  }

  if (query.sort === "price-asc") {
    cards.sort((a, b) => (a.minPriceMinor ?? Number.MAX_SAFE_INTEGER) - (b.minPriceMinor ?? Number.MAX_SAFE_INTEGER));
  } else if (query.sort === "price-desc") {
    cards.sort((a, b) => (b.minPriceMinor ?? -1) - (a.minPriceMinor ?? -1));
  }

  const total = cards.length;
  const start = (query.page - 1) * query.limit;
  const items = cards.slice(start, start + query.limit);
  const nextPage = start + query.limit < total ? query.page + 1 : null;

  response.json({
    items,
    total,
    page: query.page,
    limit: query.limit,
    nextPage,
    facets: {
      sizes: [...new Set(facetVariants.map((v) => v.size))].sort(),
      colours: [...new Map(facetVariants.map((v) => [v.colour, { name: v.colour, hex: v.colourHex }])).values()],
      materials: [...new Set(facetVariants.map((v) => v.material))].sort(),
    },
  });
});

cataloguePublic.get("/products/compare", async (request, response) => {
  const raw = typeof request.query.slugs === "string" ? request.query.slugs : "";
  const requested = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (requested.length === 0) {
    response.json({ items: [] });
    return;
  }
  const validSlugs = requested.map((item) => slug.parse(item));
  const products = await db.product.findMany({
    where: { ...published, slug: { in: validSlugs }, category: published },
    select: {
      ...productListSelect,
      description: true,
    },
  });
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const items = validSlugs
    .map((s) => bySlug.get(s))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((product) => ({
      ...mapProductCard(product),
      description: product.description,
      skus: product.variants.map((v) => v.sku),
    }));
  response.json({ items });
});

cataloguePublic.get("/products/:slug", async (request, response) => {
  const productSlug = slug.parse(request.params.slug);
  const product = found(
    await db.product.findFirst({
      where: { ...published, slug: productSlug, category: published },
      select: {
        id: true,
        slug: true,
        name: true,
        subtitle: true,
        description: true,
        fixture: true,
        featured: true,
        trending: true,
        newArrival: true,
        bestSeller: true,
        customisable: true,
        customConfig: true,
        tags: true,
        seoTitle: true,
        seoDescription: true,
        categoryId: true,
        category: { select: { slug: true, name: true } },
        images: {
          where: { asset: mediaWhere },
          orderBy: { position: "asc" },
          select: { id: true, alt: true, variantId: true, asset: { select: assetSelect } },
        },
        variants: {
          where: published,
          orderBy: { position: "asc" },
          select: variantSelect,
        },
        reviews: {
          where: { approvedAt: { not: null }, hidden: false },
          orderBy: [{ approvedAt: "desc" }, { id: "asc" }],
          take: 20,
          select: { id: true, rating: true, title: true, quote: true, attribution: true, createdAt: true },
        },
      },
    }),
    "Product not found.",
  );

  const [related, recommended] = await Promise.all([
    db.product.findMany({
      where: { ...published, categoryId: product.categoryId, id: { not: product.id }, category: published },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      take: 4,
      select: productListSelect,
    }),
    db.product.findMany({
      where: {
        ...published,
        id: { not: product.id },
        categoryId: { not: product.categoryId },
        category: published,
        OR: [{ featured: true }, { bestSeller: true }, { trending: true }],
      },
      orderBy: [{ bestSeller: "desc" }, { position: "asc" }, { id: "asc" }],
      take: 4,
      select: productListSelect,
    }),
  ]);

  const variants = product.variants.map((v) => {
    const avail = availableStock(v.inventory);
    return {
      id: v.id,
      sku: v.sku,
      label: v.label,
      size: v.size,
      colour: v.colour,
      colourHex: v.colourHex,
      material: v.material,
      priceMinor: v.priceMinor,
      discountedPriceMinor: v.discountedPriceMinor,
      effectivePriceMinor: effectivePriceMinor(v),
      currency: v.currency,
      printWidthPx: v.printWidthPx,
      printHeightPx: v.printHeightPx,
      available: avail,
      stockState: stockState(v.inventory),
    };
  });

  response.json({
    id: product.id,
    slug: product.slug,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    fixture: product.fixture,
    featured: product.featured,
    trending: product.trending,
    newArrival: product.newArrival,
    bestSeller: product.bestSeller,
    customisable: product.customisable,
    customConfig: product.customConfig,
    tags: product.tags,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    category: product.category,
    images: product.images,
    variants,
    reviews: product.reviews,
    related: related.map(mapProductCard),
    recommended: recommended.map(mapProductCard),
  });
});
