/**
 * The move arrow.
 *
 * The arrow marks the square a piece moved from and points along the travel.
 *
 * It is built as geometry rather than as a stretched picture. A square
 * quad carrying an arrow drawing has to be squashed to fit the length of
 * the move, and a long Scout dash squashes it so far that the head becomes
 * a sliver. Building the shape to measure keeps the head the same size
 * whatever the distance, and keeps every edge crisp.
 */

import * as THREE from "three";

/** Half the width of the tail, in world units. */
const TAIL_HALF = 0.06;
/** Half the width where the shaft meets the head. */
const NECK_HALF = 0.125;
/** How far the head reaches back from the tip. */
const HEAD_LENGTH = 0.3;
/** Width of the dark rim around the arrow. */
const BORDER = 0.022;

/**
 * The outline of an arrow, centred on its own length and pointing along +Y.
 *
 * `pad` widens the outline and lengthens the head, which is how the dark
 * rim is built around the gold arrow.
 */
function arrowShape(length, pad = 0) {
  // The head keeps a fixed size on a long move and takes a share of a short
  // one, but it is never allowed to grow so far that the arrow turns into a
  // diamond with no shaft to read it by.
  const head = Math.min(HEAD_LENGTH, Math.max(length * 0.3, 0.15)) + pad;
  const shape = new THREE.Shape();
  const tailY = -length / 2;
  const neckY = length / 2 - head;
  const tipY = length / 2 + pad;
  shape.moveTo(-(TAIL_HALF + pad), tailY);
  shape.lineTo(TAIL_HALF + pad, tailY);
  shape.lineTo(NECK_HALF + pad, neckY);
  shape.lineTo(0, tipY);
  shape.lineTo(-(NECK_HALF + pad), neckY);
  shape.closePath();
  return shape;
}

/** Flat geometry for an arrow of the given length, lying in the XZ plane. */
function arrowGeometry(length, pad) {
  const geometry = new THREE.ShapeGeometry(arrowShape(length, pad));
  // The shape is drawn pointing along +Y; the board is the XZ plane.
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/**
 * Create the arrow.
 *
 * The arrow is returned as a group holding a dark rim and a gold fill, so
 * it stays readable over grass, stone, water and bare wood alike.
 */
export function createArrow(materials) {
  const group = new THREE.Group();
  group.name = "moveOrigin";

  const rim = new THREE.Mesh(new THREE.BufferGeometry(), materials.arrowRim);
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), materials.arrowFill);
  rim.renderOrder = 1;
  fill.renderOrder = 2;
  group.add(rim, fill);

  let length = 0;

  /**
   * Resize the arrow. The head keeps its size and only the shaft grows, so
   * a one-square step and a Scout's long dash look like the same mark.
   */
  function setLength(next) {
    if (Math.abs(next - length) < 0.001) return;
    length = next;
    rim.geometry.dispose();
    fill.geometry.dispose();
    rim.geometry = arrowGeometry(length, BORDER);
    fill.geometry = arrowGeometry(length, 0);
  }

  function dispose() {
    rim.geometry.dispose();
    fill.geometry.dispose();
  }

  return { group, setLength, dispose };
}
