/**
 * Material library.
 *
 * The board surfaces come from the photographic textures in `src/assets`, so
 * the wood, grass, stone and water are real materials rather than painted
 * approximations. The piece insignia, the legend badges and the board
 * numerals are still drawn into 2D canvases at boot, because those are
 * graphics rather than surfaces.
 *
 * The library is created once per session and shared by all meshes, so the
 * board renders with a small number of programs and draw-call groups.
 */

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RANKS } from "../engine.js";
import {
  legendIconCanvas,
  moveMarkerCanvas,
  numeralCanvas,
  rankDecalCanvas,
  soldierCanvas,
} from "./textures.js";

function texture(canvas, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const map = new THREE.CanvasTexture(canvas);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (repeat) map.repeat.set(repeat[0], repeat[1]);
  return map;
}

export function createMaterialLibrary(renderer, photos) {
  const disposables = [];
  const track = (item) => {
    disposables.push(item);
    return item;
  };

  // Image-based lighting gives the plastic pieces their studio sheen.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose?.();
  pmrem.dispose();
  track(environment);

  /* ------------------------------------------------------------- wood -- */

  // The frame and the table are the same species of oak, one freshly
  // finished and one old and dark, so the board reads as a set piece on a
  // table rather than two unrelated surfaces.
  const boardWoodMap = track(photos.boardWoodMap);
  const boardWoodNormal = track(photos.boardWoodNormalMap);
  const boardWoodRough = track(photos.boardWoodRoughMap);

  const floorWoodMap = track(photos.tableWoodMap);
  const floorWoodNormal = track(photos.tableWoodNormalMap);

  /* ------------------------------------------------------------ grass -- */

  const grassMap = track(photos.grassMap);
  const grassNormal = track(photos.grassNormalMap);

  /* ----------------------------------------------------------- stone -- */

  const stoneMap = track(photos.stoneMap);
  const stoneNormal = track(photos.stoneNormalMap);

  /* -------------------------------------------------------- pool bed -- */

  const poolBedMap = track(photos.poolFloorMap);
  const poolBedNormal = track(photos.poolFloorNormalMap);

  /* ----------------------------------------------------------- water -- */

  const waterMap = track(photos.waterMap);
  const waterNormal = track(photos.waterNormalMap);
  // The ripple map covers the lake once. Tiling it would put a visible grid
  // on the surface at grazing angles.
  waterNormal.repeat.set(1, 1);

  // A soft, slow swell drifts under the fine ripple. One map sliding on its
  // own reads as a moving texture; two crossing layers read as moving water.
  const waterNormalFine = track(photos.waterSwellMap);
  waterNormalFine.repeat.set(1, 1);

  /* -------------------------------------------------------- materials -- */

  const materials = {
    boardWood: track(
      new THREE.MeshStandardMaterial({
        map: boardWoodMap,
        normalMap: boardWoodNormal,
        roughnessMap: boardWoodRough,
        roughness: 0.62,
        metalness: 0.02,
        envMapIntensity: 0.4,
      }),
    ),
    // The table the board stands on is the same oak as the frame, a good deal
    // darker so the board still reads as the brightest thing in the room.
    tableWood: track(
      new THREE.MeshStandardMaterial({
        map: boardWoodMap,
        normalMap: boardWoodNormal,
        roughnessMap: boardWoodRough,
        color: 0x6b5136,
        roughness: 0.7,
        metalness: 0.02,
        envMapIntensity: 0.26,
      }),
    ),
    // The floor of the room. Old dark planks, a good deal deeper in tone
    // than the table so the board stays the brightest surface.
    floorWood: track(
      new THREE.MeshStandardMaterial({
        map: floorWoodMap,
        normalMap: floorWoodNormal,
        color: 0xa8916f,
        roughness: 0.82,
        metalness: 0.02,
        envMapIntensity: 0.18,
      }),
    ),
    // The walls and ceiling of the room, seen from the inside.
    wall: track(
      new THREE.MeshStandardMaterial({
        color: 0x4e4136,
        roughness: 0.96,
        metalness: 0,
        envMapIntensity: 0.16,
        side: THREE.BackSide,
      }),
    ),
    grass: track(
      new THREE.MeshStandardMaterial({
        map: grassMap,
        normalMap: grassNormal,
        // The blades are the whole point of the photograph, so the normal map
        // is pushed well past unity to catch the light.
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughness: 0.94,
        metalness: 0,
        envMapIntensity: 0.45,
      }),
    ),
    water: track(
      new THREE.MeshPhysicalMaterial({
        map: waterMap,
        normalMap: waterNormal,
        // The ripple map is what makes the surface move, so it is scaled up
        // until the waves are legible from the home camera.
        normalScale: new THREE.Vector2(0.85, 0.85),
        // The clearcoat carries the second, finer ripple. It is the glossy
        // skin on the water, and it drifts against the deeper waves.
        clearcoatNormalMap: waterNormalFine,
        clearcoatNormalScale: new THREE.Vector2(0.35, 0.35),
        // A water surface at a grazing angle is all highlight, so the
        // specular response is kept broad. A tight one sparkles and
        // shimmers as the camera moves.
        roughness: 0.22,
        metalness: 0,
        // The water is a thin transparent skin over the pool bed. Plain
        // alpha transparency is used rather than transmission: refraction
        // washes out to white when the surface is seen at a grazing angle,
        // and a lake seen from a low camera angle is most of the board.
        transparent: true,
        opacity: 0.8,
        ior: 1.33,
        // The glossy skin is kept mild. A mirror-bright clearcoat blows out
        // to white where the lake is seen at a grazing angle, and a lake seen
        // from a low camera is most of the board.
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        envMapIntensity: 0.4,
      }),
    ),
    poolBed: track(
      new THREE.MeshStandardMaterial({
        map: poolBedMap,
        normalMap: poolBedNormal,
        // The bed is seen through the water, so it is darkened and cooled.
        // At full brightness the pale river stones read as a snow patch
        // rather than the bottom of a pool.
        color: 0x4c6f74,
        roughness: 0.86,
        metalness: 0,
        envMapIntensity: 0.3,
      }),
    ),
    stone: track(
      new THREE.MeshStandardMaterial({
        map: stoneMap,
        normalMap: stoneNormal,
        roughness: 0.88,
        metalness: 0.02,
        envMapIntensity: 0.5,
      }),
    ),
    pieceRed: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xc0392f,
        roughness: 0.34,
        metalness: 0.03,
        clearcoat: 0.65,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.05,
      }),
    ),
    pieceBlue: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x2f6fd0,
        roughness: 0.34,
        metalness: 0.03,
        clearcoat: 0.65,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.05,
      }),
    ),
    // The legal-move and target markers are drawn as corner brackets, so
    // they read as precise marks rather than flat slabs of colour over the
    // grass.
    highlightMove: track(
      new THREE.MeshBasicMaterial({
        map: track(texture(moveMarkerCanvas({ variant: "move" }))),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
    highlightTarget: track(
      new THREE.MeshBasicMaterial({
        map: track(texture(moveMarkerCanvas({ variant: "target" }))),
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
    highlightSelected: track(
      new THREE.MeshBasicMaterial({
        color: 0xfff36a,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
    // The arrow is drawn as geometry: a bright gold fill inside a dark rim,
    // so it stays readable over grass, stone, water and bare wood alike.
    arrowFill: track(
      new THREE.MeshBasicMaterial({
        color: 0xffd76a,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    ),
    arrowRim: track(
      new THREE.MeshBasicMaterial({
        color: 0x2a1b06,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    ),
    selectionRing: track(
      new THREE.MeshBasicMaterial({
        color: 0xfff36a,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
  };

  // White rank decals are shared by both armies and keyed by rank key.
  const decalMaterials = new Map();
  for (const [key, rank] of Object.entries(RANKS)) {
    const map = track(texture(rankDecalCanvas(rank.short, { size: 256 }), { aniso: 4 }));
    decalMaterials.set(
      key,
      track(
        new THREE.MeshStandardMaterial({
          map,
          transparent: true,
          roughness: 0.42,
          metalness: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      ),
    );
  }

  // Flat sprites for the board rails and the legend badges. The same canvases
  // are handed to the DOM HUD so the panel glyphs match the 3D decals.
  const iconCanvases = {
    soldierRed: soldierCanvas({ size: 256, color: "#e23b33" }),
    soldierBlue: soldierCanvas({ size: 256, color: "#5aa2ff", flip: true }),
    bombRed: legendIconCanvas("bomb", { size: 96, color: "#e8453b" }),
    bombBlue: legendIconCanvas("bomb", { size: 96, color: "#5aa2ff" }),
    flagRed: legendIconCanvas("flag", { size: 96, color: "#e8453b" }),
    flagBlue: legendIconCanvas("flag", { size: 96, color: "#5aa2ff" }),
  };
  const legendCanvases = {};
  for (const rank of [
    "marshal", "general", "colonel", "major", "captain", "lieutenant",
    "sergeant", "miner", "scout", "spy", "bomb", "flag",
  ]) {
    legendCanvases[rank] = legendIconCanvas(rank, { size: 96 });
  }

  const spriteMaterials = new Map();
  function spriteMaterial(key, canvas) {
    if (spriteMaterials.has(key)) return spriteMaterials.get(key);
    const map = track(texture(canvas, { aniso: 4 }));
    const material = track(
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    spriteMaterials.set(key, material);
    return material;
  }

  const numerals = {
    column: (text) => spriteMaterial(`col-${text}`, numeralCanvas(text, { size: 128 })),
    row: (text) => spriteMaterial(`row-${text}`, numeralCanvas(text, { size: 128 })),
  };

  const legendIcons = {
    get: (rank) => spriteMaterial(`legend-${rank}`, legendCanvases[rank]),
  };

  const soldiers = {
    red: spriteMaterial("soldier-red", iconCanvases.soldierRed),
    blue: spriteMaterial("soldier-blue", iconCanvases.soldierBlue),
  };

  const textures = { waterMap, waterNormal, waterNormalFine, grassMap };

  return {
    environment,
    materials,
    decalMaterials,
    numerals,
    legendIcons,
    soldiers,
    textures,
    /** Raw canvases the DOM HUD turns into CSS background images. */
    icons: { ...iconCanvases, legend: legendCanvases },
    dispose() {
      for (const item of disposables) item.dispose?.();
      disposables.length = 0;
    },
  };
}
