import environment from "../../assets-source/environment/brown_photostudio_04/runtime/brown_photostudio_04_1k.hdr";
import leatherAo from "../../assets-source/materials/brown_leather/runtime/brown_leather_ao_1k.jpg";
import leatherNormal from "../../assets-source/materials/brown_leather/runtime/brown_leather_nor_gl_1k.jpg";
import leatherRoughness from "../../assets-source/materials/brown_leather/runtime/brown_leather_rough_1k.jpg";
import clothAo from "../../assets-source/materials/book_pattern/runtime/book_pattern_ao_1k.jpg";
import clothNormal from "../../assets-source/materials/book_pattern/runtime/book_pattern_nor_gl_1k.jpg";
import paperColor from "../../assets-source/materials/book_pattern/runtime/book_pattern_page_1k.jpg";
import clothRoughness from "../../assets-source/materials/book_pattern/runtime/book_pattern_rough_1k.jpg";
import woodAo from "../../assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_ao_1k.jpg";
import woodColor from "../../assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_diff_1k_grade.webp";
import woodNormal from "../../assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_nor_gl_1k.jpg";
import woodRoughness from "../../assets-source/materials/oak_veneer_01/runtime/oak_veneer_01_rough_1k.jpg";
import hardcoverModel from "../../assets-source/models/hardcover-cloth-v1.glb";
import paperbackModel from "../../assets-source/models/paperback-v1.glb";
import shelfModel from "../../assets-source/models/shelf-oak-v1.glb";

import type { LibrarySceneAssetUrls } from "./types";

// Obsidian community plugins conventionally ship only main.js, manifest.json,
// and styles.css. Esbuild converts these imports to data URLs, keeping the
// physically based scene self-contained without runtime network access.
export const EMBEDDED_SCENE_ASSETS: LibrarySceneAssetUrls = {
  shelfModel,
  hardcoverModel,
  paperbackModel,
  woodColor,
  woodNormal,
  woodRoughness,
  woodAo,
  paperColor,
  clothNormal,
  clothRoughness,
  clothAo,
  leatherNormal,
  leatherRoughness,
  leatherAo,
  environment,
};
