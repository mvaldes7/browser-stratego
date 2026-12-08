/**
 * The tabletop.
 *
 * A wooden board with a grass playing field, two stone-rimmed lakes and
 * printed coordinate numerals, resting on a dark wood table.
 */

import * as THREE from "three";
import { CELL, worldX, worldZ } from "./pieces.js";

const RAIL_WIDTH = 0.82;
const RAIL_HEIGHT = 0.38;
const RAIL_BOTTOM = -0.02;
const NUMERAL_SIZE = 0.56;
const WOOD_TILE = 5;
const STONE_TILE = 2.4;

/**
 * BoxGeometry maps every face to 0..1 UVs, which stretches the wood grain
 * across long rails. Rescale the UVs so the grain repeats at a fixed world
 * size instead.
 */
function scaleBoxUv(geometry, width, height, depth, tile = WOOD_TILE) {
  const uv = geometry.attributes.uv;
  const faceSpans = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  for (let face = 0; face < 6; face += 1) {
    const [uSpan, vSpan] = faceSpans[face];
    for (let i = 0; i < 4; i += 1) {
      const index = face * 4 + i;
      uv.setXY(index, uv.getX(index) * (uSpan / tile), uv.getY(index) * (vSpan / tile));
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

/** Repeat a plane's texture across its surface. */
function scalePlaneUv(geometry, scaleU, scaleV) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
  }
  uv.needsUpdate = true;
  return geometry;
}

/**
 * Build a flat ring: an outer rectangle with a rectangular hole in it.
 *
 * The lakes need a stone bank that surrounds the water without covering the
 * pool bed underneath it, so the rim is a shape with a hole rather than a
 * solid plane.
 */
function rimGeometry(outerWidth, outerDepth, innerWidth, innerDepth) {
  const shape = new THREE.Shape();
  shape.moveTo(-outerWidth / 2, -outerDepth / 2);
  shape.lineTo(outerWidth / 2, -outerDepth / 2);
  shape.lineTo(outerWidth / 2, outerDepth / 2);
  shape.lineTo(-outerWidth / 2, outerDepth / 2);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-innerWidth / 2, -innerDepth / 2);
  hole.lineTo(-innerWidth / 2, innerDepth / 2);
  hole.lineTo(innerWidth / 2, innerDepth / 2);
  hole.lineTo(innerWidth / 2, -innerDepth / 2);
  hole.closePath();
  shape.holes.push(hole);

  const geometry = new THREE.ShapeGeometry(shape);
  // ShapeGeometry emits UVs in shape units, so divide them down to keep the
  // stone texture at a fixed physical size around every lake.
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) / STONE_TILE, uv.getY(i) / STONE_TILE);
  }
  uv.needsUpdate = true;
  return geometry;
}

/** Locate each lake as a rectangular block of impassable squares. */
export function findLakeBlocks(isLake, rows, cols) {
  const blocks = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!isLake(row, col)) continue;
      if (row > 0 && isLake(row - 1, col)) continue;
      if (col > 0 && isLake(row, col - 1)) continue;
      let lastRow = row;
      while (lastRow + 1 < rows && isLake(lastRow + 1, col)) lastRow += 1;
      let lastCol = col;
      while (lastCol + 1 < cols && isLake(row, lastCol + 1)) lastCol += 1;
      blocks.push({
        row,
        col,
        lastRow,
        lastCol,
        width: lastCol - col + 1,
        height: lastRow - row + 1,
      });
    }
  }
  return blocks;
}

/** Soft contact shadow so the board sits on the table rather than floating. */
function contactShadowTexture(size = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.5);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.62)");
  gradient.addColorStop(0.55, "rgba(0, 0, 0, 0.34)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createBoard(library, { rows, cols, isLake }) {
  const group = new THREE.Group();
  const { materials } = library;
  const boardWidth = cols * CELL;
  const boardDepth = rows * CELL;

  /* ---------------------------------------------------------- table -- */

  const tableGeometry = new THREE.PlaneGeometry(90, 90);
  scalePlaneUv(tableGeometry, 90 / 7, 90 / 7);
  const table = new THREE.Mesh(tableGeometry, materials.tableWood);
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.62;
  table.receiveShadow = true;
  group.add(table);

  const shadowMap = contactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(boardWidth + 7, boardDepth + 7),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.85 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.605;
  shadow.renderOrder = -1;
  group.add(shadow);

  /* ---------------------------------------------------------- board -- */

  const baseGeometry = new THREE.BoxGeometry(boardWidth + 0.24, 0.32, boardDepth + 0.24);
  scaleBoxUv(baseGeometry, boardWidth + 0.24, 0.32, boardDepth + 0.24);
  const base = new THREE.Mesh(baseGeometry, materials.boardWood);
  base.position.y = -0.16;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const field = new THREE.Mesh(new THREE.PlaneGeometry(boardWidth, boardDepth), materials.grass);
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.002;
  field.receiveShadow = true;
  field.name = "field";
  group.add(field);

  /* --------------------------------------------------------- frame -- */

  const railY = RAIL_BOTTOM + RAIL_HEIGHT / 2;
  const railSpecs = [
    { size: [boardWidth + RAIL_WIDTH * 2, RAIL_HEIGHT, RAIL_WIDTH], pos: [0, railY, -(boardDepth / 2 + RAIL_WIDTH / 2)] },
    { size: [boardWidth + RAIL_WIDTH * 2, RAIL_HEIGHT, RAIL_WIDTH], pos: [0, railY, boardDepth / 2 + RAIL_WIDTH / 2] },
    { size: [RAIL_WIDTH, RAIL_HEIGHT, boardDepth], pos: [-(boardWidth / 2 + RAIL_WIDTH / 2), railY, 0] },
    { size: [RAIL_WIDTH, RAIL_HEIGHT, boardDepth], pos: [boardWidth / 2 + RAIL_WIDTH / 2, railY, 0] },
  ];
  for (const { size, pos } of railSpecs) {
    const geometry = new THREE.BoxGeometry(...size);
    scaleBoxUv(geometry, ...size);
    const rail = new THREE.Mesh(geometry, materials.boardWood);
    rail.position.set(...pos);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  }

  /* --------------------------------------------------------- lakes -- */

  const waterPlanes = [];
  for (const block of findLakeBlocks(isLake, rows, cols)) {
    const centerX = (worldX(block.col, cols) + worldX(block.lastCol, cols)) / 2;
    const centerZ = (worldZ(block.row, rows) + worldZ(block.lastRow, rows)) / 2;
    const width = block.width * CELL;
    const depth = block.height * CELL;

    // The bed of the lake: real pebbles and sand, seen through the water.
    const bedWidth = width - 0.12;
    const bedDepth = depth - 0.12;
    const bedGeometry = new THREE.PlaneGeometry(bedWidth, bedDepth);
    scalePlaneUv(bedGeometry, bedWidth / 2, bedDepth / 2);
    const bed = new THREE.Mesh(bedGeometry, materials.poolBed);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(centerX, 0.006, centerZ);
    bed.receiveShadow = true;
    group.add(bed);

    // A stone bank around the water, open in the middle.
    const rim = new THREE.Mesh(
      rimGeometry(width + 0.34, depth + 0.34, bedWidth, bedDepth),
      materials.stone,
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(centerX, 0.009, centerZ);
    rim.receiveShadow = true;
    group.add(rim);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(bedWidth, bedDepth),
      materials.water,
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(centerX, 0.016, centerZ);
    water.receiveShadow = true;
    group.add(water);
    waterPlanes.push(water);
  }

  /* ------------------------------------------------------ numerals -- */

  const columnGeometry = new THREE.PlaneGeometry(NUMERAL_SIZE, NUMERAL_SIZE);
  columnGeometry.rotateX(-Math.PI / 2);

  const rowGeometry = new THREE.PlaneGeometry(NUMERAL_SIZE, NUMERAL_SIZE);
  rowGeometry.rotateX(-Math.PI / 2);
  rowGeometry.rotateY(Math.PI / 2);

  const numeralY = RAIL_BOTTOM + RAIL_HEIGHT + 0.004;
  for (let col = 0; col < cols; col += 1) {
    const numeral = new THREE.Mesh(columnGeometry, library.numerals.column(String(col + 1)));
    numeral.position.set(worldX(col, cols), numeralY, -(boardDepth / 2 + RAIL_WIDTH / 2));
    numeral.renderOrder = 1;
    group.add(numeral);
  }
  for (let row = 0; row < rows; row += 1) {
    const numeral = new THREE.Mesh(rowGeometry, library.numerals.row(String(row + 1)));
    numeral.position.set(-(boardWidth / 2 + RAIL_WIDTH / 2), numeralY, worldZ(row, rows));
    numeral.renderOrder = 1;
    group.add(numeral);
  }

  return { group, waterPlanes, field };
}
