import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const collections = [
  ["photo-frames", "Personalised Photo Frames", "frame"],
  ["photo-albums", "Wedding Photo Albums", "album"],
  ["canvas-prints", "Canvas Wall Art", "canvas"],
  ["photo-mugs", "Photo Mugs", "mug"],
  ["photo-cushions", "Photo Cushions", "cushion"],
  ["wall-art", "Customised Posters & Photo Prints", "poster"],
  ["collage-frames", "Collage Frames", "frame"],
  ["calendars", "Personalised Calendars", "poster"],
  ["photo-books", "Custom Photo Books", "album"],
  ["personalised-gifts", "Couple, Birthday & Anniversary Gifts", "frame"],
] as const;

type ProductSeed = {
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  images: string[];
  featured?: boolean;
  trending?: boolean;
  bestSeller?: boolean;
  newArrival?: boolean;
  customisable: boolean;
  tags: string[];
  customConfig?: { templateStyle: string; requiresPhoto: boolean; printAreaLabel: string };
  variants: Array<{
    sku: string;
    label: string;
    size: string;
    colour: string;
    colourHex: string;
    material: string;
    priceMinor: number;
    discountedPriceMinor?: number | null;
    printWidthPx: number;
    printHeightPx: number;
    onHand: number;
    reserved?: number;
    reorderPoint?: number;
  }>;
};

const originals: ProductSeed[] = [
  {
    slug: "portrait-frame",
    name: "The Portrait Frame",
    subtitle: "Solid wood tabletop & wall frame",
    description: "Hand-finished solid wood frame paired with acid-free warm ivory matting and low-glare glass. Designed for portraits, wedding moments and studio prints.",
    category: "photo-frames",
    images: ["catalog-0-0"],
    featured: true,
    bestSeller: true,
    customisable: true,
    tags: ["frame", "portrait", "wood", "gift"],
    customConfig: { templateStyle: "frame", requiresPhoto: true, printAreaLabel: "Matted portrait window" },
    variants: [
      { sku: "MEM-FRM-8X10-WAL", label: "8×10 in · Walnut", size: "8×10 in", colour: "Walnut", colourHex: "#5C4033", material: "Solid Wood", priceMinor: 149900, discountedPriceMinor: 129900, printWidthPx: 1200, printHeightPx: 1500, onHand: 24 },
      { sku: "MEM-FRM-8X10-OAK", label: "8×10 in · Natural Oak", size: "8×10 in", colour: "Natural Oak", colourHex: "#B69A78", material: "Solid Wood", priceMinor: 149900, printWidthPx: 1200, printHeightPx: 1500, onHand: 4, reorderPoint: 5 },
      { sku: "MEM-FRM-12X16-WAL", label: "12×16 in · Walnut", size: "12×16 in", colour: "Walnut", colourHex: "#5C4033", material: "Solid Wood", priceMinor: 249900, printWidthPx: 1800, printHeightPx: 2400, onHand: 11 },
    ],
  },
  {
    slug: "heirloom-album",
    name: "The Heirloom Album",
    subtitle: "Lay-flat linen wedding album",
    description: "Thick archival cotton-rag spreads bound inside tactile natural linen covers. Built for wedding stories, pre-wedding journeys and family archives.",
    category: "photo-albums",
    images: ["catalog-1-0"],
    featured: true,
    bestSeller: true,
    customisable: true,
    tags: ["album", "wedding", "linen", "heirloom"],
    customConfig: { templateStyle: "album", requiresPhoto: false, printAreaLabel: "Cover portrait & title" },
    variants: [
      { sku: "MEM-ALB-10X10-IVR", label: "10×10 in · Warm Ivory Linen", size: "10×10 in", colour: "Warm Ivory", colourHex: "#E8DED2", material: "Linen", priceMinor: 499900, discountedPriceMinor: 449900, printWidthPx: 1600, printHeightPx: 1600, onHand: 14 },
      { sku: "MEM-ALB-12X12-CHR", label: "12×12 in · Charcoal Linen", size: "12×12 in", colour: "Charcoal", colourHex: "#171717", material: "Linen", priceMinor: 649900, printWidthPx: 2000, printHeightPx: 2000, onHand: 6 },
    ],
  },
  {
    slug: "gallery-canvas",
    name: "The Gallery Canvas",
    subtitle: "Museum-grade stretched wall art",
    description: "Archival pigment inks printed on matte cotton canvas and hand-stretched across kiln-dried timber frames with gallery-wrapped edges.",
    category: "canvas-prints",
    images: ["catalog-2-0"],
    featured: true,
    trending: true,
    customisable: true,
    tags: ["canvas", "wall art", "couple", "print"],
    customConfig: { templateStyle: "canvas", requiresPhoto: true, printAreaLabel: "Full gallery face" },
    variants: [
      { sku: "MEM-CNV-16X20-NAT", label: "16×20 in · Matte Cotton", size: "16×20 in", colour: "Warm Ivory", colourHex: "#F4EFE8", material: "Cotton Canvas", priceMinor: 299900, discountedPriceMinor: 259900, printWidthPx: 1600, printHeightPx: 2000, onHand: 18 },
      { sku: "MEM-CNV-24X36-NAT", label: "24×36 in · Matte Cotton", size: "24×36 in", colour: "Warm Ivory", colourHex: "#F4EFE8", material: "Cotton Canvas", priceMinor: 529900, printWidthPx: 2400, printHeightPx: 3600, onHand: 0 },
    ],
  },
  {
    slug: "everyday-mug",
    name: "The Everyday Mug",
    subtitle: "Personalised stoneware photo mug",
    description: "Quiet morning stoneware ceramic finished with a soft satin glaze and subtle archival photographic print wrapping cleanly around the body.",
    category: "photo-mugs",
    images: ["catalog-3-0"],
    featured: true,
    bestSeller: true,
    customisable: true,
    tags: ["mug", "ceramic", "gift", "personalised"],
    customConfig: { templateStyle: "mug", requiresPhoto: true, printAreaLabel: "Front ceramic panel" },
    variants: [
      { sku: "MEM-MUG-330-IVR", label: "330 ml · Ivory Ceramic", size: "330 ml", colour: "Warm Ivory", colourHex: "#F4EFE8", material: "Ceramic", priceMinor: 69900, discountedPriceMinor: 59900, printWidthPx: 900, printHeightPx: 900, onHand: 42 },
      { sku: "MEM-MUG-330-BEG", label: "330 ml · Soft Beige Ceramic", size: "330 ml", colour: "Soft Beige", colourHex: "#E8DED2", material: "Ceramic", priceMinor: 69900, printWidthPx: 900, printHeightPx: 900, onHand: 3, reorderPoint: 5 },
    ],
  },
  {
    slug: "collage-story-frame",
    name: "Collage Story Frame",
    subtitle: "Multi-opening gallery frame",
    description: "Balanced three-opening mat board designed to bring together a sequence of family, wedding or travel photographs in one composed piece.",
    category: "collage-frames",
    images: ["catalog-6-0"],
    trending: true,
    newArrival: true,
    customisable: true,
    tags: ["collage", "frame", "family", "birthday"],
    customConfig: { templateStyle: "frame", requiresPhoto: true, printAreaLabel: "Feature collage panel" },
    variants: [
      { sku: "MEM-COL-12X24-WAL", label: "12×24 in · Walnut", size: "12×24 in", colour: "Walnut", colourHex: "#5C4033", material: "Solid Wood", priceMinor: 289900, printWidthPx: 1800, printHeightPx: 1200, onHand: 16 },
      { sku: "MEM-COL-12X24-CHR", label: "12×24 in · Charcoal", size: "12×24 in", colour: "Charcoal", colourHex: "#171717", material: "Solid Wood", priceMinor: 289900, printWidthPx: 1800, printHeightPx: 1200, onHand: 9 },
    ],
  },
  {
    slug: "archival-poster-print",
    name: "Archival Poster Print",
    subtitle: "Matte fine-art framed poster",
    description: "Printed on heavyweight 308 gsm cotton-rag paper with subtle filmic warmth, ideal for romantic couple portraits and editorial studies.",
    category: "wall-art",
    images: ["catalog-5-0"],
    trending: true,
    newArrival: true,
    customisable: true,
    tags: ["poster", "print", "couple", "wall art"],
    customConfig: { templateStyle: "poster", requiresPhoto: true, printAreaLabel: "Full poster artwork" },
    variants: [
      { sku: "MEM-PST-A3-OAK", label: "A3 · Natural Oak Framed", size: "A3", colour: "Natural Oak", colourHex: "#B69A78", material: "Cotton Paper", priceMinor: 199900, printWidthPx: 1400, printHeightPx: 1980, onHand: 20 },
      { sku: "MEM-PST-A2-WAL", label: "A2 · Walnut Framed", size: "A2", colour: "Walnut", colourHex: "#5C4033", material: "Cotton Paper", priceMinor: 299900, discountedPriceMinor: 269900, printWidthPx: 1800, printHeightPx: 2540, onHand: 10 },
    ],
  },
  {
    slug: "signature-print-box",
    name: "Signature Print Box",
    subtitle: "Keepsake linen box & cotton prints",
    description: "Curated rigid linen keepsake box finished with muted gold detailing, holding a set of archival mounted prints from your favourite shoot.",
    category: "wall-art",
    images: ["catalog-5-1"],
    bestSeller: true,
    newArrival: true,
    customisable: false,
    tags: ["box", "prints", "wedding", "anniversary"],
    variants: [
      { sku: "MEM-BOX-5X7-BEG", label: "5×7 in · 25 Prints", size: "5×7 in", colour: "Soft Beige", colourHex: "#E8DED2", material: "Linen", priceMinor: 219900, printWidthPx: 1500, printHeightPx: 2100, onHand: 19 },
      { sku: "MEM-BOX-6X8-CHR", label: "6×8 in · 40 Prints", size: "6×8 in", colour: "Charcoal", colourHex: "#171717", material: "Linen", priceMinor: 319900, printWidthPx: 1800, printHeightPx: 2400, onHand: 8 },
    ],
  },
  {
    slug: "linen-story-book",
    name: "Linen Story Book",
    subtitle: "Hardcover editorial photo book",
    description: "Soft-touch hardcover photo book with matte uncoated interior spreads designed for family milestones, birthdays and travel essays.",
    category: "photo-books",
    images: ["catalog-8-0"],
    newArrival: true,
    customisable: true,
    tags: ["book", "album", "family", "birthday"],
    customConfig: { templateStyle: "album", requiresPhoto: false, printAreaLabel: "Hardcover front panel" },
    variants: [
      { sku: "MEM-BOK-8X10-GLD", label: "8×10 in · Muted Gold Trim", size: "8×10 in", colour: "Muted Gold", colourHex: "#B69A78", material: "Linen", priceMinor: 279900, printWidthPx: 1400, printHeightPx: 1750, onHand: 15 },
    ],
  },
  {
    slug: "anniversary-keepsake-set",
    name: "Anniversary Keepsake Set",
    subtitle: "Paired portrait print & brass stand",
    description: "A thoughtful gift pairing a fine-art engagement or couple portrait with a brushed brass tabletop display and ribbon-wrapped presentation.",
    category: "personalised-gifts",
    images: ["catalog-9-0"],
    trending: true,
    customisable: true,
    tags: ["anniversary", "couple", "gift", "brass"],
    customConfig: { templateStyle: "frame", requiresPhoto: true, printAreaLabel: "Freestanding print face" },
    variants: [
      { sku: "MEM-ANN-5X7-GLD", label: "5×7 in · Brushed Brass", size: "5×7 in", colour: "Muted Gold", colourHex: "#B69A78", material: "Brass & Paper", priceMinor: 229900, discountedPriceMinor: 199900, printWidthPx: 1000, printHeightPx: 1400, onHand: 12 },
    ],
  },
  {
    slug: "birthday-memory-frame",
    name: "Birthday Memory Frame",
    subtitle: "Dedicated caption & photo frame",
    description: "Warm timber tabletop frame with generous bottom margin reserved for a printed celebration date, name or short family note.",
    category: "personalised-gifts",
    images: ["catalog-9-1"],
    customisable: true,
    tags: ["birthday", "frame", "family", "gift"],
    customConfig: { templateStyle: "frame", requiresPhoto: true, printAreaLabel: "Portrait & caption window" },
    variants: [
      { sku: "MEM-BDY-8X8-OAK", label: "8×8 in · Natural Oak", size: "8×8 in", colour: "Natural Oak", colourHex: "#B69A78", material: "Solid Wood", priceMinor: 159900, printWidthPx: 1200, printHeightPx: 1200, onHand: 22 },
    ],
  },
  {
    slug: "desk-keepsake-calendar",
    name: "Desk Keepsake Calendar",
    subtitle: "Twelve monthly archival cards",
    description: "Twelve printed matte cardstock months resting on a weighted hardwood groove stand for quiet presence on a desk or bedside shelf.",
    category: "calendars",
    images: ["catalog-7-0"],
    customisable: false,
    tags: ["calendar", "desk", "gift", "wood"],
    variants: [
      { sku: "MEM-CAL-5X7-WAL", label: "5×7 in · Walnut Stand", size: "5×7 in", colour: "Walnut", colourHex: "#5C4033", material: "Cotton Paper", priceMinor: 119900, discountedPriceMinor: 99900, printWidthPx: 1000, printHeightPx: 1400, onHand: 30 },
    ],
  },
  {
    slug: "woven-photo-cushion",
    name: "Woven Photo Cushion",
    subtitle: "Natural linen accent cushion",
    description: "Soft woven cotton-linen cushion cover printed using breathable water-based inks with a concealed bottom zip closure.",
    category: "photo-cushions",
    images: ["catalog-4-0"],
    customisable: true,
    tags: ["cushion", "linen", "gift", "home"],
    customConfig: { templateStyle: "cushion", requiresPhoto: true, printAreaLabel: "Center woven panel" },
    variants: [
      { sku: "MEM-CSH-16X16-IVR", label: "16×16 in · Warm Ivory", size: "16×16 in", colour: "Warm Ivory", colourHex: "#F4EFE8", material: "Linen", priceMinor: 129900, printWidthPx: 1400, printHeightPx: 1400, onHand: 17 },
    ],
  },
];

// Collection, photograph, title, size, finish and illustrative INR price.
const additions: [number, number, string, string, string, number][] = [
  [0,1,"Brass Edge Frame","5×7 in","Brass",999],
  [0,2,"Noir Floating Frame","8×10 in","Black wood",1499],
  [0,3,"Arched Oak Frame","6×8 in","Oak",1299],
  [0,4,"Crystal Photo Block","4×6 in","Acrylic",849],
  [1,1,"Velvet Vows Album","10×10 in","Velvet",3899],
  [1,2,"Ivory Boxed Album","12×12 in","Linen",5499],
  [1,3,"Panorama Wedding Album","12×8 in","Hardcover",3299],
  [1,4,"Blush Floral Album","8×8 in","Hardcover",2499],
  [2,1,"Ocean Triptych","36×12 in","Cotton canvas",4499],
  [2,2,"Family Portrait Canvas","16×20 in","Cotton canvas",2699],
  [2,3,"Woodland Square Canvas","12×12 in","Canvas",1699],
  [2,4,"Monochrome City Canvas","24×16 in","Canvas",2199],
  [3,1,"Midnight Handle Mug","330 ml","Ceramic",499],
  [3,2,"Blush Birthday Mug","325 ml","Ceramic",549],
  [3,3,"Wedding Mug Pair","2 × 330 ml","Ceramic",899],
  [3,4,"Campfire Photo Mug","350 ml","Enamel",649],
  [4,1,"Heart Photo Cushion","14×14 in","Velvet",799],
  [4,2,"Pet Portrait Cushion","16×16 in","Cotton",899],
  [4,3,"Panorama Lumbar Cushion","20×12 in","Linen",1099],
  [4,4,"Rose Piped Cushion","14×14 in","Cotton",849],
  [5,2,"Retro Print Pack","3×4 in","Photo paper",349],
  [5,3,"Hanging Photo Poster","12×18 in","Matte paper",699],
  [5,4,"Square Photo Prints","4×4 in","Photo paper",299],
  [6,1,"Nine Moments Grid","18×18 in","Black wood",2299],
  [6,2,"Heart Collage Frame","12×12 in","Brass",1399],
  [6,3,"First Year Collage","16×20 in","White wood",2199],
  [6,4,"Hanging Clip Frame","18×12 in","Pine",999],
  [7,1,"Spiral Wall Calendar","12×16 in","Matte card",999],
  [7,2,"Flip Desk Calendar","8×6 in","Card",549],
  [7,3,"Fridge Photo Calendar","5×7 in","Magnet",449],
  [7,4,"Brass Clip Calendar","4×6 in","Cotton paper",749],
  [8,1,"Travel Journal Book","12×8 in","Hardcover",1599],
  [8,2,"Baby Days Photo Book","8×8 in","Softcover",1099],
  [8,3,"Mini Pet Book","5×5 in","Softcover",599],
  [8,4,"Graduation Yearbook","8×10 in","Hardcover",1899],
  [9,2,"Heart Photo Keyring","2×2 in","Metal",299],
  [9,3,"Photo Night Light","6×8 in","Acrylic",1199],
  [9,4,"Photo Jigsaw Puzzle","10×8 in","Board",749],
];

const products = [...originals];
for (const [group, photo, name, size, material, price] of additions) {
  const collection = collections[group];
  if (!collection) throw new Error("Unknown preview collection");
  const [category, title, templateStyle] = collection;
  const slug = name.toLowerCase().replaceAll(" ", "-");
  const dimensions = /^(\d+)×(\d+) in$/.exec(size);
  products.push({
    slug, name, category, images: [`catalog-${group}-${photo}`],
    subtitle: size + " · " + material,
    description: `Personalise the ${name} with your favourite photograph. ${material} · ${size}.`,
    tags: [templateStyle, title.toLowerCase(), ...(group === 5 ? ["print"] : [])],
    customisable: true,
    customConfig: { templateStyle, requiresPhoto: true, printAreaLabel: "Photo area" },
    variants: [{
      sku: "MEM-" + slug.toUpperCase(), label: size + " · " + material,
      size, material, colour: "Natural", colourHex: "#E8DED2",
      priceMinor: price * 100, onHand: 10,
      printWidthPx: Number(dimensions?.[1] ?? 8) * 150,
      printHeightPx: Number(dimensions?.[2] ?? 8) * 150,
    }],
  });
}
// Supplied design examples. Commercial specifications are preview fixtures.
const customFrames = [
  ["doomsday-figure-frame","Doomsday Figure Frame","A black shadow box pairs two miniature figures with an Avengers portrait.",1899,8,10,"Black"],
  ["marvel-comic-frame","Marvel Comic Frame","A landscape frame with bold character portraits against a monochrome comic strip.",1299,10,8,"Black"],
  ["red-thread-natural-frame","Red Thread Natural Frame","A looping red heart connects two childhood photos in a light wood-tone frame.",1199,8,10,"Natural"],
  ["red-thread-black-frame","Red Thread Black Frame","Two black-and-white childhood portraits joined by a red thread heart in a black frame.",1199,8,10,"Black"],
  ["rose-bouquet-frame","Rose Bouquet Frame","A ribbon-tied bouquet of dried roses sits alongside a photo, a date and a personal note.",1699,8,10,"Black"],
] as const;
for (const [slug, name, description, price, width, height, colour] of customFrames) {
  const size = width + "×" + height + " in";
  products.push({
    trending: slug === "red-thread-black-frame",
    slug, name, description, category: "photo-frames", images: ["catalog-" + slug],
    subtitle: "Customised frame · " + colour, tags: ["frame", "customised", "gift", colour],
    customisable: true,
    customConfig: { templateStyle: "frame", requiresPhoto: true, printAreaLabel: "Photo area" },
    variants: [{
      sku: "MEM-" + slug.toUpperCase(), label: size + " · " + colour, size, material: "Wood",
      colour, colourHex: colour === "Black" ? "#171717" : "#E8DED2",
      priceMinor: price * 100, onHand: 10, printWidthPx: width * 150, printHeightPx: height * 150,
    }],
  });
}
const categories = collections.map(([slug, title], i) =>
  [slug, title, "Personalise your " + title.toLowerCase() + ".", "catalog-" + i + "-5"] as const);
const assets = [
  ...products.map(p => {
    const widths = customFrames.some(([slug]) => slug === p.slug) ? [240,480,960] : [240,480];
    const size = widths[widths.length - 1]!;
    return [p.images[0]!, p.name, size, size, widths] as const;
  }),
  ...categories.map(([,name,,stem]) => [stem, name, 480, 480, [240,480]] as const),
];

async function seed() {
  if (process.env.NODE_ENV === "production" || process.env.MEMENTO_SHOW_FIXTURES !== "true") {
    throw new Error("Catalogue fixtures require MEMENTO_SHOW_FIXTURES=true and a non-production environment.");
  }

  await db.$transaction(
    async (tx) => {
      const assetMap = new Map<string, string>();
      for (const [stem, alt, width, height, variantWidths] of assets) {
        const asset = await tx.mediaAsset.upsert({
          where: { stem },
          update: {},
          create: { stem, alt, width, height, variantWidths: [...variantWidths], rightsCleared: true, fixture: true },
        });
        assetMap.set(stem, asset.id);
      }

      const categoryMap = new Map<string, string>();
      for (const [position, [slug, name, description, coverStem]] of categories.entries()) {
        const existing = await tx.productCategory.findUnique({ where: { slug } });
        if (existing && !existing.fixture) throw new Error("Preview category conflicts with live data");
        const cat = await tx.productCategory.upsert({
          where: { slug },
          update: { name, position, coverId: assetMap.get(coverStem) },
          create: {
            slug,
            name,
            description,
            position,
            status: "PUBLISHED",
            fixture: true,
            coverId: assetMap.get(coverStem) ?? null,
          },
        });
        categoryMap.set(slug, cat.id);
      }

      for (const [position, prod] of products.entries()) {
        const categoryId = categoryMap.get(prod.category);
        if (!categoryId) throw new Error(`Missing category ${prod.category}`);
        const prior = await tx.product.findUnique({ where: { slug: prod.slug }, include: { images: { where: { position: 0 }, include: { asset: true } } } });
        if (prior && !prior.fixture) throw new Error("Preview product conflicts with live data");
        if (prior && !prior.images[0]?.asset.stem.startsWith("catalog-") && prior.images[0]?.asset.fixture) {
          await tx.product.update({ where: { id: prior.id }, data: { categoryId } });
          await tx.productImage.update({ where: { id: prior.images[0].id }, data: { assetId: assetMap.get(prod.images[0]!), alt: prod.name } });
        }
        const product = await tx.product.upsert({
          where: { slug: prod.slug },
          update: prod.slug === "red-thread-black-frame" ? { trending: true } : {},
          create: {
            slug: prod.slug,
            name: prod.name,
            subtitle: prod.subtitle,
            description: prod.description,
            categoryId,
            position,
            status: "PUBLISHED",
            fixture: true,
            featured: Boolean(prod.featured),
            trending: Boolean(prod.trending),
            bestSeller: Boolean(prod.bestSeller),
            newArrival: Boolean(prod.newArrival),
            customisable: prod.customisable,
            customConfig: prod.customConfig ?? undefined,
            tags: prod.tags,
            seoTitle: `${prod.name} | THE MEMENTO`,
            seoDescription: prod.subtitle,
          },
        });

        for (const [imgPos, stem] of prod.images.entries()) {
          const assetId = assetMap.get(stem);
          if (!assetId) continue;
          const meta = assets.find((a) => a[0] === stem);
          await tx.productImage.upsert({
            where: { productId_position: { productId: product.id, position: imgPos } },
            update: {},
            create: { productId: product.id, assetId, alt: meta?.[1] ?? prod.name, position: imgPos },
          });
        }

        for (const [vPos, v] of prod.variants.entries()) {
          const variant = await tx.productVariant.upsert({
            where: { sku: v.sku },
            update: {},
            create: {
              productId: product.id,
              sku: v.sku,
              label: v.label,
              size: v.size,
              colour: v.colour,
              colourHex: v.colourHex,
              material: v.material,
              priceMinor: v.priceMinor,
              discountedPriceMinor: v.discountedPriceMinor ?? null,
              currency: "INR",
              printWidthPx: v.printWidthPx,
              printHeightPx: v.printHeightPx,
              position: vPos,
              status: "PUBLISHED",
              fixture: true,
            },
          });
          await tx.inventory.upsert({
            where: { variantId: variant.id },
            update: {},
            create: {
              variantId: variant.id,
              onHand: v.onHand,
              reserved: v.reserved ?? 0,
              reorderPoint: v.reorderPoint ?? 5,
            },
          });
        }
      }
    },
    { timeout: 30000 },
  );

  console.info("Seeded development catalogue fixtures (" + categories.length + " collections, " + products.length + " products).");
}

seed()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Could not seed catalogue.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
