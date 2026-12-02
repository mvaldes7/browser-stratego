/**
 * Material library.
 *
 * Every material is derived from the procedural canvases in `textures.js`.
 * The library is created once per session and shared by all meshes, so the
 * board renders with a small number of programs and draw-call groups.
 */

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RANKS } from "../engine.js";
import {
  grassCanvas,
  legendIconCanvas,
  moveArrowCanvas,
  normalMapFromHeight,
  numeralCanvas,
  rankDecalCanvas,
  soldierCanvas,
  stoneCanvas,
  waterCanvas,
  waterHeight,
  woodCanvas,
} from "./textures.js";

function texture(canvas, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const map = new THREE.CanvasTexture(canvas);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (repeat) map.repeat.set(repeat[0], repeat[1]);
  return map;
}

export function createMaterialLibrary(renderer) {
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

  const boardWoodCanvas = woodCanvas({
    size: 512,
    rings: 4,
    dark: "#1c0a04",
    mid: "#48200e",
    light: "#7a3d18",
    seed: 11,
  });
  const boardWoodMap = track(texture(boardWoodCanvas));
  const boardWoodNormal = track(
    texture(normalMapFromHeight(heightFromCanvas(boardWoodCanvas), 512, 0.22), { srgb: false }),
  );

  const tableWoodCanvas = woodCanvas({
    size: 512,
    rings: 3,
    dark: "#0d0703",
    mid: "#1c1007",
    light: "#2c190c",
    seed: 23,
    vertical: true,
  });
  const tableWoodMap = track(texture(tableWoodCanvas));
  const tableWoodNormal = track(
    texture(normalMapFromHeight(heightFromCanvas(tableWoodCanvas), 512, 0.18), { srgb: false }),
  );

  /* ------------------------------------------------------------ grass -- */

  const grassMap = track(texture(grassCanvas({ size: 1024, cells: 10 })));
  const grassNormal = track(
    texture(normalMapFromHeight(grassHeightField(1024), 1024, 1.1), { srgb: false }),
  );

  /* ----------------------------------------------------------- water -- */

  const waterMap = track(texture(waterCanvas({ size: 512 })));
  waterMap.wrapS = waterMap.wrapT = THREE.RepeatWrapping;
  const waterNormal = track(
    texture(normalMapFromHeight(waterHeight(256), 256, 2.2), { srgb: false, repeat: [2, 2] }),
  );

  /* ----------------------------------------------------------- stone -- */

  const stoneMap = track(texture(stoneCanvas({ size: 512 })));

  /* ------------------------------------------------------- move arrow -- */

  const moveArrowMap = track(texture(moveArrowCanvas()));

  /* -------------------------------------------------------- materials -- */

  const materials = {
    boardWood: track(
      new THREE.MeshStandardMaterial({
        map: boardWoodMap,
        normalMap: boardWoodNormal,
        roughness: 0.76,
        metalness: 0.02,
        envMapIntensity: 0.35,
      }),
    ),
    tableWood: track(
      new THREE.MeshStandardMaterial({
        map: tableWoodMap,
        normalMap: tableWoodNormal,
        roughness: 0.68,
        metalness: 0.02,
        envMapIntensity: 0.35,
      }),
    ),
    grass: track(
      new THREE.MeshStandardMaterial({
        map: grassMap,
        normalMap: grassNormal,
        roughness: 0.94,
        metalness: 0,
        envMapIntensity: 0.5,
      }),
    ),
    water: track(
      new THREE.MeshStandardMaterial({
        map: waterMap,
        normalMap: waterNormal,
        roughness: 0.1,
        metalness: 0.15,
        transparent: true,
        opacity: 0.94,
        envMapIntensity: 1.35,
      }),
    ),
    stone: track(
      new THREE.MeshStandardMaterial({
        map: stoneMap,
        roughness: 0.86,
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
    highlightMove: track(
      new THREE.MeshBasicMaterial({
        color: 0x9bea45,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
    highlightTarget: track(
      new THREE.MeshBasicMaterial({
        color: 0xff6a3d,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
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
    moveArrow: track(
      new THREE.MeshBasicMaterial({
        map: moveArrowMap,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        side: THREE.DoubleSide,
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

  const textures = { waterMap, grassMap };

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

/** Cheap luminance-derived height field for a painted canvas. */
function heightFromCanvas(canvas) {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  const data = ctx.getImageData(0, 0, size, canvas.height).data;
  const height = new Float32Array(size * canvas.height);
  for (let i = 0; i < height.length; i += 1) {
    const o = i * 4;
    height[i] = (data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11) / 255;
  }
  return height;
}

function grassHeightField(size) {
  const heights = new Float32Array(size * size);
  let s = 99;
  const rand = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < heights.length; i += 1) heights[i] = rand();
  return heights;
}
