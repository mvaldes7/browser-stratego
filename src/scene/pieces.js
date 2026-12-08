/**
 * Piece meshes.
 *
 * A Stratego piece is a moulded plastic block: a slightly flared foot, a
 * tapered body that leans back, and a raised crest on top. The rank is
 * painted on the sloped front face as a white decal.
 */

import * as THREE from "three";

export const CELL = 1;
export const BASE_SIDE = 0.62;
export const TOP_SIDE = 0.5;
export const BODY_HEIGHT = 0.42;
export const PLINTH_HEIGHT = 0.08;

/** Grid position of a square in world space. Row 0 is the far (CPU) edge. */
export function worldX(col, columns) {
  return (col - (columns - 1) / 2) * CELL;
}
export function worldZ(row, rows) {
  return (row - (rows - 1) / 2) * CELL;
}

function buildGeometry() {
  const radiusBottom = BASE_SIDE / Math.SQRT2;
  const radiusTop = TOP_SIDE / Math.SQRT2;

  // A four-sided cylinder is a square frustum; rotating 45 degrees aligns
  // its faces to the grid axes.
  const body = new THREE.CylinderGeometry(radiusTop, radiusBottom, BODY_HEIGHT, 4, 1);
  body.rotateY(Math.PI / 4);

  const plinth = new THREE.BoxGeometry(BASE_SIDE + 0.06, PLINTH_HEIGHT, BASE_SIDE + 0.06);
  const crest = new THREE.BoxGeometry(TOP_SIDE * 0.94, 0.07, TOP_SIDE * 0.46);
  const pip = new THREE.SphereGeometry(0.028, 8, 6);
  const decal = new THREE.PlaneGeometry(0.36, 0.36);

  return { body, plinth, crest, pip, decal };
}

export function createPieceFactory(library) {
  const geometry = buildGeometry();
  const { materials, decalMaterials } = library;

  function bodyMaterial(owner) {
    return owner === "cpu" ? materials.pieceBlue : materials.pieceRed;
  }

  function create(unit) {
    const group = new THREE.Group();
    group.userData.unitId = unit.id;

    const plinth = new THREE.Mesh(geometry.plinth, bodyMaterial(unit.owner));
    plinth.position.y = PLINTH_HEIGHT / 2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const body = new THREE.Mesh(geometry.body, bodyMaterial(unit.owner));
    body.position.y = PLINTH_HEIGHT + BODY_HEIGHT / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Crest: a low raised slab across the top face, echoing the moulded
    // detail on the physical pieces.
    const crest = new THREE.Mesh(geometry.crest, bodyMaterial(unit.owner));
    crest.position.set(0, PLINTH_HEIGHT + BODY_HEIGHT + 0.035, -0.045);
    crest.castShadow = true;
    group.add(crest);

    // Rank decal sits proud of the sloped front face.
    const slope = Math.atan(
      (BASE_SIDE - TOP_SIDE) / 2 / BODY_HEIGHT,
    );
    const decal = new THREE.Mesh(geometry.decal, decalMaterials.values().next().value);
    const faceZ = (BASE_SIDE + TOP_SIDE) / 4;
    const normal = new THREE.Vector3(0, Math.sin(slope), Math.cos(slope));
    decal.position.set(0, PLINTH_HEIGHT + BODY_HEIGHT / 2, faceZ).addScaledVector(normal, 0.012);
    decal.rotation.x = -slope;
    decal.renderOrder = 2;
    group.add(decal);

    const movedPip = new THREE.Mesh(geometry.pip, materials.selectionRing);
    movedPip.position.set(-0.13, PLINTH_HEIGHT + BODY_HEIGHT + 0.02, 0.1);
    movedPip.visible = false;
    group.add(movedPip);

    const piece = {
      id: unit.id,
      owner: unit.owner,
      group,
      decal,
      movedPip,
      body,
      plinth,
      crest,
      visibleRank: undefined,
    };

    applyAppearance(piece, unit);
    return piece;
  }

  /**
   * Paint a piece's rank on it.
   *
   * `revealed` says whether the rank is on show at this moment. The player's
   * own pieces always show their rank; an opposing piece only shows it while
   * a reveal is running, and goes back to being an unknown shape afterwards.
   */
  function applyAppearance(piece, unit, revealed = unit.revealed) {
    const rank = unit.owner === "player" || revealed ? unit.rank : null;
    if (rank === piece.visibleRank) return;
    piece.visibleRank = rank;
    if (!rank) {
      piece.decal.visible = false;
      return;
    }
    const material = decalMaterials.get(rank);
    if (material) {
      piece.decal.material = material;
      piece.decal.visible = true;
    }
  }

  function setMoved(piece, moved) {
    piece.movedPip.visible = Boolean(moved);
  }

  function dispose() {
    for (const key of Object.keys(geometry)) geometry[key].dispose();
  }

  return { create, applyAppearance, setMoved, dispose, geometry };
}

/**
 * Square outline drawn around the selected piece, mirroring the highlighted
 * square in the reference layout.
 */
export function createSelectionOutline(material) {
  const group = new THREE.Group();
  const thickness = 0.055;
  const span = 0.82;
  const horizontal = new THREE.PlaneGeometry(span, thickness);
  const vertical = new THREE.PlaneGeometry(thickness, span);
  const parts = [
    [horizontal, 0, (span - thickness) / 2],
    [horizontal, 0, -(span - thickness) / 2],
    [vertical, (span - thickness) / 2, 0],
    [vertical, -(span - thickness) / 2, 0],
  ];
  for (const [geo, x, z] of parts) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0, z);
    mesh.renderOrder = 3;
    group.add(mesh);
  }
  group.visible = false;
  return group;
}
