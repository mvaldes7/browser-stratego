/**
 * Procedural canvas textures.
 *
 * The game ships without binary assets: wood, grass, water, stone, soldier
 * silhouettes and rank insignia are all drawn into 2D canvases at boot and
 * uploaded as textures. That keeps the repository self-contained while still
 * giving the scene real material detail.
 */

const TAU = Math.PI * 2;

function makeCanvas(width, height = width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Deterministic PRNG so every reload paints the same board. */
function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Tileable value noise sampled onto a size x size field. The cell counts may
 * differ per axis, which is what lets the noise stretch into wood grain
 * rather than staying round.
 */
function valueNoise(size, cellsX, cellsY, rand) {
  const grid = new Float32Array((cellsX + 1) * (cellsY + 1));
  for (let i = 0; i < grid.length; i += 1) grid[i] = rand();
  const out = new Float32Array(size * size);
  const stepX = cellsX / size;
  const stepY = cellsY / size;
  for (let y = 0; y < size; y += 1) {
    const gy = y * stepY;
    const y0 = Math.floor(gy);
    const fy = smoothstep(gy - y0);
    const row = y0 * (cellsX + 1);
    const next = (y0 + 1) * (cellsX + 1);
    for (let x = 0; x < size; x += 1) {
      const gx = x * stepX;
      const x0 = Math.floor(gx);
      const fx = smoothstep(gx - x0);
      const i00 = grid[row + x0];
      const i10 = grid[row + x0 + 1];
      const i01 = grid[next + x0];
      const i11 = grid[next + x0 + 1];
      const top = i00 + (i10 - i00) * fx;
      const bottom = i01 + (i11 - i01) * fx;
      out[y * size + x] = top + (bottom - top) * fy;
    }
  }
  return out;
}

/**
 * Fractal sum of value-noise octaves. `aspect` stretches the noise along X,
 * so a value below one produces long streaks and a value above one produces
 * streaks running the other way.
 */
function fbm(size, rand, octaves = 4, baseCells = 4, aspect = 1) {
  const out = new Float32Array(size * size);
  let amplitude = 1;
  let total = 0;
  let cells = baseCells;
  for (let octave = 0; octave < octaves; octave += 1) {
    const layer = valueNoise(size, Math.max(1, Math.round(cells * aspect)), cells, rand);
    for (let i = 0; i < out.length; i += 1) out[i] += layer[i] * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    cells *= 2;
  }
  for (let i = 0; i < out.length; i += 1) out[i] /= total;
  return out;
}

function mixChannel(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(from, to, t) {
  return [
    mixChannel(from[0], to[0], t),
    mixChannel(from[1], to[1], t),
    mixChannel(from[2], to[2], t),
  ];
}

function hexToRgb(hex) {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Derive a tangent-space normal map from a height field. */
export function normalMapFromHeight(height, size, strength = 2.4) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(size, size);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const offset = (y * size + x) * 4;
      image.data[offset] = ((-dx / len) * 0.5 + 0.5) * 255;
      image.data[offset + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      image.data[offset + 2] = (1 / len) * 0.5 * 255 + 127;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/* ------------------------------------------------------------------ wood -- */

/**
 * Grain runs along the X axis. `rings` controls how many growth rings cross
 * the short axis; `warp` fbm bends them so the grain never looks striped,
 * and a second noise stretched along the grain lays fine fibres and pores
 * in the same direction instead of scattering them into blobs.
 */
export function woodCanvas({
  size = 512,
  rings = 9,
  dark = "#3d1f0c",
  mid = "#7d4a22",
  light = "#b8793d",
  seed = 11,
  vertical = false,
} = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  const warp = fbm(size, rand, 4, 5);
  const grainAspect = vertical ? 7 : 0.14;
  const fibre = fbm(size, rand, 3, 44, grainAspect);
  const pore = fbm(size, rand, 2, 120, grainAspect);
  const blotch = fbm(size, rand, 3, 6);
  const darkRgb = hexToRgb(dark);
  const midRgb = hexToRgb(mid);
  const lightRgb = hexToRgb(light);
  const image = ctx.createImageData(size, size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const across = vertical ? x / size : y / size;
      const along = vertical ? y / size : x / size;

      // Growth rings: a warped sine across the grain, sharpened so the
      // latewood lines read as lines rather than a soft blur.
      const bend = (warp[i] - 0.5) * 0.5 + (fibre[i] - 0.5) * 0.06;
      const wave = Math.sin((across * rings + bend) * TAU);
      const late = wave * wave;

      // Fine fibres running with the grain, and the open pores between them.
      const fibreLine = Math.abs(fibre[i] - 0.5) * 2;
      const poreHit = pore[i] > 0.74 ? (pore[i] - 0.74) * 3.6 : 0;
      // Broad tonal drift so the board is not evenly lit.
      const drift = (blotch[i] - 0.5) * 0.22;

      const shade = Math.min(1, Math.max(0, late * 0.48 + (along - 0.5) * 0.2 + 0.36 + drift));
      let rgb = mixColor(darkRgb, midRgb, Math.min(1, shade * 1.55));
      rgb = mixColor(rgb, lightRgb, Math.max(0, shade - 0.74) * 1.3);

      const fleck = (fibreLine - 0.5) * 9 - poreHit * 30;
      const offset = i * 4;
      image.data[offset] = Math.min(255, Math.max(0, rgb[0] + fleck));
      image.data[offset + 1] = Math.min(255, Math.max(0, rgb[1] + fleck * 0.86));
      image.data[offset + 2] = Math.min(255, Math.max(0, rgb[2] + fleck * 0.6));
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/* ----------------------------------------------------------------- grass -- */

/** Ten-by-ten checkerboard of two greens with blades, wear and scatter. */
export function grassCanvas({ size = 1024, cells = 10, seed = 29 } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  const noise = fbm(size, rand, 5, 10);
  const fine = fbm(size, rand, 3, 70);
  const wear = fbm(size, rand, 3, 5);
  const tile = size / cells;
  const image = ctx.createImageData(size, size);

  const light = [138, 186, 82];
  const dark = [86, 133, 48];
  const shade = [46, 76, 28];
  const dust = [124, 106, 70];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const col = Math.floor(x / tile);
      const row = Math.floor(y / tile);
      const checker = (row + col) % 2 === 0;
      const i = y * size + x;
      const n = noise[i];

      // Each square drifts a little in tone so the checker is not mechanical.
      const drift = (fine[i] - 0.5) * 0.4;
      let rgb = mixColor(light, dark, checker ? 0.78 : 0.12 + drift * 0.25);
      rgb = mixColor(rgb, shade, Math.max(0, 0.5 - n) * 1.1);

      // Worn patches where the grass thins and dirt shows through.
      rgb = mixColor(rgb, dust, Math.min(0.7, Math.max(0, wear[i] - 0.66) * 2.9));

      rgb = rgb.map((c) => Math.min(255, c + (n - 0.5) * 40 + (fine[i] - 0.5) * 18));

      // Hairline seam between squares, broken up by noise so it is not a grid.
      const edge = Math.min(x % tile, tile - (x % tile), y % tile, tile - (y % tile));
      if (edge < 2) rgb = mixColor(rgb, shade, 0.24 + n * 0.14);

      const offset = i * 4;
      image.data[offset] = rgb[0];
      image.data[offset + 1] = rgb[1];
      image.data[offset + 2] = rgb[2];
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  // Scattered blades break up the flat checker.
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 7000; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 11;
    ctx.strokeStyle = rand() > 0.45 ? "rgba(180, 224, 114, 0.6)" : "rgba(56, 90, 30, 0.55)";
    ctx.lineWidth = 0.8 + rand() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + (rand() - 0.5) * 4,
      y - len * 0.6,
      x + (rand() - 0.5) * 6,
      y - len,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // A scatter of small stones and clover gives the field some incident.
  for (let i = 0; i < 240; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 2.2;
    if (rand() > 0.45) {
      ctx.fillStyle = `rgba(${116 + rand() * 42}, ${106 + rand() * 34}, ${90 + rand() * 30}, 0.55)`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.72, rand() * TAU, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(98, 146, 64, 0.6)";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.9, 0, TAU);
      ctx.fill();
    }
  }
  return canvas;
}

/* ----------------------------------------------------------------- water -- */

/** Caustic blue water plus a matching height field for the normal map. */
export function waterCanvas({ size = 512, seed = 71 } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  const noise = fbm(size, rand, 4, 6);
  const swirl = fbm(size, rand, 3, 14);
  const image = ctx.createImageData(size, size);
  const deep = [6, 58, 116];
  const shallow = [44, 150, 208];
  const crest = [188, 236, 252];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const u = x / size;
      const v = y / size;
      // Two crossing wave trains, bent by noise so the surface never reads
      // as a flat repeating ripple.
      const ripple =
        Math.sin((u * 7 + noise[i] * 3.1 + swirl[i] * 1.4) * TAU) * 0.5 +
        Math.sin((v * 9 - noise[i] * 2.4 - swirl[i] * 1.1) * TAU) * 0.5;
      const t = Math.min(1, Math.max(0, ripple * 0.5 + 0.5));
      let rgb = mixColor(deep, shallow, Math.pow(t, 1.3) * 0.95);
      rgb = mixColor(rgb, crest, Math.pow(t, 10) * 0.45);
      // Darker through the middle of the pool, where it is deepest.
      const centre = Math.hypot(u - 0.5, v - 0.5) * 2;
      rgb = mixColor(rgb, deep, Math.max(0, 0.34 - centre * 0.34));
      const offset = i * 4;
      image.data[offset] = rgb[0];
      image.data[offset + 1] = rgb[1];
      image.data[offset + 2] = rgb[2];
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = "rgba(226, 248, 255, 0.8)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 90; i += 1) {
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 4);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

export function waterHeight(size = 256, seed = 71) {
  const rand = seeded(seed);
  const noise = fbm(size, rand, 4, 6);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const u = x / size;
      const v = y / size;
      out[i] =
        Math.sin((u * 7 + noise[i] * 3.1) * TAU) * 0.3 +
        Math.sin((v * 9 - noise[i] * 2.4) * TAU) * 0.3 +
        noise[i] * 0.4;
    }
  }
  return out;
}

/* ----------------------------------------------------------------- stone -- */

/**
 * The blocky rim that rings each lake. The centre is left as a dark pool
 * floor so the translucent water plane reads as depth rather than a decal.
 */
export function stoneCanvas({ size = 512, seed = 43 } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);

  // Pool floor.
  const floor = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.55);
  floor.addColorStop(0, "#14414f");
  floor.addColorStop(1, "#09222d");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, size, size);

  const band = size * 0.17;

  function block(x, y, w, h) {
    const shade = 0.58 + rand() * 0.34;
    const pick = rand();
    // Warm sandstone, cool grey and a weathered green-grey in between.
    const base =
      pick > 0.68 ? [146, 126, 94] : pick > 0.34 ? [120, 116, 104] : [98, 104, 100];
    const jitter = () => (rand() - 0.5) * 16;
    ctx.fillStyle = `rgb(${Math.round(base[0] * shade + jitter())}, ${Math.round(
      base[1] * shade + jitter(),
    )}, ${Math.round(base[2] * shade + jitter())})`;
    roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 7);
    ctx.fill();

    // A chipped corner catches the light unevenly.
    ctx.fillStyle = "rgba(24, 18, 10, 0.28)";
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 3);
    ctx.lineTo(x + 10 + rand() * 6, y + 3);
    ctx.lineTo(x + 3, y + 10 + rand() * 6);
    ctx.closePath();
    ctx.fill();

    // Grain inside the block.
    const flecks = 7 + Math.floor(rand() * 7);
    for (let i = 0; i < flecks; i += 1) {
      const fx = x + 6 + rand() * (w - 12);
      const fy = y + 6 + rand() * (h - 12);
      const r = 0.7 + rand() * 1.9;
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(232, 224, 202, ${0.08 + rand() * 0.16})`
          : `rgba(26, 20, 12, ${0.1 + rand() * 0.2})`;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, TAU);
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(255, 244, 222, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 9, y + 8);
    ctx.lineTo(x + w - 11, y + 8);
    ctx.stroke();
    ctx.strokeStyle = "rgba(18, 12, 6, 0.55)";
    ctx.beginPath();
    ctx.moveTo(x + 9, y + h - 9);
    ctx.lineTo(x + w - 11, y + h - 9);
    ctx.stroke();
  }

  // A rim of cut stones around all four edges.
  const step = band * 0.94;
  for (let x = 0; x < size; x += step) block(x, 0, step, band);
  for (let x = 0; x < size; x += step) block(x, size - band, step, band);
  for (let y = band; y < size - band; y += step) block(0, y, band, step);
  for (let y = band; y < size - band; y += step) block(size - band, y, band, step);

  return canvas;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/* -------------------------------------------------------------- soldier -- */

/** Head-and-shoulders silhouette with a peaked cap, used on the player cards. */
export function soldierCanvas({ size = 256, color = "#e23b33", flip = false } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  ctx.save();
  if (flip) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cx = size * 0.42;
  // Shoulders.
  ctx.beginPath();
  ctx.moveTo(size * 0.06, size);
  ctx.bezierCurveTo(size * 0.1, size * 0.72, size * 0.24, size * 0.64, cx, size * 0.64);
  ctx.bezierCurveTo(size * 0.6, size * 0.64, size * 0.74, size * 0.72, size * 0.78, size);
  ctx.closePath();
  ctx.fill();

  // Head.
  ctx.beginPath();
  ctx.ellipse(cx, size * 0.42, size * 0.12, size * 0.15, -0.08, 0, TAU);
  ctx.fill();

  // Peaked cap.
  ctx.beginPath();
  ctx.moveTo(size * 0.24, size * 0.32);
  ctx.quadraticCurveTo(cx, size * 0.16, size * 0.6, size * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.2, size * 0.33);
  ctx.quadraticCurveTo(size * 0.44, size * 0.26, size * 0.62, size * 0.34);
  ctx.quadraticCurveTo(size * 0.44, size * 0.3, size * 0.2, size * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return canvas;
}

/* ----------------------------------------------------------- rank marks -- */

const NUMERAL_FONT = '"Georgia", "Times New Roman", serif';

function drawNumeral(ctx, text, size) {
  ctx.fillStyle = "#fffaf0";
  ctx.font = `700 ${size * 0.76}px ${NUMERAL_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = size * 0.06;
  ctx.shadowOffsetY = size * 0.025;
  ctx.fillText(text, size / 2, size * 0.53);
}

function drawBomb(ctx, size, color) {
  const cx = size * 0.5;
  const cy = size * 0.58;
  const r = size * 0.21;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.045;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.6, cy - r * 0.75);
  ctx.quadraticCurveTo(cx + r * 1.25, cy - r * 1.35, cx + r * 0.85, cy - r * 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.85, cy - r * 1.5);
  ctx.lineTo(cx + r * 1.35, cy - r * 1.75);
  ctx.stroke();
  ctx.lineWidth = size * 0.035;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.75, cy - r * 0.6);
  ctx.lineTo(cx - r * 1.15, cy - r * 1.0);
  ctx.stroke();
}

function drawFlag(ctx, size, color) {
  const x = size * 0.3;
  const top = size * 0.18;
  const bottom = size * 0.88;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.quadraticCurveTo(size * 0.52, size * 0.26, size * 0.76, top);
  ctx.lineTo(size * 0.76, size * 0.5);
  ctx.quadraticCurveTo(size * 0.52, size * 0.38, x, size * 0.6);
  ctx.closePath();
  ctx.fill();
}

/**
 * White rank decal painted on the sloped front face of a piece. The label is
 * the rank's short form: a numeral, "B" for a bomb or "F" for a flag.
 */
export function rankDecalCanvas(label, { size = 256 } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  if (!label) return canvas;
  if (label === "B") drawBomb(ctx, size, "#fff6e2");
  else if (label === "F") drawFlag(ctx, size, "#fff6e2");
  else drawNumeral(ctx, label, size);
  return canvas;
}

/* -------------------------------------------------------- legend badges -- */

/** Flat gold insignia used in the rank legend panel. */
export function legendIconCanvas(rank, { size = 96, color = "#f0c98a" } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.075;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const m = size * 0.5;

  switch (rank) {
    case "marshal": {
      ctx.beginPath();
      ctx.moveTo(size * 0.2, size * 0.72);
      ctx.lineTo(size * 0.16, size * 0.3);
      ctx.lineTo(size * 0.34, size * 0.5);
      ctx.lineTo(m, size * 0.24);
      ctx.lineTo(size * 0.66, size * 0.5);
      ctx.lineTo(size * 0.84, size * 0.3);
      ctx.lineTo(size * 0.8, size * 0.72);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "general": {
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const angle = (i / 10) * TAU - Math.PI / 2;
        const radius = i % 2 === 0 ? size * 0.34 : size * 0.15;
        const px = m + Math.cos(angle) * radius;
        const py = m + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "colonel":
    case "major":
    case "captain":
    case "lieutenant": {
      const bars = { colonel: 2, major: 3, captain: 3, lieutenant: 1 }[rank];
      const gap = size * 0.13;
      const start = m - ((bars - 1) * gap) / 2;
      for (let i = 0; i < bars; i += 1) {
        const y = start + i * gap;
        if (rank === "captain" && i === 1) {
          ctx.beginPath();
          ctx.moveTo(size * 0.22, y);
          ctx.lineTo(size * 0.78, y - size * 0.11);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(size * 0.22, y);
          ctx.lineTo(size * 0.78, y);
          ctx.stroke();
        }
      }
      break;
    }
    case "sergeant": {
      ctx.beginPath();
      ctx.moveTo(size * 0.24, size * 0.68);
      ctx.lineTo(m, size * 0.26);
      ctx.lineTo(size * 0.76, size * 0.68);
      ctx.stroke();
      break;
    }
    case "miner": {
      ctx.beginPath();
      ctx.moveTo(size * 0.24, size * 0.24);
      ctx.lineTo(size * 0.76, size * 0.76);
      ctx.moveTo(size * 0.76, size * 0.24);
      ctx.lineTo(size * 0.24, size * 0.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(m, m, size * 0.13, size * 0.13, 0, 0, TAU);
      ctx.stroke();
      break;
    }
    case "scout": {
      ctx.beginPath();
      ctx.arc(size * 0.4, size * 0.32, size * 0.1, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(size * 0.3, size * 0.48);
      ctx.lineTo(size * 0.56, size * 0.46);
      ctx.lineTo(size * 0.68, size * 0.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(size * 0.34, size * 0.5);
      ctx.lineTo(size * 0.22, size * 0.74);
      ctx.stroke();
      break;
    }
    case "spy": {
      ctx.beginPath();
      ctx.moveTo(size * 0.2, size * 0.34);
      ctx.quadraticCurveTo(m, size * 0.2, size * 0.8, size * 0.34);
      ctx.quadraticCurveTo(m, size * 0.52, size * 0.2, size * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(size * 0.26, size * 0.62);
      ctx.quadraticCurveTo(m, size * 0.5, size * 0.74, size * 0.62);
      ctx.quadraticCurveTo(m, size * 0.86, size * 0.26, size * 0.62);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "bomb": {
      drawBomb(ctx, size, color);
      break;
    }
    case "flag": {
      drawFlag(ctx, size, color);
      break;
    }
    default:
      break;
  }
  return canvas;
}

/* -------------------------------------------------------------- numerals -- */

/** Coordinate numerals printed on the wooden board rails. */
export function numeralCanvas(text, { size = 128, color = "#fff4dc", rotate = 0 } = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  if (rotate) {
    ctx.translate(size / 2, size / 2);
    ctx.rotate(rotate);
    ctx.translate(-size / 2, -size / 2);
  }
  ctx.fillStyle = color;
  ctx.font = `italic 700 ${size * 0.72}px ${NUMERAL_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = size * 0.1;
  ctx.shadowOffsetY = size * 0.03;
  ctx.fillText(text, size / 2, size / 2);
  ctx.restore();
  return canvas;
}

/* ----------------------------------------------------------- move arrow -- */

/**
 * Tapered arrow laid on the field to show where a piece moved from. The head
 * points along the direction of travel, so the tail sits on the square the
 * piece left behind.
 */
export function moveArrowCanvas({ width = 128, height = 256, color = "#ffc247" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);

  const cx = width / 2;
  const tip = height * 0.03;
  const headBase = height * 0.42;
  const headHalf = width * 0.46;
  const shaftHalf = width * 0.15;
  const tail = height * 0.97;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, tip);
  ctx.lineTo(cx + headHalf, headBase);
  ctx.lineTo(cx + shaftHalf, headBase);
  ctx.lineTo(cx + shaftHalf, tail);
  ctx.lineTo(cx - shaftHalf, tail);
  ctx.lineTo(cx - shaftHalf, headBase);
  ctx.lineTo(cx - headHalf, headBase);
  ctx.closePath();
  ctx.fill();

  // A dark rim keeps the arrow readable over grass, stone and water alike.
  ctx.strokeStyle = "rgba(38, 19, 6, 0.7)";
  ctx.lineWidth = width * 0.07;
  ctx.lineJoin = "round";
  ctx.stroke();

  return canvas;
}
