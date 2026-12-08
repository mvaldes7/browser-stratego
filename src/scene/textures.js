/**
 * Canvas-drawn graphics.
 *
 * The board surfaces are photographic and live in src/assets, so this module
 * only draws the graphics that are drawn rather than photographed: the soldier
 * silhouettes, the rank insignia, the board numerals and the move markers.
 */

const TAU = Math.PI * 2;

function makeCanvas(width, height = width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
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

/* ------------------------------------------------------- move markers -- */

/**
 * The marker drawn on a square a piece may move to.
 *
 * It is drawn as corner brackets rather than a filled square. A filled
 * marker covers the grass it sits on and reads as a flat slab of colour;
 * brackets say "this square" without hiding what is underneath, and they
 * stay crisp at any camera angle.
 *
 * `variant` is "move" for an empty square and "target" for one holding an
 * opposing piece.
 */
export function moveMarkerCanvas({
  size = 256,
  variant = "move",
  color = null,
} = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);

  // A target square is always occupied by the piece being threatened, which
  // stands over the middle of it, so the mark is carried by its colour
  // rather than by anything drawn in the centre.
  const palette = {
    move: { line: "#d4ff4d", ink: "#101607" },
    target: { line: "#ff7a3d", ink: "#2a1206" },
  };
  const tones = palette[variant] ?? palette.move;
  const stroke = color ?? tones.line;
  const ink = tones.ink;

  const inset = size * 0.13;
  const span = size - inset * 2;
  const arm = span * 0.36;

  const corners = [
    [inset, inset, 1, 1],
    [inset + span, inset, -1, 1],
    [inset, inset + span, 1, -1],
    [inset + span, inset + span, -1, -1],
  ];

  function drawBrackets(brush, width) {
    ctx.strokeStyle = brush;
    ctx.lineWidth = width;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * arm, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * arm);
      ctx.stroke();
    }
  }

  // The keyline keeps the brackets legible over pale grass and over the
  // light stone, and the soft halo lifts them off the ground a little more.
  ctx.save();
  ctx.shadowColor = "rgba(10, 16, 6, 0.5)";
  ctx.shadowBlur = size * 0.05;
  ctx.shadowOffsetY = size * 0.012;
  drawBrackets(ink, size * 0.085);
  ctx.restore();

  drawBrackets(stroke, size * 0.045);

  return canvas;
}

