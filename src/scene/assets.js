/**
 * Board photo textures.
 *
 * The board surfaces are photographic: the frame and table are real wood, the
 * field is a real lawn, the lakes have a real bed, and the water carries a
 * real ripple normal map. The images are CC0 and live in `src/assets`, so the
 * game still runs from its own folder with no network access.
 *
 * Vite serves the imports below as hashed URLs, which keeps the images out of
 * the JavaScript bundle and lets the browser cache them separately.
 */

import * as THREE from "three";

import boardWoodUrl from "../assets/board_wood.jpg";
import boardWoodNormalUrl from "../assets/board_wood_normal.jpg";
import boardWoodRoughUrl from "../assets/board_wood_rough.jpg";
import tableWoodUrl from "../assets/table_wood.jpg";
import tableWoodNormalUrl from "../assets/table_wood_normal.jpg";
import grassUrl from "../assets/grass_field.jpg";
import grassNormalUrl from "../assets/grass_field_normal.jpg";
import poolFloorUrl from "../assets/pool_floor.jpg";
import poolFloorNormalUrl from "../assets/pool_floor_normal.jpg";
import stoneUrl from "../assets/stone.jpg";
import stoneNormalUrl from "../assets/stone_normal.jpg";
import waterColorUrl from "../assets/water_color.jpg";
import waterNormalUrl from "../assets/water_normal.jpg";
import waterSwellUrl from "../assets/water_swell.jpg";

/**
 * Load every board texture at once and hand back finished Three textures.
 *
 * Colour maps are tagged sRGB so the renderer treats them as colour rather
 * than as data; normal and roughness maps stay linear or the lighting goes
 * wrong.
 */
export async function loadBoardTextures(renderer) {
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const load = (url, { srgb = false, wrap = THREE.RepeatWrapping } = {}) =>
    new Promise((resolve, reject) => {
      loader.load(
        url,
        (texture) => {
          if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = anisotropy;
          texture.wrapS = texture.wrapT = wrap;
          resolve(texture);
        },
        undefined,
        () => reject(new Error(`Could not load board texture: ${url}`)),
      );
    });

  const [
    boardWoodMap,
    boardWoodNormalMap,
    boardWoodRoughMap,
    tableWoodMap,
    tableWoodNormalMap,
    grassMap,
    grassNormalMap,
    poolFloorMap,
    poolFloorNormalMap,
    stoneMap,
    stoneNormalMap,
    waterMap,
    waterNormalMap,
    waterSwellMap,
  ] = await Promise.all([
    load(boardWoodUrl, { srgb: true }),
    load(boardWoodNormalUrl),
    load(boardWoodRoughUrl),
    load(tableWoodUrl, { srgb: true }),
    load(tableWoodNormalUrl),
    // The field is baked square by square, so it is used exactly as it is.
    load(grassUrl, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    load(grassNormalUrl, { wrap: THREE.ClampToEdgeWrapping }),
    load(poolFloorUrl, { srgb: true }),
    load(poolFloorNormalUrl),
    load(stoneUrl, { srgb: true }),
    load(stoneNormalUrl),
    load(waterColorUrl, { srgb: true }),
    load(waterNormalUrl),
    load(waterSwellUrl),
  ]);

  return {
    boardWoodMap,
    boardWoodNormalMap,
    boardWoodRoughMap,
    tableWoodMap,
    tableWoodNormalMap,
    grassMap,
    grassNormalMap,
    poolFloorMap,
    poolFloorNormalMap,
    stoneMap,
    stoneNormalMap,
    waterMap,
    waterNormalMap,
    waterSwellMap,
  };
}
