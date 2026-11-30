import Phaser from 'phaser';
import { Rng } from '../../core/rng';
import {
  PAL,
  PHARAOH_HEAD,
  PHARAOH_TORSO,
  PHARAOH_LEGS,
  PHARAOH_ARMS,
  PHARAOH_BACK,
  MUMMY_TOP,
  MUMMY_LEGS,
  MUMMY_STRIP,
  MUMMY_BACK,
  SCEPTER,
  TORCH_FLAMES,
  TORCH_BASE,
  ARROW,
  LIFE_ICON,
  HIEROGLYPHS,
  TREASURES,
} from './art';

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

function drawRows(ctx: Ctx, ox: number, oy: number, rows: string[], flip = false, w = 16) {
  rows.forEach((r, y) => {
    [...r].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      const c = PAL[ch];
      if (!c) return;
      px(ctx, flip ? ox + w - 1 - x : ox + x, oy + y, c);
    });
  });
}

/** contorno oscuro de 1 px alrededor de los píxeles opacos */
function outline(ctx: Ctx, ox: number, oy: number, w: number, h: number, color = PAL.k) {
  const img = ctx.getImageData(ox, oy, w, h);
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img.data[(y * w + x) * 4 + 3]);
  const marks: [number, number][] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (a(x, y) > 0) continue;
      if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) marks.push([x, y]);
    }
  for (const [x, y] of marks) px(ctx, ox + x, oy + y, color);
}

function sheet(scene: Phaser.Scene, key: string, fw: number, fh: number, frames: ((ctx: Ctx, ox: number, oy: number) => void)[]) {
  const tex = scene.textures.createCanvas(key, fw * frames.length, fh)!;
  const ctx = tex.getContext();
  frames.forEach((draw, i) => {
    draw(ctx, i * fw, 0);
    tex.add(i, 0, i * fw, 0, fw, fh);
  });
  tex.refresh();
  return tex;
}

function single(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.getContext());
  tex.refresh();
  return tex;
}

/* ---------------------------- personajes ---------------------------- */

function pharaohFrame(legs: string[], arms: string[], bob = 0) {
  return (ctx: Ctx, ox: number, oy: number) => {
    drawRows(ctx, ox, oy + bob, PHARAOH_HEAD);
    drawRows(ctx, ox, oy + 10 + bob, PHARAOH_TORSO);
    drawRows(ctx, ox, oy + 12 + bob, arms);
    drawRows(ctx, ox, oy + 19, legs);
    outline(ctx, ox, oy, 16, 24);
  };
}

function backFrame(rows: string[], flip: boolean) {
  return (ctx: Ctx, ox: number, oy: number) => {
    drawRows(ctx, ox, oy, rows, flip);
    outline(ctx, ox, oy, 16, 24);
  };
}

function mummyFrame(legs: string[], strip: string[], bob: number) {
  return (ctx: Ctx, ox: number, oy: number) => {
    drawRows(ctx, ox, oy + bob, MUMMY_TOP);
    drawRows(ctx, ox, oy + 11 + bob, strip.map((r) => r.padEnd(16, '.')));
    drawRows(ctx, ox, oy + 19, legs);
    outline(ctx, ox, oy, 16, 24);
  };
}

/* ------------------------------ tiles ------------------------------- */

const BRICK = { base: '#b07a40', light: '#d0a058', top: '#f0cc80', top2: '#e0b868', dark: '#7a4c22', mortar: '#4a2c12' };
const WALL = { base: '#4a3220', light: '#5a3e28', dark: '#3a2618', mortar: '#24170d' };

function brickTile(ctx: Ctx, ox: number, oy: number, seed: number, top: boolean) {
  const r = new Rng(seed);
  ctx.fillStyle = BRICK.base;
  ctx.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 26; i++) px(ctx, ox + r.int(0, 15), oy + r.int(0, 15), r.chance(0.5) ? BRICK.light : BRICK.dark);
  for (let x = 0; x < 16; x++) {
    px(ctx, ox + x, oy + 7, BRICK.mortar);
    px(ctx, ox + x, oy + 15, BRICK.mortar);
    px(ctx, ox + x, oy + 0, BRICK.light);
    px(ctx, ox + x, oy + 8, BRICK.light);
    px(ctx, ox + x, oy + 6, BRICK.dark);
    px(ctx, ox + x, oy + 14, BRICK.dark);
  }
  const j1 = 3 + (seed % 5);
  const j2 = (j1 + 8) % 16;
  for (let y = 0; y < 7; y++) px(ctx, ox + j1, oy + y, BRICK.mortar);
  for (let y = 8; y < 15; y++) px(ctx, ox + j2, oy + y, BRICK.mortar);
  if (top) {
    for (let x = 0; x < 16; x++) {
      px(ctx, ox + x, oy, BRICK.top);
      px(ctx, ox + x, oy + 1, BRICK.top2);
    }
  }
}

function wallTile(ctx: Ctx, ox: number, oy: number, seed: number) {
  const r = new Rng(seed * 31 + 7);
  ctx.fillStyle = WALL.base;
  ctx.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 18; i++) px(ctx, ox + r.int(0, 15), oy + r.int(0, 15), r.chance(0.5) ? WALL.light : WALL.dark);
  for (let x = 0; x < 16; x++) {
    px(ctx, ox + x, oy + 15, WALL.mortar);
    px(ctx, ox + x, oy + 0, WALL.light);
  }
  const j = seed % 2 === 0 ? 0 : 8;
  for (let y = 0; y < 15; y++) px(ctx, ox + j, oy + y, WALL.mortar);
  if (seed % 4 === 3) {
    // grieta
    let x = r.int(3, 12);
    for (let y = r.int(2, 6); y < 14; y++) {
      px(ctx, ox + x, oy + y, WALL.mortar);
      if (r.chance(0.4)) x += r.chance(0.5) ? 1 : -1;
      x = Math.max(1, Math.min(14, x));
    }
  }
}

function ladderTile(ctx: Ctx, ox: number, oy: number) {
  const wood = '#8a5a2a';
  const hi = '#c08848';
  const dk = '#4a2c12';
  for (let y = 0; y < 16; y++) {
    px(ctx, ox + 2, oy + y, dk);
    px(ctx, ox + 3, oy + y, hi);
    px(ctx, ox + 4, oy + y, wood);
    px(ctx, ox + 11, oy + y, dk);
    px(ctx, ox + 12, oy + y, hi);
    px(ctx, ox + 13, oy + y, wood);
  }
  for (const ry of [2, 6, 10, 14]) {
    for (let x = 5; x < 11; x++) {
      px(ctx, ox + x, oy + ry, hi);
      px(ctx, ox + x, oy + ry + 1, dk);
    }
    // ataduras de cuerda
    px(ctx, ox + 4, oy + ry, '#d8c090');
    px(ctx, ox + 11, oy + ry, '#d8c090');
  }
}

function glyphTile(ctx: Ctx, ox: number, oy: number, glyph: string[]) {
  glyph.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== '#') return;
      px(ctx, ox + 3 + x + 1, oy + 3 + y + 1, '#6e5034');
      px(ctx, ox + 3 + x, oy + 3 + y, '#24160a');
    }),
  );
}

function columnPart(ctx: Ctx, ox: number, oy: number, part: 'cap' | 'shaft' | 'base') {
  const c1 = '#c8a068';
  const c2 = '#e0bc80';
  const c3 = '#8a6838';
  if (part === 'shaft') {
    for (let y = 0; y < 16; y++) {
      for (let x = 3; x < 13; x++) px(ctx, ox + x, oy + y, x % 3 === 0 ? c3 : x < 7 ? c2 : c1);
      px(ctx, ox + 2, oy + y, PAL.k);
      px(ctx, ox + 13, oy + y, PAL.k);
    }
    // bandas pintadas
    if (oy >= 0) {
      for (let x = 3; x < 13; x++) {
        px(ctx, ox + x, oy + 4, '#3058d0');
        px(ctx, ox + x, oy + 5, '#d03020');
      }
    }
  } else if (part === 'cap') {
    const widths = [8, 8, 7, 7, 6, 6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
    for (let y = 0; y < 16; y++) {
      const hw = widths[y];
      for (let x = 8 - hw; x < 8 + hw; x++) {
        const col = y < 2 ? '#e0bc80' : y % 4 === 0 ? '#3058d0' : y % 4 === 2 ? '#30b8a8' : x < 8 ? c2 : c1;
        px(ctx, ox + x, oy + y, col);
      }
      px(ctx, ox + 8 - hw - 1 < 0 ? 0 : ox + 8 - hw - 1, oy + y, PAL.k);
      px(ctx, ox + Math.min(15, 8 + hw), oy + y, PAL.k);
    }
    for (let x = 0; x < 16; x++) px(ctx, ox + x, oy, PAL.k);
  } else {
    for (let y = 0; y < 16; y++) {
      const hw = y < 10 ? 5 : 7;
      for (let x = 8 - hw; x < 8 + hw; x++) px(ctx, ox + x, oy + y, y >= 10 ? (y === 10 ? c2 : c3) : x % 3 === 0 ? c3 : c1);
      px(ctx, ox + 8 - hw - 1, oy + y, PAL.k);
      px(ctx, ox + 8 + hw, oy + y, PAL.k);
    }
  }
}

function sarcophagus(ctx: Ctx, ox: number, oy: number, open: boolean) {
  const head = [3, 4, 5, 5, 5, 5, 5, 5, 4, 4];
  const halfW = (y: number) => (y < 10 ? head[y] : y < 21 ? 6 : y < 29 ? 5 : 4);
  for (let y = 0; y < 32; y++) {
    const hw = halfW(y);
    for (let x = 8 - hw; x < 8 + hw; x++) {
      let col = PAL.g;
      if (open) {
        col = x === 8 - hw || x === 7 + hw || y === 0 || y === 31 ? PAL.g : y < 3 ? '#2a1a0c' : '#120a04';
      } else if (y < 10) {
        const face = x >= 6 && x <= 9 && y >= 2 && y <= 8;
        col = face ? PAL.G : y % 2 === 0 ? PAL.B : PAL.G;
        if (face && y === 4 && (x === 6 || x === 9)) col = PAL.K;
        if (face && y === 7 && x >= 7 && x <= 8) col = PAL.F;
      } else if (y < 12) col = (x + y) % 2 === 0 ? PAL.t : PAL.G;
      else if (y < 15) col = x === 7 || x === 8 ? PAL.r : (x + y) % 3 === 0 ? PAL.B : PAL.G;
      else if (y < 21) col = y % 2 === 0 ? (x < 8 ? PAL.B : PAL.t) : PAL.g;
      else col = x === 7 || x === 8 ? (y % 3 === 0 ? PAL.K : PAL.G) : PAL.g;
      px(ctx, ox + x, oy + y, col);
    }
  }
  outline(ctx, ox, oy, 16, 32);
}

function lever(ctx: Ctx, ox: number, oy: number, gem: string, right: boolean, glow: boolean) {
  // base de piedra
  for (let y = 10; y < 16; y++)
    for (let x = 2; x < 14; x++) {
      const edge = y === 10 || x === 2 || x === 13 || y === 15;
      px(ctx, ox + x, oy + y, edge ? PAL.z : y === 11 ? PAL.S : PAL.s);
    }
  // gema
  for (let y = 12; y < 14; y++) for (let x = 7; x < 9; x++) px(ctx, ox + x, oy + y, gem);
  if (glow) {
    px(ctx, ox + 6, oy + 12, gem);
    px(ctx, ox + 9, oy + 13, gem);
  }
  // mango
  const pts = right
    ? [
        [8, 9],
        [9, 8],
        [9, 7],
        [10, 6],
        [10, 5],
        [11, 4],
      ]
    : [
        [7, 9],
        [6, 8],
        [6, 7],
        [5, 6],
        [5, 5],
        [4, 4],
      ];
  for (const [x, y] of pts) {
    px(ctx, ox + x, oy + y, '#6a4020');
    px(ctx, ox + x + (right ? -1 : 1), oy + y, '#a06830');
  }
  const [kx, ky] = pts[pts.length - 1];
  for (let y = -2; y < 1; y++) for (let x = -1; x < 2; x++) px(ctx, ox + kx + x, oy + ky + y, glow ? PAL.y : PAL.G);
  outline(ctx, ox, oy, 16, 16);
}

function doorFrame(ctx: Ctx) {
  const sand = '#d0a868';
  const sand2 = '#a07840';
  ctx.fillStyle = '#0a0604';
  ctx.fillRect(6, 6, 20, 26);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const pillar = x < 6 || x >= 26;
      const lintel = y < 6;
      if (!pillar && !lintel) continue;
      let c = (x + y) % 5 === 0 ? sand2 : sand;
      if (pillar && !lintel && y % 6 === 0) c = sand2;
      if (pillar && (x === 0 || x === 31)) c = PAL.k;
      if (y === 0) c = PAL.k;
      px(ctx, x, y, c);
    }
  // disco solar alado
  for (let x = 8; x < 24; x++) {
    px(ctx, x, 2, x < 13 || x > 18 ? PAL.B : PAL.G);
    px(ctx, x, 3, x < 12 || x > 19 ? PAL.t : PAL.G);
  }
  for (let x = 14; x < 18; x++) {
    px(ctx, x, 1, PAL.G);
    px(ctx, x, 4, PAL.g);
  }
  // cobras
  px(ctx, 13, 4, PAL.r);
  px(ctx, 18, 4, PAL.r);
  for (let y = 6; y < 32; y++) {
    px(ctx, 5, y, PAL.k);
    px(ctx, 26, y, PAL.k);
  }
}

function doorSlab(ctx: Ctx) {
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 20; x++) {
      let c = (x * 7 + y * 3) % 11 === 0 ? '#6a5844' : '#7e6a52';
      if (x === 0 || x === 19 || y === 0 || y === 25) c = PAL.z;
      if (x === 1 || y === 1) c = '#9a8468';
      px(ctx, x, y, c);
    }
  // anj tallado
  const ankh = ['..###..', '.#...#.', '.#...#.', '..#.#..', '#######', '...#...', '...#...', '...#...', '...#...', '..###..'];
  ankh.forEach((r, y) => [...r].forEach((ch, x) => ch === '#' && px(ctx, 6 + x, 6 + y, PAL.G)));
}

/* ---------------------------- fondo menú ---------------------------- */

function menuBackground(ctx: Ctx) {
  const r = new Rng(1996);
  const sky = ['#0a0618', '#120a28', '#1c0e34', '#2a1238', '#3c1a3a', '#56243a', '#7a3436'];
  const bandH = 300 / sky.length;
  for (let i = 0; i < sky.length; i++) {
    ctx.fillStyle = sky[i];
    ctx.fillRect(0, Math.floor(i * bandH), 640, Math.ceil(bandH) + 1);
    // tramado entre bandas
    if (i < sky.length - 1) {
      ctx.fillStyle = sky[i + 1];
      const y0 = Math.floor((i + 1) * bandH) - 4;
      for (let y = y0; y < y0 + 4; y++) for (let x = (y % 2) * 1; x < 640; x += 2) ctx.fillRect(x, y, 1, 1);
    }
  }
  for (let i = 0; i < 140; i++) {
    const x = r.int(0, 639);
    const y = r.int(0, 220);
    ctx.fillStyle = r.chance(0.2) ? '#ffffff' : r.chance(0.5) ? '#c8b8e8' : '#8878a8';
    ctx.fillRect(x, y, 1, 1);
  }
  // luna
  ctx.fillStyle = '#f0e8c8';
  for (let y = -14; y <= 14; y++)
    for (let x = -14; x <= 14; x++) if (x * x + y * y <= 196) ctx.fillRect(530 + x, 70 + y, 1, 1);
  ctx.fillStyle = '#d8ccb0';
  for (const [cx, cy, rr] of [
    [525, 64, 4],
    [536, 76, 3],
    [522, 78, 2],
  ])
    for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) if (x * x + y * y <= rr * rr) ctx.fillRect(cx + x, cy + y, 1, 1);
  // pirámide grande
  const apexX = 320;
  const apexY = 96;
  const baseY = 380;
  for (let y = apexY; y < baseY; y++) {
    const half = Math.floor((y - apexY) * 1.15);
    for (let x = apexX - half; x <= apexX + half; x++) {
      const left = x < apexX - (y - apexY) * 0.15;
      const row = Math.floor((y - apexY) / 6);
      const joint = (y - apexY) % 6 === 0 || (x + row * 9) % 18 === 0;
      let c = left ? '#c89050' : '#8a5a30';
      if (joint) c = left ? '#9a6a38' : '#5a3a1c';
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // remate dorado
  ctx.fillStyle = '#f8d030';
  for (let y = apexY; y < apexY + 12; y++) {
    const half = Math.floor((y - apexY) * 1.15);
    ctx.fillRect(apexX - half, y, half * 2 + 1, 1);
  }
  // entrada
  ctx.fillStyle = '#1a0f08';
  ctx.fillRect(apexX - 12, baseY - 34, 24, 34);
  ctx.fillStyle = '#c89050';
  ctx.fillRect(apexX - 16, baseY - 38, 32, 4);
  // pirámides lejanas
  const small = (ax: number, ay: number, by: number, c1: string, c2: string) => {
    for (let y = ay; y < by; y++) {
      const half = Math.floor((y - ay) * 1.1);
      for (let x = ax - half; x <= ax + half; x++) {
        ctx.fillStyle = x < ax ? c1 : c2;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  };
  small(90, 230, 360, '#7a5434', '#583a22');
  small(560, 250, 370, '#7a5434', '#583a22');
  // dunas
  for (let x = 0; x < 640; x++) {
    const h1 = 360 + Math.round(Math.sin(x / 70) * 8 + Math.sin(x / 23) * 3);
    ctx.fillStyle = '#b07a40';
    ctx.fillRect(x, h1, 1, 480 - h1);
    const h2 = 410 + Math.round(Math.sin(x / 50 + 2) * 10);
    ctx.fillStyle = '#d0a058';
    ctx.fillRect(x, h2, 1, 480 - h2);
    const h3 = 450 + Math.round(Math.sin(x / 40 + 4) * 6);
    ctx.fillStyle = '#e0b868';
    ctx.fillRect(x, h3, 1, 480 - h3);
  }
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = r.chance(0.5) ? '#9a6a38' : '#f0cc80';
    ctx.fillRect(r.int(0, 639), r.int(372, 479), 1, 1);
  }
  // palmeras
  const palm = (x: number, base: number) => {
    ctx.fillStyle = '#1a0f08';
    for (let y = 0; y < 40; y++) ctx.fillRect(x + Math.round(Math.sin(y / 12) * 3), base - y, 3, 1);
    const tx = x + Math.round(Math.sin(40 / 12) * 3) + 1;
    const ty = base - 40;
    for (const [dx, dy] of [
      [1, 0.3],
      [-1, 0.3],
      [1, -0.2],
      [-1, -0.2],
      [0.5, 0.6],
      [-0.5, 0.6],
    ])
      for (let i = 0; i < 18; i++) ctx.fillRect(Math.round(tx + dx * i), Math.round(ty + dy * i + (i * i) / 40), 2, 2);
  };
  palm(40, 400);
  palm(600, 410);
}

/* ------------------------------------------------------------------ */

export function buildTextures(scene: Phaser.Scene) {
  // Faraón: 0 quieto, 1-4 caminar, 5-6 escalar, 7 caer
  sheet(scene, 'pharaoh', 16, 24, [
    pharaohFrame(PHARAOH_LEGS.idle, PHARAOH_ARMS.idle),
    pharaohFrame(PHARAOH_LEGS.stride, PHARAOH_ARMS.back, 1),
    pharaohFrame(PHARAOH_LEGS.pass, PHARAOH_ARMS.idle),
    pharaohFrame(PHARAOH_LEGS.stride, PHARAOH_ARMS.fwd, 1),
    pharaohFrame(PHARAOH_LEGS.pass2, PHARAOH_ARMS.idle),
    backFrame(PHARAOH_BACK, false),
    backFrame(PHARAOH_BACK, true),
    pharaohFrame(PHARAOH_LEGS.pass, PHARAOH_ARMS.up),
  ]);
  // Momia: 0-3 caminar, 4-5 escalar
  sheet(scene, 'mummy', 16, 24, [
    mummyFrame(MUMMY_LEGS.a, MUMMY_STRIP[0], 0),
    mummyFrame(MUMMY_LEGS.b, MUMMY_STRIP[1], 1),
    mummyFrame(MUMMY_LEGS.c, MUMMY_STRIP[2], 0),
    mummyFrame(MUMMY_LEGS.d, MUMMY_STRIP[3], 1),
    backFrame(MUMMY_BACK, false),
    backFrame(MUMMY_BACK, true),
  ]);

  sheet(
    scene,
    'brick',
    16,
    16,
    Array.from({ length: 8 }, (_, i) => (ctx: Ctx, ox: number, oy: number) => brickTile(ctx, ox, oy, i % 4, i >= 4)),
  );
  sheet(
    scene,
    'wall',
    16,
    16,
    Array.from({ length: 8 }, (_, i) => (ctx: Ctx, ox: number, oy: number) => wallTile(ctx, ox, oy, i)),
  );
  single(scene, 'ladder', 16, 16, (ctx) => ladderTile(ctx, 0, 0));
  sheet(
    scene,
    'glyph',
    16,
    16,
    HIEROGLYPHS.map((g) => (ctx: Ctx, ox: number, oy: number) => glyphTile(ctx, ox, oy, g)),
  );
  sheet(scene, 'column', 16, 16, [
    (c, x, y) => columnPart(c, x, y, 'cap'),
    (c, x, y) => columnPart(c, x, y, 'shaft'),
    (c, x, y) => columnPart(c, x, y, 'base'),
  ]);
  sheet(
    scene,
    'torch',
    16,
    16,
    TORCH_FLAMES.map((flame) => (ctx: Ctx, ox: number, oy: number) => {
      drawRows(ctx, ox, oy, flame);
      drawRows(ctx, ox, oy + 6, TORCH_BASE);
    }),
  );
  sheet(scene, 'sarcophagus', 16, 32, [(c, x, y) => sarcophagus(c, x, y, false), (c, x, y) => sarcophagus(c, x, y, true)]);
  // palancas: 0 op libre, 1 op activa, 2 resultado libre, 3 resuelta, 4 op activa (brillo)
  sheet(scene, 'lever', 16, 16, [
    (c, x, y) => lever(c, x, y, '#4080ff', false, false),
    (c, x, y) => lever(c, x, y, '#ffe040', true, false),
    (c, x, y) => lever(c, x, y, '#e04030', false, false),
    (c, x, y) => lever(c, x, y, '#40d040', true, false),
    (c, x, y) => lever(c, x, y, '#fff8c0', true, true),
  ]);
  single(scene, 'scepter', 16, 24, (ctx) => {
    drawRows(ctx, 0, 0, SCEPTER);
    outline(ctx, 0, 0, 16, 24);
  });
  single(scene, 'door_frame', 32, 32, doorFrame);
  single(scene, 'door_slab', 20, 26, doorSlab);
  sheet(
    scene,
    'treasure',
    16,
    16,
    TREASURES.map((t) => (ctx: Ctx, ox: number, oy: number) => drawRows(ctx, ox, oy, t)),
  );
  single(scene, 'arrow', 7, 6, (ctx) => drawRows(ctx, 0, 0, ARROW, false, 7));
  single(scene, 'life', 8, 8, (ctx) => drawRows(ctx, 0, 0, LIFE_ICON, false, 8));
  single(scene, 'spark', 3, 3, (ctx) => {
    px(ctx, 1, 0, '#ffffff');
    px(ctx, 0, 1, '#ffffff');
    px(ctx, 1, 1, '#ffffff');
    px(ctx, 2, 1, '#ffffff');
    px(ctx, 1, 2, '#ffffff');
  });
  single(scene, 'dust', 2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });
  single(scene, 'glow', 64, 64, (ctx) => {
    // degradado radial escalonado (estilo paleta limitada)
    for (let r = 32; r > 0; r -= 4) {
      ctx.fillStyle = `rgba(255,170,60,${0.05 + (1 - r / 32) * 0.12})`;
      ctx.beginPath();
      ctx.arc(32, 32, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  single(scene, 'vignette', 640, 448, (ctx) => {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.09})`;
      const m = i * 6;
      ctx.fillRect(0, 0, 640, 6 + m);
      ctx.fillRect(0, 448 - 6 - m, 640, 6 + m);
      ctx.fillRect(0, 0, 8 + m, 448);
      ctx.fillRect(640 - 8 - m, 0, 8 + m, 448);
    }
  });
  single(scene, 'slab', 320, 480, (ctx) => {
    for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 20; tx++) brickTile(ctx, tx * 16, ty * 16, (tx * 7 + ty * 3) % 4, false);
    ctx.fillStyle = 'rgba(40,20,5,0.35)';
    ctx.fillRect(0, 0, 320, 480);
  });
  single(scene, 'menu_bg', 640, 480, menuBackground);

  createAnimations(scene);
}

function createAnimations(scene: Phaser.Scene) {
  const a = scene.anims;
  const f = (key: string, frames: number[]) => frames.map((frame) => ({ key, frame }));
  a.create({ key: 'ph-idle', frames: f('pharaoh', [0]), frameRate: 1 });
  a.create({ key: 'ph-walk', frames: f('pharaoh', [1, 2, 3, 4]), frameRate: 10, repeat: -1 });
  a.create({ key: 'ph-climb', frames: f('pharaoh', [5, 6]), frameRate: 7, repeat: -1 });
  a.create({ key: 'ph-fall', frames: f('pharaoh', [7]), frameRate: 1 });
  a.create({ key: 'mu-walk', frames: f('mummy', [0, 1, 2, 3]), frameRate: 6, repeat: -1 });
  a.create({ key: 'mu-climb', frames: f('mummy', [4, 5]), frameRate: 5, repeat: -1 });
  a.create({ key: 'torch', frames: f('torch', [0, 1, 2, 1]), frameRate: 8, repeat: -1 });
}
