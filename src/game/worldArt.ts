import { ResourceInstance, TILE_SIZE, WorldMine, hash2D } from './worldGen';

/**
 * Procedural Painterly 2.5D World Art Renderer ("Estilo #2")
 * Renders lush multi-layered trees with canopy fade & wind sway, rich varied flora,
 * faceted rocks & shimmering ore veins, carved 2.5D mine entrances, water lilies,
 * and animated koi fish — zero blocky blobs or repetitive 3-circle shrubs.
 */

export function isTreeKind(kind: string): boolean {
  return (
    kind === 'oak' ||
    kind === 'pine' ||
    kind === 'birch' ||
    kind === 'cherry_tree' ||
    kind === 'autumn_tree' ||
    kind === 'snow_pine' ||
    kind === 'willow' ||
    kind === 'bamboo' ||
    kind === 'palm' ||
    kind === 'dead_tree' ||
    kind === 'tree'
  );
}

export function isOreOrRockKind(kind: string): boolean {
  return (
    kind === 'rock' ||
    kind === 'crystal' ||
    kind === 'veta_cobre' ||
    kind === 'veta_hierro' ||
    kind === 'veta_oro' ||
    kind === 'veta_cristal' ||
    kind === 'obsidiana'
  );
}

export function drawPainterlyResource(
  ctx: CanvasRenderingContext2D,
  r: ResourceInstance,
  elapsed: number,
  heroX: number,
  heroY: number
): void {
  ctx.save();
  const shake = r.shakeTimer > 0 ? Math.sin(elapsed * 55) * 2.5 : 0;
  ctx.translate(r.x + shake, r.y);
  const treeScale = isTreeKind(r.kind) ? 1.24 : 1.0;
  ctx.scale(r.scale * treeScale, r.scale * treeScale);

  // Subtle transparency when the hero walks directly behind a tall tree canopy!
  let canopyAlpha = 1;
  if (isTreeKind(r.kind)) {
    const dx = Math.abs(heroX - r.x);
    const dy = r.y - heroY;
    if (dx < 32 && dy > 2 && dy < 66) {
      canopyAlpha = 0.56;
    }
  }

  const seedHash = hash2D(Math.round(r.x), Math.round(r.y), 777);
  const flash = r.hitFlash > 0;

  switch (r.kind) {
    case 'oak':
    case 'tree':
      drawOakTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'pine':
      drawPineTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha, false);
      break;
    case 'snow_pine':
      drawPineTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha, true);
      break;
    case 'birch':
      drawBirchTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'cherry_tree':
      drawCherryTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'autumn_tree':
      drawAutumnTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'willow':
      drawWillowTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'bamboo':
      drawBambooCluster(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'palm':
      drawPalmTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'dead_tree':
      drawDeadTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
    case 'bush':
    case 'berry_bush':
      drawBerryShrub(ctx, elapsed, r.x, seedHash, flash, r.kind === 'berry_bush');
      break;
    case 'fern':
      drawFern(ctx, elapsed, r.x, seedHash, flash);
      break;
    case 'wildflower':
      drawWildflowerCluster(ctx, elapsed, r.x, seedHash, flash);
      break;
    case 'mushroom':
      drawMushroomCluster(ctx, elapsed, r.x, seedHash, flash);
      break;
    case 'reed':
      drawReedCluster(ctx, elapsed, r.x, seedHash, flash);
      break;
    case 'cactus':
      drawCactus(ctx, seedHash, flash);
      break;
    case 'moss_log':
      drawMossLog(ctx, seedHash, flash);
      break;
    case 'rock':
      drawRockBoulder(ctx, seedHash, flash, 'stone', elapsed);
      break;
    case 'veta_cobre':
      drawRockBoulder(ctx, seedHash, flash, 'copper', elapsed);
      break;
    case 'veta_hierro':
      drawRockBoulder(ctx, seedHash, flash, 'iron', elapsed);
      break;
    case 'veta_oro':
      drawRockBoulder(ctx, seedHash, flash, 'gold', elapsed);
      break;
    case 'obsidiana':
      drawRockBoulder(ctx, seedHash, flash, 'obsidian', elapsed);
      break;
    case 'crystal':
    case 'veta_cristal':
      drawCrystalSpire(ctx, elapsed, r.x, seedHash, flash, r.kind === 'veta_cristal');
      break;
    default:
      drawOakTree(ctx, elapsed, r.x, seedHash, flash, canopyAlpha);
      break;
  }

  // Diegetic damage crack/bar when partially chopped or mined
  if (r.hp < r.maxHp && r.hp > 0) {
    const pct = Math.max(0, r.hp / r.maxHp);
    ctx.fillStyle = 'rgba(18, 16, 14, 0.72)';
    ctx.fillRect(-10, 6, 20, 3);
    ctx.fillStyle = isOreOrRockKind(r.kind) ? '#88dcff' : '#a8e878';
    ctx.fillRect(-9.5, 6.5, 19 * pct, 2);
  }

  ctx.restore();
}

function drawTreeShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(14, 22, 14, 0.34)';
  ctx.beginPath();
  ctx.ellipse(4, 4, rx, ry, 0.08, 0, Math.PI * 2);
  ctx.fill();
}

function drawOakTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 1.45 + wx * 0.04) * 1.6;
  drawTreeShadow(ctx, 21, 9);

  // Tapered gnarled trunk with exposed roots
  ctx.fillStyle = flash ? '#ffffff' : '#5e4128';
  ctx.strokeStyle = '#24170d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, 4);
  ctx.quadraticCurveTo(-4.5, -2, -4, -18);
  ctx.lineTo(4, -18);
  ctx.quadraticCurveTo(4.5, -2, 7.5, 4);
  ctx.quadraticCurveTo(0, 5.5, -7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm sunlit bark highlight on left
  if (!flash) {
    ctx.fillStyle = '#7e5938';
    ctx.beginPath();
    ctx.moveTo(-3.2, 2);
    ctx.lineTo(-2.5, -16);
    ctx.lineTo(-0.5, -16);
    ctx.lineTo(-0.8, 2.5);
    ctx.closePath();
    ctx.fill();
  }

  // Multi-tiered painterly canopy (dark underside -> rich foliage -> warm sunlit top)
  ctx.save();
  ctx.globalAlpha = alpha;
  const darkCol = flash ? '#f0f0f0' : h > 0.5 ? '#2c4f24' : '#315826';
  const midCol = flash ? '#ffffff' : h > 0.5 ? '#487a32' : '#528736';
  const hiCol = flash ? '#ffffff' : h > 0.5 ? '#7db044' : '#8ac04c';

  const drawBough = (cx: number, cy: number, rx: number, ry: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + sway, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Underside shadow mass
  drawBough(-11, -21, 11.5, 8.5, darkCol);
  drawBough(11, -20, 11, 8, darkCol);
  drawBough(0, -25, 14, 10, darkCol);

  // Midtone lush leaf puffs
  drawBough(-10, -24, 10.5, 8, midCol);
  drawBough(10, -23.5, 10, 7.5, midCol);
  drawBough(0, -31, 13.5, 10, midCol);
  drawBough(-5, -35, 9, 7, midCol);
  drawBough(6, -34, 8.5, 6.5, midCol);

  // Sunlit crown highlights (upper-left sun)
  drawBough(-6, -36, 7.5, 5.2, hiCol);
  drawBough(4, -33, 6.2, 4.4, hiCol);
  drawBough(-11, -27, 5.8, 4.2, hiCol);

  // Crisp subtle leaf cluster stipples
  if (!flash) {
    ctx.fillStyle = '#a7d65e';
    ctx.beginPath();
    ctx.arc(-8 + sway, -38, 2.2, 0, Math.PI * 2);
    ctx.arc(-3 + sway, -39, 1.8, 0, Math.PI * 2);
    ctx.arc(5 + sway, -35, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean,
  alpha: number,
  snowy: boolean
): void {
  const sway = Math.sin(elapsed * 1.2 + wx * 0.05) * 1.4;
  drawTreeShadow(ctx, 16, 7.5);

  // Trunk
  ctx.fillStyle = flash ? '#ffffff' : '#4f3522';
  ctx.fillRect(-3, -11, 6, 15);

  ctx.save();
  ctx.globalAlpha = alpha;
  const tiers = [
    { y: -11, w: 17, h: 14 },
    { y: -21, w: 14.5, h: 14 },
    { y: -31, w: 11.5, h: 13 },
    { y: -40, w: 8, h: 12 },
  ];

  const baseDark = flash ? '#eeeeee' : snowy ? '#3b5c62' : h > 0.5 ? '#1f442a' : '#254d2d';
  const baseMid = flash ? '#ffffff' : snowy ? '#547b82' : h > 0.5 ? '#31633a' : '#3a7140';
  const baseLight = flash ? '#ffffff' : snowy ? '#e8f5f9' : '#58934f';

  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const sw = sway * (0.4 + i * 0.25);
    // Scalloped pine bough shadow
    ctx.fillStyle = baseDark;
    ctx.beginPath();
    ctx.moveTo(sw, t.y - t.h);
    ctx.lineTo(t.w + sw, t.y + 2);
    ctx.quadraticCurveTo(t.w * 0.45 + sw, t.y + 4, sw, t.y + 2.5);
    ctx.quadraticCurveTo(-t.w * 0.45 + sw, t.y + 4, -t.w + sw, t.y + 2);
    ctx.closePath();
    ctx.fill();

    // Sunlit left side & midtone needles
    ctx.fillStyle = baseMid;
    ctx.beginPath();
    ctx.moveTo(sw, t.y - t.h);
    ctx.lineTo(t.w * 0.72 + sw, t.y);
    ctx.lineTo(-t.w * 0.88 + sw, t.y + 1);
    ctx.closePath();
    ctx.fill();

    // Snow cap or bright sunlit edge
    ctx.fillStyle = baseLight;
    ctx.beginPath();
    ctx.moveTo(sw, t.y - t.h);
    ctx.lineTo(snowy ? t.w * 0.65 + sw : -t.w * 0.1 + sw, t.y - t.h * (snowy ? 0.32 : 0.25));
    ctx.lineTo(-t.w * (snowy ? 0.75 : 0.72) + sw, t.y - t.h * (snowy ? 0.28 : 0.15));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBirchTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 1.8 + wx * 0.06) * 1.9;
  drawTreeShadow(ctx, 15, 6.5);

  // Iconic slender white birch trunk with dark horizontal lenticel dashes
  ctx.fillStyle = flash ? '#ffffff' : '#ece7dc';
  ctx.strokeStyle = '#47433b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-2.8, -22);
  ctx.lineTo(2.8, -22);
  ctx.lineTo(4.2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#3b3730';
    ctx.fillRect(-2.5, -16, 3.2, 1.3);
    ctx.fillRect(-0.5, -10, 3.0, 1.2);
    ctx.fillRect(-2.8, -4, 3.4, 1.4);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  const puffs = [
    { x: -8, y: -23, rx: 9, ry: 7, c: '#5c8c33' },
    { x: 8, y: -22, rx: 8.5, ry: 6.5, c: '#5c8c33' },
    { x: 0, y: -32, rx: 11, ry: 9, c: '#79ad3d' },
    { x: -5, y: -35, rx: 7, ry: 5.5, c: '#a6d252' },
    { x: 5, y: -29, rx: 6, ry: 5, c: '#96c449' },
  ];
  for (const p of puffs) {
    ctx.fillStyle = flash ? '#ffffff' : p.c;
    ctx.beginPath();
    ctx.ellipse(p.x + sway, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCherryTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 1.65 + wx * 0.05) * 1.8;
  drawTreeShadow(ctx, 21, 9);

  // Fallen pink petals on the ground beneath the sakura tree
  if (!flash) {
    ctx.fillStyle = 'rgba(247, 174, 206, 0.72)';
    ctx.fillRect(-14, 3, 2.5, 1.8);
    ctx.fillRect(10, 5, 2.2, 1.8);
    ctx.fillRect(-5, 7, 2.4, 1.6);
  }

  // Graceful curved dark-bark trunk
  ctx.fillStyle = flash ? '#ffffff' : '#4a3235';
  ctx.strokeStyle = '#241618';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-6, 4);
  ctx.quadraticCurveTo(-2, -6, -3.5, -19);
  ctx.lineTo(3.5, -19);
  ctx.quadraticCurveTo(3.5, -6, 6.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = alpha;
  const layers = [
    { x: -12, y: -21, rx: 11, ry: 8, c: '#b85c84' },
    { x: 11, y: -20, rx: 11, ry: 7.5, c: '#b85c84' },
    { x: 0, y: -25, rx: 14, ry: 9.5, c: '#d97aa4' },
    { x: -10, y: -25, rx: 10, ry: 7.5, c: '#f09bc0' },
    { x: 9, y: -24, rx: 10, ry: 7, c: '#f09bc0' },
    { x: 0, y: -32, rx: 13, ry: 9, c: '#f7b2d0' },
    { x: -5, y: -35, rx: 8, ry: 5.5, c: '#ffd4e7' },
    { x: 5, y: -31, rx: 6.5, ry: 4.5, c: '#ffd4e7' },
  ];
  for (const l of layers) {
    ctx.fillStyle = flash ? '#ffffff' : l.c;
    ctx.beginPath();
    ctx.ellipse(l.x + sway, l.y, l.rx, l.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAutumnTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 1.55 + wx * 0.05) * 1.7;
  drawTreeShadow(ctx, 20, 8.5);

  if (!flash) {
    ctx.fillStyle = 'rgba(218, 114, 42, 0.72)';
    ctx.fillRect(-13, 4, 3, 2);
    ctx.fillRect(11, 5, 2.8, 1.8);
  }

  ctx.fillStyle = flash ? '#ffffff' : '#573923';
  ctx.strokeStyle = '#24160c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-6, 4);
  ctx.lineTo(-3.8, -18);
  ctx.lineTo(3.8, -18);
  ctx.lineTo(6.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = alpha;
  const isCrimson = h > 0.55;
  const dark = isCrimson ? '#8a2b20' : '#9c4319';
  const mid = isCrimson ? '#c7482d' : '#d66e26';
  const hi = isCrimson ? '#f0873c' : '#f5b33d';

  const drawC = (x: number, y: number, rx: number, ry: number, c: string) => {
    ctx.fillStyle = flash ? '#ffffff' : c;
    ctx.beginPath();
    ctx.ellipse(x + sway, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawC(-11, -21, 11, 8, dark);
  drawC(11, -20, 10.5, 7.5, dark);
  drawC(0, -25, 13.5, 9.5, dark);
  drawC(-9, -25, 10, 7.5, mid);
  drawC(9, -24, 9.5, 7, mid);
  drawC(0, -32, 13, 9.5, mid);
  drawC(-5, -35, 8, 5.5, hi);
  drawC(5, -31, 6, 4.5, hi);
  ctx.restore();
}

function drawWillowTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 1.4 + wx * 0.04) * 2.2;
  drawTreeShadow(ctx, 22, 9.5);

  ctx.fillStyle = flash ? '#ffffff' : '#4a4332';
  ctx.beginPath();
  ctx.moveTo(-7.5, 4);
  ctx.quadraticCurveTo(-4, -8, -4.5, -20);
  ctx.lineTo(4.5, -20);
  ctx.quadraticCurveTo(5, -8, 8, 4);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = alpha;
  // Dome crown
  ctx.fillStyle = flash ? '#ffffff' : '#355c3c';
  ctx.beginPath();
  ctx.ellipse(sway * 0.6, -26, 17, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#53824d';
  ctx.beginPath();
  ctx.ellipse(-3 + sway * 0.6, -30, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cascading weeping willow vine curtains
  ctx.strokeStyle = flash ? '#ffffff' : '#639457';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  for (let i = -3; i <= 3; i++) {
    const vx = i * 4.5;
    const len = 18 - Math.abs(i) * 1.6;
    ctx.beginPath();
    ctx.moveTo(vx + sway * 0.5, -22);
    ctx.quadraticCurveTo(vx + sway * 1.1, -22 + len * 0.55, vx + sway * 1.45, -22 + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBambooCluster(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 2.1 + wx * 0.08) * 1.8;
  drawTreeShadow(ctx, 13, 5.5);

  ctx.save();
  ctx.globalAlpha = alpha;
  const stalks = [
    { x: -6, h: 32, lean: -2 },
    { x: 0, h: 39, lean: 1 },
    { x: 6, h: 29, lean: 2.5 },
  ];
  for (const s of stalks) {
    ctx.strokeStyle = flash ? '#ffffff' : '#4a8538';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, 3);
    ctx.quadraticCurveTo(s.x + s.lean * 0.5 + sway * 0.4, -s.h * 0.5, s.x + s.lean + sway, -s.h);
    ctx.stroke();

    // Bamboo segment rings
    if (!flash) {
      ctx.strokeStyle = '#a8d96e';
      ctx.lineWidth = 1.2;
      for (let y = -7; y > -s.h + 4; y -= 8) {
        const ratio = -y / s.h;
        const bx = s.x + (s.lean + sway) * ratio;
        ctx.beginPath();
        ctx.moveTo(bx - 2, y);
        ctx.lineTo(bx + 2, y);
        ctx.stroke();
      }
    }

    // Pointed bamboo leaf sprays at top
    const tx = s.x + s.lean + sway;
    const ty = -s.h;
    ctx.fillStyle = flash ? '#ffffff' : '#6fb346';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(tx + dir * 5.5, ty + 2, 5.5, 2.0, dir * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(tx + dir * 4.5, ty + 7, 4.8, 1.8, dir * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean,
  alpha: number
): void {
  const sway = Math.sin(elapsed * 1.7 + wx * 0.05) * 1.8;
  drawTreeShadow(ctx, 18, 7.5);

  // Curved banded trunk
  ctx.strokeStyle = flash ? '#ffffff' : '#855f39';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, 4);
  ctx.quadraticCurveTo(6, -12, 3 + sway * 0.6, -29);
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = 3 + sway * 0.6;
  const cy = -30;
  // Coconuts
  if (!flash) {
    ctx.fillStyle = '#5a381e';
    ctx.beginPath();
    ctx.arc(cx - 2.5, cy + 3, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + 2.5, cy + 3.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arching tropical palm fronds
  const angles = [-2.6, -1.9, -1.1, -0.4, 0.35, 2.7];
  for (const a of angles) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a + sway * 0.03);
    ctx.fillStyle = flash ? '#ffffff' : '#4f8c35';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(9, -5, 17, 1);
    ctx.quadraticCurveTo(9, 2.5, 0, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#79b848';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8, -4, 14, -0.5);
    ctx.quadraticCurveTo(7, -1, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawDeadTree(
  ctx: CanvasRenderingContext2D,
  _elapsed: number,
  _wx: number,
  _h: number,
  flash: boolean,
  alpha: number
): void {
  drawTreeShadow(ctx, 14, 6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = flash ? '#ffffff' : '#3a2d2b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.quadraticCurveTo(-2, -10, 0, -24);
  ctx.stroke();

  // Gnarled twisted branches
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-1, -14);
  ctx.quadraticCurveTo(-9, -18, -12, -26);
  ctx.moveTo(1, -18);
  ctx.quadraticCurveTo(10, -22, 13, -30);
  ctx.moveTo(0, -22);
  ctx.lineTo(-4, -33);
  ctx.stroke();

  // Tiny glowing ember / moss accents
  if (!flash) {
    ctx.fillStyle = '#ff7b3b';
    ctx.beginPath();
    ctx.arc(-11, -25, 1.5, 0, Math.PI * 2);
    ctx.arc(12, -29, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBerryShrub(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean,
  richBerries: boolean
): void {
  const sway = Math.sin(elapsed * 2.1 + wx * 0.1) * 0.9;
  ctx.fillStyle = 'rgba(14, 22, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(1, 3.5, 11.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Multi-leaf layered rosette shrub (replaces ugly 3-circle blobs!)
  const leaves = [
    { x: -7, y: -1, rx: 6, ry: 4.2, a: -0.3, c: '#2d5724' },
    { x: 7, y: -1, rx: 6, ry: 4.2, a: 0.3, c: '#2d5724' },
    { x: 0, y: -2, rx: 7.5, ry: 5, a: 0, c: '#3d702c' },
    { x: -5, y: -5.5, rx: 5.5, ry: 4, a: -0.2, c: '#4d8734' },
    { x: 5, y: -5, rx: 5.2, ry: 3.8, a: 0.2, c: '#4d8734' },
    { x: 0, y: -8, rx: 6, ry: 4.5, a: 0, c: '#6ba342' },
  ];
  for (const lf of leaves) {
    ctx.fillStyle = flash ? '#ffffff' : lf.c;
    ctx.beginPath();
    ctx.ellipse(lf.x + sway, lf.y, lf.rx, lf.ry, lf.a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy red/blueberry clusters!
  if (!flash) {
    const berryColor = h > 0.55 && richBerries ? '#5898ff' : '#e8435a';
    const pts = richBerries
      ? [
          [-5, -5],
          [-2, -8],
          [3, -7],
          [6, -3.5],
          [0, -3],
        ]
      : [
          [-4, -5.5],
          [2, -7.5],
          [5, -3.5],
        ];
    for (const [bx, by] of pts) {
      ctx.fillStyle = berryColor;
      ctx.beginPath();
      ctx.arc(bx + sway, by, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(bx + sway - 0.8, by - 0.9, 0.9, 0.9);
    }
  }
}

function drawFern(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean
): void {
  const sway = Math.sin(elapsed * 2.4 + wx * 0.12) * 0.08;
  ctx.fillStyle = 'rgba(14, 22, 14, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const fronds = [-1.1, -0.55, 0, 0.55, 1.1];
  for (let i = 0; i < fronds.length; i++) {
    ctx.save();
    ctx.rotate(fronds[i] + sway);
    ctx.fillStyle = flash ? '#ffffff' : i % 2 === 0 ? '#396e2c' : '#5ca140';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-3.2, -5, 0, -12);
    ctx.quadraticCurveTo(3.2, -5, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawWildflowerCluster(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean
): void {
  const sway = Math.sin(elapsed * 2.6 + wx * 0.1) * 1.1;
  const stems = [
    { x: -5, h: 9, c: h > 0.5 ? '#ffdf6b' : '#f79bc4' },
    { x: 0, h: 12, c: h > 0.35 ? '#ffffff' : '#96d8ff' },
    { x: 5, h: 8, c: h > 0.6 ? '#ffb36b' : '#ffdf6b' },
  ];
  for (const s of stems) {
    ctx.strokeStyle = flash ? '#ffffff' : '#4a7f31';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(s.x, 3);
    ctx.quadraticCurveTo(s.x + sway * 0.5, 3 - s.h * 0.5, s.x + sway, 3 - s.h);
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : s.c;
    ctx.beginPath();
    ctx.arc(s.x + sway, 3 - s.h, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (!flash) {
      ctx.fillStyle = '#e89b2d';
      ctx.beginPath();
      ctx.arc(s.x + sway, 3 - s.h, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMushroomCluster(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean
): void {
  ctx.fillStyle = 'rgba(14, 22, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 3.5, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const glowing = h > 0.55;
  const capCol = flash ? '#ffffff' : glowing ? '#73e2d8' : '#d14c45';
  const spotCol = glowing ? '#d4fffb' : '#fff4dc';

  if (glowing && !flash) {
    const pulse = 0.22 + Math.sin(elapsed * 3.1 + wx) * 0.1;
    ctx.fillStyle = `rgba(115, 226, 216, ${pulse})`;
    ctx.beginPath();
    ctx.ellipse(0, -4, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const shrooms = [
    { x: -4.5, y: 1, s: 0.72 },
    { x: 4.5, y: 2, s: 0.62 },
    { x: 0, y: 2.5, s: 1.0 },
  ];
  for (const m of shrooms) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(m.s, m.s);
    // Stem
    ctx.fillStyle = flash ? '#ffffff' : '#ede0c8';
    ctx.fillRect(-2.2, -6, 4.4, 7);
    // Cap
    ctx.fillStyle = capCol;
    ctx.beginPath();
    ctx.arc(0, -6, 6.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    if (!flash) {
      ctx.fillStyle = spotCol;
      ctx.beginPath();
      ctx.arc(-2.5, -8.5, 1.1, 0, Math.PI * 2);
      ctx.arc(2.2, -7.8, 1.0, 0, Math.PI * 2);
      ctx.arc(0.3, -10, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawReedCluster(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  _h: number,
  flash: boolean
): void {
  const sway = Math.sin(elapsed * 2.5 + wx * 0.1) * 1.5;
  const reeds = [-5, -1.5, 2, 5.5];
  for (let i = 0; i < reeds.length; i++) {
    const rx = reeds[i];
    const rh = 11 + (i % 2) * 5;
    ctx.strokeStyle = flash ? '#ffffff' : '#4a7a33';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rx, 3);
    ctx.quadraticCurveTo(rx + sway * 0.5, 3 - rh * 0.5, rx + sway, 3 - rh);
    ctx.stroke();
    if (i % 2 === 1 && !flash) {
      ctx.fillStyle = '#6c4223';
      ctx.beginPath();
      ctx.ellipse(rx + sway, 3 - rh + 2, 1.7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCactus(ctx: CanvasRenderingContext2D, h: number, flash: boolean): void {
  ctx.fillStyle = 'rgba(42, 32, 18, 0.3)';
  ctx.beginPath();
  ctx.ellipse(1, 4, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const col = flash ? '#ffffff' : '#4e8a42';
  const hi = flash ? '#ffffff' : '#73b359';
  ctx.fillStyle = col;
  ctx.strokeStyle = '#1f3b1a';
  ctx.lineWidth = 1.2;

  // Main column
  ctx.beginPath();
  ctx.roundRect(-4, -22, 8, 25, 4);
  ctx.fill();
  ctx.stroke();

  // Left arm
  ctx.beginPath();
  ctx.roundRect(-10, -16, 6, 4.5, 2);
  ctx.roundRect(-10, -20, 4.5, 8, 2.2);
  ctx.fill();
  ctx.stroke();

  // Right arm
  ctx.beginPath();
  ctx.roundRect(4, -13, 6, 4.5, 2);
  ctx.roundRect(5.5, -18, 4.5, 9, 2.2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = hi;
    ctx.fillRect(-1.5, -20, 1.8, 20);
    if (h > 0.5) {
      ctx.fillStyle = '#ff7da8';
      ctx.beginPath();
      ctx.arc(0, -23, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMossLog(ctx: CanvasRenderingContext2D, _h: number, flash: boolean): void {
  ctx.fillStyle = 'rgba(14, 22, 14, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ? '#ffffff' : '#634329';
  ctx.strokeStyle = '#24170c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-13, -3, 26, 7.5, 3.5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Cut end rings
    ctx.fillStyle = '#b58d5e';
    ctx.beginPath();
    ctx.ellipse(12, 0.7, 2.6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Lush green moss patches on top
    ctx.fillStyle = '#5d943c';
    ctx.beginPath();
    ctx.ellipse(-5, -2.5, 5.5, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(3, -2.2, 4.2, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRockBoulder(
  ctx: CanvasRenderingContext2D,
  h: number,
  flash: boolean,
  variant: 'stone' | 'copper' | 'iron' | 'gold' | 'obsidian',
  elapsed: number
): void {
  ctx.fillStyle = 'rgba(14, 20, 14, 0.35)';
  ctx.beginPath();
  ctx.ellipse(1.5, 4.5, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const palettes = {
    stone: { dark: '#545954', mid: '#797f77', hi: '#a3aba0', vein: '#5f873c' },
    copper: { dark: '#4f4c49', mid: '#716c66', hi: '#948e87', vein: '#de7e3e' },
    iron: { dark: '#434952', mid: '#636c78', hi: '#8b96a3', vein: '#c4d8e8' },
    gold: { dark: '#4d4843', mid: '#6f6961', hi: '#968f84', vein: '#ffd24c' },
    obsidian: { dark: '#1c1526', mid: '#322442', hi: '#523b6b', vein: '#ff6d38' },
  };
  const pal = palettes[variant];

  // Faceted 2.5D boulder polygon
  ctx.fillStyle = flash ? '#ffffff' : pal.mid;
  ctx.strokeStyle = '#1e201e';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-12, 4);
  ctx.lineTo(-10, -6);
  ctx.lineTo(-2, -13);
  ctx.lineTo(8, -10);
  ctx.lineTo(12, -2);
  ctx.lineTo(10, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Shaded right facet
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(8, -10);
    ctx.lineTo(12, -2);
    ctx.lineTo(10, 4.5);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    // Sunlit top-left facet
    ctx.fillStyle = pal.hi;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-2, -12);
    ctx.lineTo(4, -8);
    ctx.lineTo(-2, -2);
    ctx.closePath();
    ctx.fill();

    // Metallic ore nuggets / moss tuft
    if (variant === 'stone') {
      if (h > 0.4) {
        ctx.fillStyle = pal.vein;
        ctx.beginPath();
        ctx.ellipse(-6, 3, 4.5, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = pal.vein;
      const chunks = [
        [-5, -4, 3.2, 2.2],
        [3, -6, 3.5, 2.4],
        [1, 0, 3.0, 2.0],
        [-3, 1, 2.4, 1.8],
      ];
      for (const [ox, oy, ow, oh] of chunks) {
        ctx.beginPath();
        ctx.ellipse(ox, oy, ow, oh, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Animated sparkle glint on gold / obsidian / iron!
      if (variant === 'gold' || variant === 'obsidian' || variant === 'iron') {
        const gl = 0.45 + Math.sin(elapsed * 3.8 + h * 10) * 0.45;
        ctx.fillStyle = `rgba(255, 250, 210, ${gl})`;
        ctx.fillRect(2, -7.5, 2.2, 2.2);
      }
    }
  }
}

function drawCrystalSpire(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  wx: number,
  h: number,
  flash: boolean,
  isAmethyst: boolean
): void {
  const pulse = 0.55 + Math.sin(elapsed * 3.2 + wx * 0.08) * 0.35;
  const glowCol = isAmethyst ? `rgba(196, 126, 255, ${0.26 * pulse})` : `rgba(116, 232, 248, ${0.26 * pulse})`;
  ctx.fillStyle = glowCol;
  ctx.beginPath();
  ctx.ellipse(0, 1, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const dark = flash ? '#eeeeee' : isAmethyst ? '#6a3ca8' : '#2e8fa8';
  const main = flash ? '#ffffff' : isAmethyst ? '#a96cf5' : '#65d6ed';
  const hi = flash ? '#ffffff' : isAmethyst ? '#e3c4ff' : '#ccf8ff';

  const drawShard = (x: number, y: number, w: number, sh: number, tilt: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = main;
    ctx.strokeStyle = '#1b1d2e';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.lineTo(-w * 0.65, -sh * 0.72);
    ctx.lineTo(0, -sh);
    ctx.lineTo(w * 0.7, -sh * 0.68);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(0, -sh);
      ctx.lineTo(w * 0.7, -sh * 0.68);
      ctx.lineTo(w, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.moveTo(-w * 0.55, -sh * 0.65);
      ctx.lineTo(0, -sh * 0.94);
      ctx.lineTo(0, -sh * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  drawShard(-6, 3, 3.8, 12 + h * 3, -0.28);
  drawShard(6.5, 3, 3.5, 11 + h * 2, 0.3);
  drawShard(0, 3.5, 5.2, 18 + h * 3, 0.03);
}

/**
 * Draws a rich 2.5D carved rocky Mine Entrance with heavy wooden support arch,
 * flickering hanging lantern, railway tracks, and an ore-filled minecart!
 */
export function drawMineEntrance(
  ctx: CanvasRenderingContext2D,
  mine: WorldMine,
  elapsed: number
): void {
  ctx.save();
  ctx.translate(mine.x, mine.y);

  const accent =
    mine.tier === 'oro'
      ? '#ffd24c'
      : mine.tier === 'cristal'
        ? '#b87cff'
        : mine.tier === 'obsidiana'
          ? '#ff6b35'
          : mine.tier === 'cobre'
            ? '#e38749'
            : '#8ad4f5';

  // Ground shadow
  ctx.fillStyle = 'rgba(14, 18, 14, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 42, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rocky cliff mound surrounding the mine portal
  ctx.fillStyle = '#5c5a55';
  ctx.strokeStyle = '#1f1c19';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-38, 10);
  ctx.lineTo(-34, -14);
  ctx.lineTo(-20, -30);
  ctx.lineTo(2, -35);
  ctx.lineTo(24, -28);
  ctx.lineTo(36, -11);
  ctx.lineTo(38, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit stone ridge facets + mossy grass cap
  ctx.fillStyle = '#7c7972';
  ctx.beginPath();
  ctx.moveTo(-30, -10);
  ctx.lineTo(-18, -28);
  ctx.lineTo(2, -33);
  ctx.lineTo(8, -18);
  ctx.lineTo(-14, -12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = mine.tier === 'obsidiana' ? '#4a2b2b' : '#537c34';
  ctx.beginPath();
  ctx.ellipse(-6, -30, 16, 5.5, -0.1, 0, Math.PI * 2);
  ctx.ellipse(12, -26, 11, 4.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Dark deep subterranean cave tunnel mouth
  ctx.fillStyle = '#121015';
  ctx.beginPath();
  ctx.moveTo(-15, 10);
  ctx.lineTo(-15, -10);
  ctx.arc(0, -10, 15, Math.PI, 0);
  ctx.lineTo(15, 10);
  ctx.closePath();
  ctx.fill();

  // Heavy wooden mine support beams & crossbeam
  ctx.fillStyle = '#734d2c';
  ctx.strokeStyle = '#24160b';
  ctx.lineWidth = 1.3;
  ctx.fillRect(-18, -14, 5, 25);
  ctx.strokeRect(-18, -14, 5, 25);
  ctx.fillRect(13, -14, 5, 25);
  ctx.strokeRect(13, -14, 5, 25);
  ctx.fillStyle = '#8a5d36';
  ctx.fillRect(-21, -19, 42, 6);
  ctx.strokeRect(-21, -19, 42, 6);

  // Railway tracks emerging from the tunnel
  ctx.fillStyle = '#5e4128';
  for (let ty = 6; ty <= 22; ty += 5) {
    ctx.fillRect(-10, ty, 20, 2.2);
  }
  ctx.strokeStyle = '#9aa6b0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 3);
  ctx.lineTo(-6, 25);
  ctx.moveTo(6, 3);
  ctx.lineTo(6, 25);
  ctx.stroke();

  // Glittering ore pile beside entrance
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(-24, 9, 4, 0, Math.PI * 2);
  ctx.arc(-20, 11, 3.2, 0, Math.PI * 2);
  ctx.arc(24, 10, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Flickering warm hanging lantern on the arch
  const flick = 0.85 + Math.sin(elapsed * 9.5 + mine.x) * 0.15;
  ctx.fillStyle = `rgba(255, 198, 86, ${0.26 * flick})`;
  ctx.beginPath();
  ctx.arc(0, -8, 16 * flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd966';
  ctx.fillRect(-2, -13, 4, 5.5);

  // Crisp floating mine nameplate with generous breathing room
  ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(18, 15, 12, 0.86)';
  const tw = ctx.measureText(mine.name).width + 12;
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5, -47, tw, 12.5, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.28)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillText(mine.name, 0, -38);

  ctx.restore();
}

/**
 * Draws living animated water details across visible water tiles:
 * sunlit ripple glints, floating lily pads with lotus flowers, and swimming koi fish!
 */
export function drawAnimatedWaterLife(
  ctx: CanvasRenderingContext2D,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
  elapsed: number,
  seed: number,
  isWaterTile: (gx: number, gy: number) => boolean
): void {
  // Sample deterministic water spots on a 3-tile stride for silky 60fps performance
  const step = 3;
  const startX = Math.floor(minTx / step) * step;
  const startY = Math.floor(minTy / step) * step;

  for (let gy = startY; gy <= maxTy; gy += step) {
    for (let gx = startX; gx <= maxTx; gx += step) {
      if (!isWaterTile(gx, gy)) continue;
      const h1 = hash2D(gx, gy, seed + 1901);
      const h2 = hash2D(gx + 11, gy - 7, seed + 2309);
      const wx = (gx + 0.5 + (h1 - 0.5) * 1.4) * TILE_SIZE;
      const wy = (gy + 0.5 + (h2 - 0.5) * 1.4) * TILE_SIZE;

      // Animated shimmering wave glint
      const drift = Math.sin(elapsed * 1.9 + gx * 0.8 + gy * 0.5) * 3.5;
      const glintAlpha = 0.16 + Math.max(0, Math.sin(elapsed * 2.4 + h1 * 12)) * 0.22;
      ctx.fillStyle = `rgba(222, 248, 244, ${glintAlpha})`;
      ctx.fillRect(wx - 6 + drift, wy, 11, 1.4);

      // Floating lily pads & lotus blossoms on calm lake tiles
      if (h1 > 0.72) {
        const bob = Math.sin(elapsed * 1.6 + h2 * 8) * 0.9;
        ctx.fillStyle = '#3d7d40';
        ctx.beginPath();
        ctx.arc(wx, wy + bob, 5.2, 0.25, Math.PI * 2 - 0.25);
        ctx.lineTo(wx, wy + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#5fa852';
        ctx.beginPath();
        ctx.arc(wx - 1, wy + bob - 0.8, 3.2, 0.4, Math.PI * 1.7);
        ctx.fill();

        if (h2 > 0.58) {
          // Pink lotus blossom
          ctx.fillStyle = '#ff9ec2';
          ctx.beginPath();
          ctx.arc(wx + 0.5, wy + bob - 1.2, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe588';
          ctx.beginPath();
          ctx.arc(wx + 0.5, wy + bob - 1.2, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (h1 < 0.16) {
        // Swimming Koi fish beneath the surface!
        const ang = elapsed * 0.75 + h2 * 6.28;
        const fx = wx + Math.cos(ang) * 11;
        const fy = wy + Math.sin(ang) * 7;
        const heading = Math.atan2(Math.cos(ang) * 7, -Math.sin(ang) * 11);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(heading);
        ctx.fillStyle = h2 > 0.5 ? 'rgba(245, 128, 62, 0.62)' : 'rgba(250, 240, 224, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Swishing tail
        const wag = Math.sin(elapsed * 9 + h1 * 10) * 1.4;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(-7.5, -2 + wag);
        ctx.lineTo(-7.5, 2 + wag);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }
}
