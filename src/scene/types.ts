export interface SceneBook {
  id: string;
  title: string;
  subtitle?: string;
  coverUrl?: string;
  accent?: string;
  material?: "cloth" | "leather" | "paper";
  navigable?: boolean;
}

export type LibrarySceneTheme = "light" | "dark";

export interface LibrarySceneAssetUrls {
  shelfModel: string;
  hardcoverModel: string;
  paperbackModel: string;
  woodColor: string;
  woodNormal: string;
  woodRoughness: string;
  woodAo: string;
  paperColor: string;
  clothNormal: string;
  clothRoughness: string;
  clothAo: string;
  leatherNormal: string;
  leatherRoughness: string;
  leatherAo: string;
  environment: string;
}

export const VISUAL_PROTOTYPE_ASSETS: LibrarySceneAssetUrls = {
  shelfModel: "/assets-source/models/shelf-oak-v1.glb",
  hardcoverModel: "/assets-source/models/hardcover-cloth-v1.glb",
  paperbackModel: "/assets-source/models/paperback-v1.glb",
  woodColor: "/assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_diff_1k_grade.webp",
  woodNormal: "/assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_nor_gl_1k.jpg",
  woodRoughness: "/assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_rough_1k.jpg",
  woodAo: "/assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_ao_1k.jpg",
  paperColor: "/assets-source/materials/book_pattern/runtime/book_pattern_page_1k.jpg",
  clothNormal: "/assets-source/materials/book_pattern/runtime/book_pattern_nor_gl_1k.jpg",
  clothRoughness: "/assets-source/materials/book_pattern/runtime/book_pattern_rough_1k.jpg",
  clothAo: "/assets-source/materials/book_pattern/runtime/book_pattern_ao_1k.jpg",
  leatherNormal: "/assets-source/materials/brown_leather/runtime/brown_leather_nor_gl_1k.jpg",
  leatherRoughness: "/assets-source/materials/brown_leather/runtime/brown_leather_rough_1k.jpg",
  leatherAo: "/assets-source/materials/brown_leather/runtime/brown_leather_ao_1k.jpg",
  environment: "/assets-source/environment/brown_photostudio_04/runtime/brown_photostudio_04_1k.hdr",
};
