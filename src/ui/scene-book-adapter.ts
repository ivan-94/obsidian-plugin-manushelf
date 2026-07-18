import type { CatalogBook } from "../catalog/discovery";
import type { SceneBook } from "../scene/types";

export function toSceneBook(book: CatalogBook): SceneBook {
  const manifestMaterial = book.appearance?.material;
  return {
    id: book.id,
    title: book.title,
    subtitle: book.subtitle ?? (book.authors.length > 0 ? book.authors.join(" · ") : undefined),
    coverUrl: book.coverUrl,
    accent: book.appearance?.accent,
    material: manifestMaterial === "leather" || manifestMaterial === "paper"
      ? manifestMaterial
      : "cloth",
    navigable: book.navigable,
  };
}
