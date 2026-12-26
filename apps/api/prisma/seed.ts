import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const categories = [
  ["weddings", "Wedding", "wedding", "A couple seated beneath wedding garlands", "Quiet moments, joyful celebrations and the people who made the day yours.", "Under the marigolds"],
  ["pre-wedding", "Pre-wedding", "pre-wedding", "A couple walking through an autumn garden", "A relaxed portrait session before the wedding, shaped around a place you love.", "A walk before the wedding"],
  ["engagement", "Engagement", "engagement", "An engagement couple holding hands in warm light", "A thoughtful record of the proposal, the celebration or the two of you together.", "The first yes"],
  ["birthday", "Birthday", "birthday", "A child with family around a birthday cake", "Candid pictures of the familiar faces, small details and excitement of a birthday.", "A little celebration"],
  ["maternity", "Maternity", "maternity", "An expecting mother near a sunlit studio window", "A gentle portrait session with time for comfortable poses and quiet moments.", "Waiting for you"],
  ["baby", "Baby", "baby", "A newborn wrapped in ivory cotton and cradled by a parent", "An unhurried, parent-led session for the details of your baby's first months.", "The newest arrival"],
  ["family", "Family", "family", "Parents laughing with their child in a meadow", "An invitation to spend time together while we photograph the moments in between.", "An afternoon together"],
  ["couple", "Couple", "couple", "A couple sharing a moment on a shaded veranda", "Portraits that feel like you, whether you are marking an occasion or an ordinary day.", "In the shade"],
  ["portraits", "Portrait", "portrait", "A cream-clad subject in a softly lit portrait studio", "Considered individual portraits for a milestone, a profile or something simply personal.", "In the studio"],
  ["fashion", "Fashion", "fashion", "A model in ochre embroidery against a clay wall", "Editorial images with attention to silhouette, movement, styling and material.", "Lines and textures"],
  ["corporate", "Corporate", "corporate", "Colleagues in conversation in a modern workspace", "Natural team photography, professional portraits and workplace editorial imagery.", "At work together"],
  ["custom", "Custom photography", "custom", "Hands arranging analogue prints on a studio desk", "A flexible starting point for an event, a creative brief or a photography idea of your own.", "On the studio table"],
] as const;

async function seed() {
  if (process.env.NODE_ENV === "production" || process.env.MEMENTO_SHOW_FIXTURES !== "true") {
    throw new Error("Development fixtures require MEMENTO_SHOW_FIXTURES=true and a non-production environment.");
  }
  await db.$transaction(async (tx) => {
    for (const [position, [slug, title, stem, alt, summary, projectTitle]] of categories.entries()) {
      const height = stem === "fashion" || stem === "maternity" ? 960 : stem === "baby" ? 768 : 512;
      const cover = await tx.mediaAsset.upsert({
        where: { stem }, update: {},
        create: { stem, alt, width: 768, height, variantWidths: [480, 768], rightsCleared: true, fixture: true },
      });
      const service = await tx.photographyService.upsert({
        where: { slug }, update: {},
        create: {
          slug, title, summary, position, status: "PUBLISHED", fixture: true, coverId: cover.id,
          introduction: summary + " The session can be planned around your preferred setting, the people involved and the photographs you would like to keep.",
        },
      });
      if (!service.fixture || !cover.fixture) throw new Error("Existing approved content conflicts with a development fixture.");
      await tx.servicePackage.upsert({
        where: { serviceId_slug: { serviceId: service.id, slug: "sample-session" } }, update: {},
        create: {
          serviceId: service.id, slug: "sample-session", title: title + " session sample",
          description: "An example of how session coverage and delivered photographs may be presented.",
          durationMinutes: slug === "weddings" ? 360 : 60,
          amountMinor: slug === "weddings" ? 1200000 : null, currency: slug === "weddings" ? "INR" : null,
          features: ["Planning conversation", "Photography coverage", "Edited digital photo selection"],
          status: "PUBLISHED", fixture: true,
        },
      });
      await tx.serviceAddOn.upsert({
        where: { serviceId_slug: { serviceId: service.id, slug: "extra-coverage" } }, update: {},
        create: {
          serviceId: service.id, slug: "extra-coverage", title: "Additional coverage",
          description: "Example add-on for more time at the session or event.", status: "PUBLISHED", fixture: true,
        },
      });
      const albumSlug = slug + "-preview";
      const album = await tx.galleryAlbum.upsert({
        where: { slug: albumSlug }, update: {},
        create: {
          slug: albumSlug, title: projectTitle, description: summary,
          serviceId: service.id, position, status: "PUBLISHED", visibility: "PUBLIC", fixture: true,
          categorySlug: slug === "birthday" ? "events" : null,
        },
      });
      if (!album.fixture) throw new Error("Existing album conflicts with a development fixture.");
      await tx.galleryImage.upsert({
        where: { albumId_assetId: { albumId: album.id, assetId: cover.id } }, update: {},
        create: { albumId: album.id, assetId: cover.id, caption: projectTitle, position, status: "PUBLISHED", fixture: true },
      });
      await tx.portfolioProject.upsert({
        where: { slug: slug + "-editorial" }, update: {},
        create: {
          slug: slug + "-editorial", title: projectTitle, summary, position,
          story: "This editorial preview explores the people, light and atmosphere that can shape a " + title.toLowerCase() + " session. The imagery illustrates a photography style.",
          serviceId: service.id, coverId: cover.id, albumId: album.id, status: "PUBLISHED", fixture: true,
        },
      });
      if (slug === "birthday" && album.categorySlug === null) {
        await tx.galleryAlbum.update({ where: { id: album.id }, data: { categorySlug: "events" } });
      }
      if (slug === "custom") {
        const productAsset = await tx.mediaAsset.upsert({
          where: { stem: "frame" }, update: {},
          create: {
            stem: "frame", alt: "Warm light on a wooden photo frame", width: 768, height: 512,
            variantWidths: [480, 768], rightsCleared: true, fixture: true,
          },
        });
        const products = await tx.galleryAlbum.upsert({
          where: { slug: "product-photography-preview" }, update: {},
          create: {
            slug: "product-photography-preview", title: "Objects in afternoon light",
            description: "An editorial study of texture and materials.",
            serviceId: service.id, categorySlug: "product-photography", position: 13,
            status: "PUBLISHED", visibility: "PUBLIC", fixture: true,
          },
        });
        if (!productAsset.fixture || !products.fixture) throw new Error("Approved records conflict with product preview fixtures.");
        await tx.galleryImage.upsert({
          where: { albumId_assetId: { albumId: products.id, assetId: productAsset.id } }, update: {},
          create: { albumId: products.id, assetId: productAsset.id, caption: "The portrait frame", position: 13, status: "PUBLISHED", fixture: true },
        });
      }
      if (slug === "weddings") {
        const hero = await tx.mediaAsset.upsert({
          where: { stem: "hero" }, update: {},
          create: {
            stem: "hero", alt: "Newlyweds walking in a sandstone colonnade", width: 1536, height: 1024,
            variantWidths: [480, 768, 1200, 1536], rightsCleared: true, fixture: true,
          },
        });
        if (!hero.fixture) throw new Error("Existing cover conflicts with a development fixture.");
        await tx.galleryImage.upsert({
          where: { albumId_assetId: { albumId: album.id, assetId: hero.id } }, update: {},
          create: { albumId: album.id, assetId: hero.id, caption: "A quiet walk after the ceremony", position: 12, status: "PUBLISHED", fixture: true },
        });
      }
    }

    await tx.aboutContent.upsert({
      where: { key: "about" }, update: {},
      create: {
        key: "about", heading: "Make a moment last.",
        story: "THE MEMENTO is a B2World project bringing photography and personalised keepsakes together. The idea is simple: a photograph can be a record of a day, a portrait of someone you love, or the beginning of something you can hold.",
        studio: "The studio preview brings together wedding, family and portrait photography alongside editorial and custom work. Studio hours, location and contact information are pending approved publication.",
        team: [], status: "PUBLISHED", fixture: true,
      },
    });
  }, { timeout: 30000 });
  console.info("Seeded Phase 02 development photography fixtures.");
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Could not seed fixtures.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
