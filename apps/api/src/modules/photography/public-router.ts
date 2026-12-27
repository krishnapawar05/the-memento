import { type Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { found } from "../../http/errors.js";
import { galleryCategoryTitle } from "./gallery-categories.js";

export const photographyPublic = Router();
export const slug = z.string().min(1).max(90).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const pagination = z.object({
  category: slug.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9),
});
const publicStatus = "PUBLISHED" as const;
const includeFixtures = process.env.NODE_ENV !== "production" && process.env.MEMENTO_SHOW_FIXTURES === "true";
const source = includeFixtures ? {} : { fixture: false };
const release = { ...source, status: publicStatus };
const media = { ...source, rightsCleared: true } satisfies Prisma.MediaAssetWhereInput;
const serviceWhere = { ...release, cover: media } satisfies Prisma.PhotographyServiceWhereInput;
const albumWhere = { ...release, visibility: "PUBLIC", service: serviceWhere } satisfies Prisma.GalleryAlbumWhereInput;
const projectWhere = { ...release, cover: media, service: serviceWhere } satisfies Prisma.PortfolioProjectWhereInput;
const imageWhere = { ...release, asset: media, album: albumWhere } satisfies Prisma.GalleryImageWhereInput;
const videoWhere = { ...release, rightsCleared: true, album: albumWhere } satisfies Prisma.GalleryVideoWhereInput;
const order = [{ position: "asc" }, { id: "asc" }] satisfies Array<{ position?: "asc"; id?: "asc" }>;

const imageAsset = { stem: true, alt: true, width: true, height: true, variantWidths: true } satisfies Prisma.MediaAssetSelect;
const category = { slug: true, title: true } satisfies Prisma.PhotographyServiceSelect;
const serviceCard = { slug: true, title: true, summary: true, fixture: true, cover: { select: imageAsset } } satisfies Prisma.PhotographyServiceSelect;
const projectCard = {
  slug: true, title: true, summary: true, fixture: true,
  cover: { select: imageAsset }, service: { select: category },
} satisfies Prisma.PortfolioProjectSelect;
const albumCard = {
  slug: true, title: true, description: true, fixture: true, service: { select: category },
} satisfies Prisma.GalleryAlbumSelect;
const publicImage = {
  id: true, caption: true, fixture: true, asset: { select: imageAsset }, album: { select: { slug: true, title: true } },
} satisfies Prisma.GalleryImageSelect;
const publicVideo = { id: true, title: true, source: true, captions: true, fixture: true } satisfies Prisma.GalleryVideoSelect;
const galleryQuery = pagination.extend({ album: slug.optional() });

function pageResult<T>(items: T[], page: number, limit: number) {
  return { items: items.slice(0, limit), nextPage: items.length > limit ? page + 1 : null };
}

photographyPublic.get("/services", async (_request, response) => {
  const items = await db.photographyService.findMany({
    where: serviceWhere, orderBy: order,
    select: {
      ...serviceCard,
      packages: {
        where: release, orderBy: order,
        select: { slug: true, title: true, amountMinor: true, currency: true, fixture: true },
      },
    },
  });
  response.json({ items });
});

photographyPublic.get("/services/:slug", async (request, response) => {
  const name = slug.parse(request.params.slug);
  const service = found(await db.photographyService.findFirst({
    where: { ...serviceWhere, slug: name },
    select: {
      ...serviceCard,
      introduction: true,
      packages: {
        where: release, orderBy: order,
        select: { slug: true, title: true, description: true, durationMinutes: true, amountMinor: true, currency: true, features: true, fixture: true },
      },
      addOns: {
        where: release, orderBy: order,
        select: { slug: true, title: true, description: true, amountMinor: true, currency: true, fixture: true },
      },
      projects: { where: projectWhere, orderBy: order, take: 6, select: projectCard },
      reviews: {
        where: { approvedAt: { not: null }, hidden: false }, take: 12,
        orderBy: [{ approvedAt: "desc" }, { id: "asc" }],
        select: { id: true, rating: true, quote: true, attribution: true },
      },
    },
  }), "This service could not be found.");
  response.json(service);
});

photographyPublic.get("/portfolio", async (request, response) => {
  const { category: filter, page, limit } = pagination.parse(request.query);
  const [items, categories] = await Promise.all([
    db.portfolioProject.findMany({
      where: { ...projectWhere, ...(filter ? { service: { ...serviceWhere, slug: filter } } : {}) },
      orderBy: order, skip: (page - 1) * limit, take: limit + 1, select: projectCard,
    }),
    db.photographyService.findMany({ where: { ...serviceWhere, projects: { some: projectWhere } }, orderBy: order, select: category }),
  ]);
  response.json({ ...pageResult(items, page, limit), categories });
});

photographyPublic.get("/portfolio/:slug", async (request, response) => {
  const project = found(await db.portfolioProject.findFirst({
    where: { ...projectWhere, slug: slug.parse(request.params.slug) },
    select: { ...projectCard, story: true, albumId: true },
  }), "This portfolio project could not be found.");
  const { albumId, ...detail } = project;
  const album = albumId ? await db.galleryAlbum.findFirst({
    where: { ...albumWhere, id: albumId },
    select: { ...albumCard, images: { where: imageWhere, select: publicImage, orderBy: order, take: 6 } },
  }) : null;
  response.json({ ...detail, album });
});

photographyPublic.get("/galleries", async (request, response) => {
  const { category: filter, album: albumSlug, page, limit } = galleryQuery.parse(request.query);
  const album = albumSlug ? found(await db.galleryAlbum.findFirst({
    where: { ...albumWhere, slug: albumSlug }, select: albumCard,
  }), "This gallery could not be found.") : null;
  const scopedAlbum = {
    ...albumWhere,
    ...(albumSlug ? { slug: albumSlug } : {}),
    ...(filter ? { OR: [{ categorySlug: filter }, { categorySlug: null, service: { ...serviceWhere, slug: filter } }] } : {}),
  };
  const [items, categoryAlbums, videos] = await Promise.all([
    db.galleryImage.findMany({
      where: { ...imageWhere, album: scopedAlbum }, orderBy: order,
      skip: (page - 1) * limit, take: limit + 1, select: publicImage,
    }),
    !album ? db.galleryAlbum.findMany({
      where: { ...albumWhere, OR: [{ images: { some: imageWhere } }, { videos: { some: videoWhere } }] },
      orderBy: order, distinct: ["categorySlug", "serviceId"],
      select: { categorySlug: true, service: { select: category } },
    }) : [],
    page === 1 ? db.galleryVideo.findMany({
      where: { ...videoWhere, album: scopedAlbum }, orderBy: order, take: 12, select: publicVideo,
    }) : [],
  ]);
  const categories = [...new Map(categoryAlbums.map(({ categorySlug, service }) => {
    const item = categorySlug ? { slug: categorySlug, title: galleryCategoryTitle(categorySlug) ?? service.title } : service;
    return [item.slug, item] as const;
  })).values()];
  response.json({ ...pageResult(items, page, limit), categories, album, videos });
});

photographyPublic.get("/gallery-images/:id", async (request, response) => {
  const image = found(await db.galleryImage.findFirst({
    where: { ...imageWhere, id: z.string().uuid().parse(request.params.id) }, select: publicImage,
  }), "This photograph is unavailable.");
  response.json(image);
});

photographyPublic.get("/content/about", async (_request, response) => {
  const about = found(await db.aboutContent.findFirst({
    where: { ...release, key: "about" },
    select: { heading: true, story: true, studio: true, team: true, fixture: true },
  }), "Studio information is pending publication.");
  response.json(about);
});
