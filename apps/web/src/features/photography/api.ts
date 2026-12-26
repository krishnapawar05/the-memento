import { useEffect, useState } from "react";

export type Asset = { stem: string; alt: string; width: number; height: number; variantWidths: number[] };
export type Category = { slug: string; title: string };
export type Service = Category & { summary: string; fixture: boolean; cover: Asset };
export type Project = Service & { service: Category };
export type Price = { amountMinor: number | null; currency: string | null };
export type AddOn = Price & { slug: string; title: string; description: string; fixture: boolean };
export type PhotoPackage = AddOn & { durationMinutes: number | null; features: string[] };
export type ServiceDetail = Service & {
  introduction: string;
  packages: PhotoPackage[];
  addOns: AddOn[];
  projects: Project[];
  reviews: Array<{ id: string; rating: number; quote: string; attribution: string }>;
};
export type Photo = { id: string; caption: string; fixture: boolean; asset: Asset; album: Category };
export type Album = Category & { description: string; fixture: boolean; service: Category };
export type Video = { id: string; title: string; source: string; captions: string; fixture: boolean };
export type ProjectDetail = Project & { story: string; album: (Album & { images: Photo[] }) | null };
export type Page<T> = { items: T[]; nextPage: number | null; categories: Category[] };
export type Gallery = Page<Photo> & { album: Album | null; videos: Video[] };
export type About = { heading: string; story: string; studio: string; fixture: boolean; team: Array<{ name: string; role: string; bio: string }> };

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function getPublic<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch("/api/v1" + path, { signal });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new ApiError(response.status, payload?.error?.message ?? "The photography content could not be loaded.");
  }
  return response.json() as Promise<T>;
}

type Resource<T> = { path: string; data?: T; error?: Error };
export function usePublic<T>(path: string) {
  const [value, setValue] = useState<Resource<T>>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    getPublic<T>(path, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setValue({ path, data }); },
      (error: unknown) => {
        if (!controller.signal.aborted) setValue({ path, error: error instanceof Error ? error : new Error("Unable to load content.") });
      },
    );
    return () => controller.abort();
  }, [path, attempt]);
  return {
    lastData: value?.data,
    data: value?.path === path ? value.data : undefined,
    error: value?.path === path ? value.error : undefined,
    retry() { setValue(undefined); setAttempt((count) => count + 1); },
  };
}
