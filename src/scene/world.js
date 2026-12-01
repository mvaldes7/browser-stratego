/**
 * The 3D world.
 *
 * Owns the renderer, the camera rig, the lights and every mesh on the table.
 * Game rules stay in `engine.js`; this module only visualises a state object
 * and reports square clicks back to the caller.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createTweens, easeInOutCubic, easeOutCubic } from "./anim.js";
import { createBoard } from "./board.js";
import { createMaterialLibrary } from "./materials.js";
import { CELL, createPieceFactory, createSelectionOutline, worldX, worldZ } from "./pieces.js";

/** Half the board including its rails, in world units. */
const BOARD_HALF = 5.9;
/** Camera elevation above the table, in radians. */
const BOARD_PITCH = 0.66;

/**
 * Work out a camera position that frames the whole board at the current
 * viewport aspect ratio. Narrow viewports pull the camera back.
 */
function homeCamera(camera) {
  const aspect = Math.max(0.4, camera.aspect);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const margin = 1.3;

  const halfSpan = BOARD_HALF + margin;
  const nearOffset = BOARD_HALF * Math.cos(BOARD_PITCH);
  const distanceForWidth = halfSpan / Math.tan(hFov / 2) + nearOffset;

  const verticalSpan = BOARD_HALF * Math.sin(BOARD_PITCH) + 0.8;
  const distanceForHeight = verticalSpan / Math.tan(vFov / 2) + BOARD_HALF * Math.sin(BOARD_PITCH) * 0.6;

  const distance = Math.max(distanceForWidth, distanceForHeight, 15);
  const target = new THREE.Vector3(0, 0, 0.15);
  const position = new THREE.Vector3(
    0,
    target.y + Math.sin(BOARD_PITCH) * distance,
    target.z + Math.cos(BOARD_PITCH) * distance,
  );
  return { position, target };
}

export function createWorld({ container, rows, cols, isLake }) {
  /* ------------------------------------------------------ renderer -- */

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.classList.add("scene-canvas");
  container.append(renderer.domElement);

  /* --------------------------------------------------------- scene -- */

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120b07);
  scene.fog = new THREE.Fog(0x120b07, 26, 68);

  const library = createMaterialLibrary(renderer);
  scene.environment = library.environment;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / container.clientHeight,
    0.1,
    200,
  );

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 10;
  controls.maxDistance = 40;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = 1.32;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.8;

  // While the camera still sits at home it re-frames itself on resize.
  let cameraIsHome = true;
  controls.addEventListener("start", () => {
    cameraIsHome = false;
  });
  resetCamera();

  /* -------------------------------------------------------- lights -- */

  const hemisphere = new THREE.HemisphereLight(0xffd9a8, 0x2a1a10, 0.55);
  scene.add(hemisphere);

  const key = new THREE.DirectionalLight(0xfff1d4, 2.35);
  key.position.set(6.5, 13, 8.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 42;
  key.shadow.camera.left = -13;
  key.shadow.camera.right = 13;
  key.shadow.camera.top = 13;
  key.shadow.camera.bottom = -13;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.022;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x9fc4ff, 0.6);
  fill.position.set(-9, 7, -7);
  scene.add(fill);

  const lamp = new THREE.PointLight(0xffab4f, 55, 46, 2);
  lamp.position.set(-8.5, 8, 7.5);
  scene.add(lamp);

  const rim = new THREE.PointLight(0x5f8dff, 22, 40, 2);
  rim.position.set(9, 5, -8);
  scene.add(rim);

  /* --------------------------------------------------------- board -- */

  const board = createBoard(library, { rows, cols, isLake });
  scene.add(board.group);

  const pieces = createPieceFactory(library);
  const pieceMap = new Map();

  const selectionOutline = createSelectionOutline(library.materials.selectionRing);
  scene.add(selectionOutline);

  /* ---------------------------------------------------- highlights -- */

  const highlightGeometry = new THREE.PlaneGeometry(CELL * 0.92, CELL * 0.92);
  highlightGeometry.rotateX(-Math.PI / 2);
  const highlights = [];

  function ensureHighlight(index) {
    while (highlights.length <= index) {
      const mesh = new THREE.Mesh(highlightGeometry, library.materials.highlightMove);
      mesh.position.y = 0.03;
      mesh.renderOrder = 2;
      mesh.visible = false;
      scene.add(mesh);
      highlights.push(mesh);
    }
    return highlights[index];
  }

  function clearHighlights() {
    for (const mesh of highlights) mesh.visible = false;
  }

  /** Hide the selection ring and destination markers without touching pieces. */
  function clearMarkers() {
    clearHighlights();
    selectionOutline.visible = false;
  }

  /* -------------------------------------------------------- tweens -- */

  const tweens = createTweens();

  /* ------------------------------------------------------- pieces -- */

  function cellPosition(row, col) {
    return new THREE.Vector3(worldX(col, cols), 0, worldZ(row, rows));
  }

  function pieceFor(unitId) {
    return pieceMap.get(unitId) ?? null;
  }

  function addPiece(unit) {
    const piece = pieces.create(unit);
    piece.group.position.copy(cellPosition(unit.row, unit.col));
    pieceMap.set(unit.id, piece);
    scene.add(piece.group);
    return piece;
  }

  function removePiece(piece) {
    scene.remove(piece.group);
    pieceMap.delete(piece.id);
  }

  /** Move a piece to a square with a short hop. */
  function animateTo(piece, row, col, { duration = 320, hop = 0.22 } = {}) {
    const from = piece.group.position.clone();
    const to = cellPosition(row, col);
    const start = performance.now();
    tweens.add({
      duration,
      ease: easeInOutCubic,
      onUpdate: (t) => {
        piece.group.position.x = from.x + (to.x - from.x) * t;
        piece.group.position.z = from.z + (to.z - from.z) * t;
        piece.group.position.y = Math.sin(t * Math.PI) * hop;
      },
      onComplete: () => {
        piece.group.position.copy(to);
      },
    });
    void start;
  }

  /* -------------------------------------------------------- combat -- */

  /**
   * Play the clash: both pieces lunge, flash on impact, then the loser sinks
   * into the board. Returns a promise that settles when the sequence ends.
   */
  function playCombat({ attacker, defender, outcome }) {
    return new Promise((resolve) => {
      const attackerPiece = pieceFor(attacker.id);
      const defenderPiece = pieceFor(defender.id);
      if (!attackerPiece || !defenderPiece) {
        resolve();
        return;
      }

      const aStart = attackerPiece.group.position.clone();
      const dStart = defenderPiece.group.position.clone();
      const dir = new THREE.Vector3().subVectors(dStart, aStart).setY(0).normalize();
      const lunge = 0.3;

      const flash = (piece) => {
        tweens.add({
          duration: 220,
          ease: easeOutCubic,
          onUpdate: (t) => {
            const scale = 1 + Math.sin(t * Math.PI) * 0.14;
            piece.group.scale.setScalar(scale);
          },
          onComplete: () => piece.group.scale.setScalar(1),
        });
      };

      tweens.add({
        duration: 260,
        ease: easeInOutCubic,
        onUpdate: (t) => {
          attackerPiece.group.position.copy(aStart).addScaledVector(dir, lunge * t);
          defenderPiece.group.position.copy(dStart).addScaledVector(dir, -lunge * t);
        },
        onComplete: () => {
          flash(attackerPiece);
          flash(defenderPiece);

          const sink = (piece) =>
            new Promise((done) => {
              piece.dying = true;
              tweens.add({
                duration: 420,
                ease: easeInOutCubic,
                onUpdate: (t) => {
                  piece.group.position.y = -t * 0.7;
                  piece.group.scale.setScalar(1 - t * 0.45);
                },
                onComplete: () => {
                  removePiece(piece);
                  done();
                },
              });
            });

          // The survivor stays where it clashed; the next sync carries it to
          // its new square.
          const jobs = [];
          if (outcome === "attacker") {
            jobs.push(sink(defenderPiece));
          } else if (outcome === "defender") {
            jobs.push(sink(attackerPiece));
          } else {
            jobs.push(sink(attackerPiece));
            jobs.push(sink(defenderPiece));
          }
          Promise.all(jobs).then(resolve);
        },
      });
    });
  }

  /* ---------------------------------------------------------- sync -- */

  let lastState = null;

  function sync(state, { legalMoves = [], selectedId = null, pending = null } = {}) {
    lastState = state;
    const alive = new Set(state.units.map((unit) => unit.id));

    for (const unit of state.units) {
      let piece = pieceMap.get(unit.id);
      if (!piece) {
        piece = addPiece(unit);
      } else {
        pieces.applyAppearance(piece, unit);
        pieces.setMoved(piece, unit.moved);
        const target = cellPosition(unit.row, unit.col);
        if (piece.group.position.distanceTo(target) > 0.01 && !piece.animating) {
          animateTo(piece, unit.row, unit.col);
        }
      }
    }

    for (const [id, piece] of [...pieceMap]) {
      if (!alive.has(id) && !piece.dying) removePiece(piece);
    }

    // Selection ring.
    const selected = state.units.find((unit) => unit.id === selectedId);
    if (selected) {
      selectionOutline.visible = true;
      selectionOutline.position.set(worldX(selected.col, cols), 0.035, worldZ(selected.row, rows));
    } else {
      selectionOutline.visible = false;
    }

    // Legal destination markers.
    clearHighlights();
    legalMoves.forEach((move, index) => {
      const mesh = ensureHighlight(index);
      const occupied = state.units.some((unit) => unit.row === move.row && unit.col === move.col);
      mesh.material = occupied
        ? library.materials.highlightTarget
        : library.materials.highlightMove;
      mesh.position.set(worldX(move.col, cols), 0.03, worldZ(move.row, rows));
      mesh.visible = true;
    });

    // The destination waiting for confirmation.
    if (pending) {
      const mesh = ensureHighlight(legalMoves.length);
      mesh.material = library.materials.highlightPending;
      mesh.position.set(worldX(pending.col, cols), 0.032, worldZ(pending.row, rows));
      mesh.visible = true;
    }
  }

  /** Push a unit's visibility (revealed rank) into the scene without a full sync. */
  function refresh(unit) {
    const piece = pieceMap.get(unit?.id);
    if (piece) pieces.applyAppearance(piece, unit);
  }

  /** CSS-pixel position of a board square, for HUD anchoring and test input. */
  function screenPosition(row, col) {
    const point = new THREE.Vector3(worldX(col, cols), 0, worldZ(row, rows));
    point.project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((point.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - point.y) / 2) * rect.height,
    };
  }

  /* -------------------------------------------------------- picking -- */

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPoint = null;
  let squareClickHandler = null;

  function squareFromPointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(board.field, false);
    if (!hits.length) return null;
    const { x, z } = hits[0].point;
    const col = Math.round(x / CELL + (cols - 1) / 2);
    const row = Math.round(z / CELL + (rows - 1) / 2);
    if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
    return { row, col };
  }

  renderer.domElement.addEventListener("pointerdown", (event) => {
    downPoint = { x: event.clientX, y: event.clientY };
  });

  renderer.domElement.addEventListener("pointerup", (event) => {
    if (!downPoint) return;
    const moved = Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y);
    downPoint = null;
    if (moved > 6) return; // that was an orbit drag, not a click
    const square = squareFromPointer(event);
    if (square && squareClickHandler) squareClickHandler(square);
  });

  /* ------------------------------------------------------ camera -- */

  function resetCamera() {
    const home = homeCamera(camera);
    camera.position.copy(home.position);
    controls.target.copy(home.target);
    controls.update();
    cameraIsHome = true;
  }

  /** Nudge the camera around the board, used by the on-screen D-pad. */
  function nudgeCamera(direction) {
    cameraIsHome = false;
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    if (direction === "left") spherical.theta -= 0.16;
    if (direction === "right") spherical.theta += 0.16;
    if (direction === "up") spherical.phi -= 0.11;
    if (direction === "down") spherical.phi += 0.11;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    controls.update();
  }

  /* --------------------------------------------------------- loop -- */

  const clock = new THREE.Clock();
  let elapsed = 0;
  let frame = null;

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    if (cameraIsHome) {
      const home = homeCamera(camera);
      camera.position.copy(home.position);
      controls.target.copy(home.target);
      controls.update();
    }
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  function tick() {
    frame = requestAnimationFrame(tick);
    const delta = Math.min(64, clock.getDelta() * 1000);
    elapsed += delta / 1000;
    tweens.update(delta);
    controls.update();

    // Water shimmer.
    const { waterMap } = library.textures;
    waterMap.offset.x = (elapsed * 0.02) % 1;
    waterMap.offset.y = (elapsed * 0.013) % 1;
    library.materials.water.normalMap.offset.set(
      (elapsed * 0.035) % 1,
      (elapsed * 0.022) % 1,
    );

    // Selection ring pulse.
    if (selectionOutline.visible) {
      const pulse = 1 + Math.sin(elapsed * 5.2) * 0.045;
      selectionOutline.scale.set(pulse, 1, pulse);
      library.materials.selectionRing.opacity = 0.7 + Math.sin(elapsed * 5.2) * 0.25;
    }

    // Legal-move markers breathe.
    const markerPulse = 0.34 + Math.sin(elapsed * 3.4) * 0.12;
    library.materials.highlightMove.opacity = markerPulse;
    library.materials.highlightTarget.opacity = 0.45 + Math.sin(elapsed * 3.4) * 0.14;

    renderer.render(scene, camera);
  }

  function start() {
    if (frame === null) frame = requestAnimationFrame(tick);
  }

  function dispose() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    resizeObserver.disconnect();
    controls.dispose();
    for (const piece of pieceMap.values()) scene.remove(piece.group);
    pieceMap.clear();
    scene.remove(board.group);
    library.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    scene,
    camera,
    controls,
    renderer,
    icons: library.icons,
    sync,
    refresh,
    clearMarkers,
    playCombat,
    resetCamera,
    nudgeCamera,
    start,
    resize,
    dispose,
    pieceFor,
    screenPosition,
    get state() {
      return lastState;
    },
    onSquareClick(handler) {
      squareClickHandler = handler;
    },
  };
}
