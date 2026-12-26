import type { EditorialImage as ImageData } from "./content";

export function EditorialImage({ image, sizes, eager = false }: {
  image: ImageData;
  sizes: string;
  eager?: boolean;
}) {
  const widths = image.width > 1000 ? [480, 768, 1200, 1536] : [480, 768];
  const base = "/images/" + image.name;
  return (
    <img
      src={base + "-768.webp"}
      srcSet={widths.map((width) => base + "-" + width + ".webp " + width + "w").join(", ")}
      sizes={sizes}
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
    />
  );
}
