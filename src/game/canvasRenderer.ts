import { ColonyState, getHeroMichi, matchesCommandTarget } from './colonySim';
import { EnemyEntity } from './gameEngine';
import { getMichiDef, getStructureDef, KingdomStructureInstance, MichiOrderKind, StructureKind } from './michiData';
import { drawMichiSprite } from './michiSprites';
import { isPhotoCutoutMichi } from './michiCutouts';
import {
  BIOME_PALETTE,
  CHUNK_PX,
  CHUNK_TILES,
  hash2D,
  ResourceInstance,
  TILE_SIZE,
  WeatherMode,
  WorldGen,
} from './worldGen';
import {
  drawAnimatedWaterLife,
  drawMineEntrance,
  drawPainterlyResource,
} from './worldArt';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  life: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface TreasureChest {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  loot: Record<string, number>;
}

export interface RenderState {
  worldGen: WorldGen;
  cameraX: number;
  cameraY: number;
  elapsed: number;
  time: number;
  nightDarkness: number;
  weather: WeatherMode;
  chunks: Map<string, ResourceInstance[]>;
  structures: KingdomStructureInstance[];
  chests: TreasureChest[];
  colony: ColonyState;
  enemies: EnemyEntity[];
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  abilityRings: Array<{ x: number; y: number; radius: number; maxRadius: number; color: string; life: number; maxLife: number }>;
  rainbowTrail: Array<{ x: number; y: number; life: number }>;
  heroAttackSwing: number;
  buildMode: boolean;
  buildKind: StructureKind;
  pointerWorldX: number;
  pointerWorldY: number;
  pendingOrder: MichiOrderKind | null;
}

interface DrawItem {
  y: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

export class CanvasRenderer {
  public zoom = 1.56;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private chunkCanvasCache = new Map<string, HTMLCanvasElement>();
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 256;
    this.lightCanvas.height = 144;
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) throw new Error('Lighting canvas unavailable');
    this.lightCtx = lctx;
  }

  public resetWorldCache(): void {
    this.chunkCanvasCache.clear();
  }

  private ensureSize(): { w: number; h: number } {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(320, Math.round(rect.width * dpr));
    const targetH = Math.max(240, Math.round(rect.height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  private getOrBakeChunk(worldGen: WorldGen, cx: number, cy: number): HTMLCanvasElement {
    const key = `${cx},${cy}`;
    const existing = this.chunkCanvasCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = CHUNK_PX;
    c.height = CHUNK_PX;
    const g = c.getContext('2d')!;
    const baseTx = cx * CHUNK_TILES;
    const baseTy = cy * CHUNK_TILES;

    // Pass 1: Smooth continuous base biome / water fill (no harsh checker grid!)
    for (let ty = 0; ty < CHUNK_TILES; ty++) {
      for (let tx = 0; tx < CHUNK_TILES; tx++) {
        const gx = baseTx + tx;
        const gy = baseTy + ty;
        const tile = worldGen.sample(gx, gy);
        const pal = BIOME_PALETTE[tile.biome];
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;

        if (tile.water) {
          g.fillStyle = pal.base;
          g.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          // Smooth organic water depth ripples & sunlit reflections
          const w1 = hash2D(gx, gy, worldGen.seed + 211);
          const w2 = hash2D(gx + 3, gy - 2, worldGen.seed + 419);
          g.fillStyle = 'rgba(132, 168, 160, 0.16)';
          g.beginPath();
          g.ellipse(px + w1 * 18 + 3, py + w2 * 16 + 4, 11, 5, 0.1, 0, Math.PI * 2);
          g.fill();
          if (w1 > 0.72) {
            // Submerged mossy riverbed pebble
            g.fillStyle = 'rgba(38, 56, 52, 0.34)';
            g.beginPath();
            g.ellipse(px + 12, py + 13, 6.5, 4, 0.2, 0, Math.PI * 2);
            g.fill();
          }
          if (w2 > 0.65) {
            g.fillStyle = 'rgba(198, 224, 214, 0.18)';
            g.fillRect(px + 3, py + 10 + Math.floor(w1 * 6), 13, 1.5);
          }
        } else {
          // Uniform smooth biome base, then layered organic painterly dabs
          g.fillStyle = pal.base;
          g.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // Pass 2: Painterly organic texture dabs, warm dirt path blending, and dense HD-2D grass tufts!
    for (let ty = 0; ty < CHUNK_TILES; ty++) {
      for (let tx = 0; tx < CHUNK_TILES; tx++) {
        const gx = baseTx + tx;
        const gy = baseTy + ty;
        const tile = worldGen.sample(gx, gy);
        if (tile.water) continue;

        const pal = BIOME_PALETTE[tile.biome];
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        const h1 = hash2D(gx, gy, worldGen.seed + 313);
        const h2 = hash2D(gx * 3 + 1, gy * 5 + 2, worldGen.seed + 617);

        // Soft organic biome-seam & shoreline blending so borders look hand-painted instead of rigid 24px squares!
        const leftTile = worldGen.sample(gx - 1, gy);
        const topTile = worldGen.sample(gx, gy - 1);
        if (!leftTile.water && leftTile.biome !== tile.biome) {
          const lpal = BIOME_PALETTE[leftTile.biome];
          g.fillStyle = lpal.base;
          g.beginPath();
          g.ellipse(px + 2, py + 7 + h1 * 10, 7 + h2 * 4, 10 + h1 * 4, 0, 0, Math.PI * 2);
          g.fill();
        }
        if (!topTile.water && topTile.biome !== tile.biome) {
          const tpal = BIOME_PALETTE[topTile.biome];
          g.fillStyle = tpal.base;
          g.beginPath();
          g.ellipse(px + 7 + h2 * 10, py + 2, 10 + h1 * 4, 7 + h2 * 4, 0, 0, Math.PI * 2);
          g.fill();
        }

        // Soft organic sunlit & shadow canopy mottling across tiles (kills grid lines!)
        g.fillStyle = h1 > 0.5 ? pal.alt : pal.dark;
        g.globalAlpha = 0.28;
        g.beginPath();
        g.ellipse(
          px + 5 + h1 * 14,
          py + 5 + h2 * 14,
          14 + h1 * 7,
          10 + h2 * 6,
          h1 * 2.4,
          0,
          Math.PI * 2
        );
        g.fill();
        g.globalAlpha = 1;

        // Smooth hand-painted forest trail along the 4 open roads & subtle warm hearthstone earth around campfire!
        const distCamp = Math.hypot(gx, gy + 1.4);
        const onRoad = worldGen.isOnOpenRoad(gx, gy);

        if (distCamp < 1.9 && !onRoad) {
          // Soft circular worn earth hearth beneath the starter campfire
          g.fillStyle = '#b99762';
          g.globalAlpha = 0.72;
          g.beginPath();
          g.ellipse(px + 12, py + 12, 13, 11, h1, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;
          continue;
        }

        if (onRoad) {
          const roadBase = '#bfa06b';
          const roadEdge = '#a68755';
          // Smooth continuous roadbed fill (no ugly caterpillar circles!)
          g.fillStyle = roadBase;
          g.fillRect(px, py, TILE_SIZE, TILE_SIZE);

          // Organic grassy encroachment on tiles that sit at the edge of the road
          const nRoad = worldGen.isOnOpenRoad(gx, gy - 1);
          const sRoad = worldGen.isOnOpenRoad(gx, gy + 1);
          const wRoad = worldGen.isOnOpenRoad(gx - 1, gy);
          const eRoad = worldGen.isOnOpenRoad(gx + 1, gy);

          g.fillStyle = pal.base;
          if (!nRoad) {
            g.fillRect(px, py, TILE_SIZE, 4 + Math.floor(h1 * 3));
            g.beginPath();
            g.ellipse(px + 6 + h2 * 12, py + 5, 7, 3.5, 0, 0, Math.PI * 2);
            g.fill();
          }
          if (!sRoad) {
            g.fillRect(px, py + TILE_SIZE - 5 - Math.floor(h2 * 3), TILE_SIZE, 8);
            g.beginPath();
            g.ellipse(px + 6 + h1 * 12, py + TILE_SIZE - 5, 7, 3.5, 0, 0, Math.PI * 2);
            g.fill();
          }
          if (!wRoad) {
            g.fillRect(px, py, 4 + Math.floor(h2 * 3), TILE_SIZE);
            g.beginPath();
            g.ellipse(px + 5, py + 6 + h1 * 12, 3.5, 7, 0, 0, Math.PI * 2);
            g.fill();
          }
          if (!eRoad) {
            g.fillRect(px + TILE_SIZE - 5 - Math.floor(h1 * 3), py, 8, TILE_SIZE);
            g.beginPath();
            g.ellipse(px + TILE_SIZE - 5, py + 6 + h2 * 12, 3.5, 7, 0, 0, Math.PI * 2);
            g.fill();
          }

          // Subtle worn earth grain & warm flagstones
          g.fillStyle = roadEdge;
          g.globalAlpha = 0.35;
          g.beginPath();
          g.ellipse(px + 7 + h1 * 10, py + 7 + h2 * 10, 6.5, 4.2, h1, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;

          if (h1 > 0.66) {
            g.fillStyle = '#9c9280';
            g.beginPath();
            g.ellipse(px + 7 + h2 * 10, py + 7 + h1 * 9, 3.4, 2.2, h2 * 0.6, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#c4baa6';
            g.beginPath();
            g.ellipse(px + 6.5 + h2 * 10, py + 6.5 + h1 * 9, 2.0, 1.2, h2 * 0.6, 0, Math.PI * 2);
            g.fill();
          }
          continue;
        }

        // Biome-specific organic ground details (grass blades, petals, autumn leaves, snowdrifts, crystal dust)
        if (tile.biome === 'meadow' || tile.biome === 'forest' || tile.biome === 'cherry' || tile.biome === 'swamp') {
          const tuftCount = h1 > 0.35 ? 3 : 2;
          for (let k = 0; k < tuftCount; k++) {
            const txOff = ((h1 * 31 + k * 7.3) % 1) * 18 + 3;
            const tyOff = ((h2 * 29 + k * 9.1) % 1) * 18 + 4;
            g.fillStyle = k === 0 ? pal.dark : pal.alt;
            g.fillRect(px + txOff, py + tyOff - 3, 1.6, 4.2);
            g.fillRect(px + txOff + 2.2, py + tyOff - 4.2, 1.6, 5.2);
            g.fillRect(px + txOff + 4.3, py + tyOff - 2.4, 1.5, 3.6);
          }
          if (h1 > 0.78) {
            g.fillStyle = pal.accent;
            g.beginPath();
            g.arc(px + 5 + h2 * 13, py + 6 + h1 * 11, tile.biome === 'cherry' ? 1.8 : 1.5, 0, Math.PI * 2);
            g.fill();
          }
        } else if (tile.biome === 'autumn' && h1 > 0.55) {
          g.fillStyle = h2 > 0.5 ? '#e07b34' : '#f0b844';
          g.beginPath();
          g.ellipse(px + 6 + h1 * 12, py + 6 + h2 * 12, 2.6, 1.4, h1 * 3, 0, Math.PI * 2);
          g.fill();
        } else if (tile.biome === 'desert' && h1 > 0.62) {
          g.fillStyle = 'rgba(248, 232, 182, 0.35)';
          g.fillRect(px + 3, py + 8 + h2 * 8, 15, 1.5);
        } else if (tile.biome === 'snow' && h1 > 0.6) {
          g.fillStyle = 'rgba(255, 255, 255, 0.52)';
          g.beginPath();
          g.ellipse(px + 12, py + 12, 9, 4.5, 0.2, 0, Math.PI * 2);
          g.fill();
        } else if (tile.biome === 'crystal' && h1 > 0.72) {
          g.fillStyle = 'rgba(148, 240, 255, 0.55)';
          g.fillRect(px + 6 + h2 * 10, py + 6 + h1 * 10, 2.2, 2.2);
        } else if (tile.biome === 'ember' && h1 > 0.78) {
          g.fillStyle = 'rgba(255, 118, 52, 0.55)';
          g.fillRect(px + 6 + h2 * 10, py + 6 + h1 * 10, 2.4, 1.6);
        }
      }
    }

    // Pass 3: True 2.5D vertical earthen/stone riverbank cliff ledges + shoreline reeds/cattails!
    for (let ty = 0; ty < CHUNK_TILES; ty++) {
      for (let tx = 0; tx < CHUNK_TILES; tx++) {
        const gx = baseTx + tx;
        const gy = baseTy + ty;
        const tile = worldGen.sample(gx, gy);
        if (!tile.water) continue;

        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        const h = hash2D(gx, gy, worldGen.seed + 823);

        const north = worldGen.sample(gx, gy - 1);
        const west = worldGen.sample(gx - 1, gy);
        const east = worldGen.sample(gx + 1, gy);
        const south = worldGen.sample(gx, gy + 1);

        if (!north.water) {
          // Vertical earthen/rocky cliff face dropping into water
          g.fillStyle = '#533f31';
          g.fillRect(px, py, TILE_SIZE, 10);
          g.fillStyle = '#755a44';
          g.fillRect(px, py + 1.5, TILE_SIZE, 4.5);
          // Stone speckles on bank wall
          if (h > 0.45) {
            g.fillStyle = '#8b735c';
            g.fillRect(px + 4 + h * 10, py + 3, 5, 3);
          }
          // Lush overhanging grass lip
          g.fillStyle = '#577c32';
          g.fillRect(px, py, TILE_SIZE, 3);
          g.fillStyle = '#7ea343';
          g.fillRect(px + 2, py, TILE_SIZE - 4, 1.5);
          // Dark water shadow & soft foam line
          g.fillStyle = 'rgba(22, 34, 32, 0.36)';
          g.fillRect(px, py + 10, TILE_SIZE, 3.5);
          g.fillStyle = 'rgba(210, 232, 224, 0.3)';
          g.fillRect(px + 1, py + 11, TILE_SIZE - 2, 1.5);

          // Shoreline reeds / cattails on select bank tiles (like reference!)
          if (h > 0.68) {
            g.fillStyle = '#4e732d';
            g.fillRect(px + 7, py - 5, 1.6, 9);
            g.fillRect(px + 11, py - 7, 1.6, 11);
            g.fillStyle = '#6c4728';
            g.fillRect(px + 10.6, py - 7, 2.4, 3.5);
          }
        }
        if (!west.water) {
          g.fillStyle = '#5c4736';
          g.fillRect(px, py, 5, TILE_SIZE);
          g.fillStyle = '#628438';
          g.fillRect(px, py, 2.5, TILE_SIZE);
          g.fillStyle = 'rgba(210, 232, 224, 0.25)';
          g.fillRect(px + 5, py + 1, 1.6, TILE_SIZE - 2);
        }
        if (!east.water) {
          g.fillStyle = '#4a382a';
          g.fillRect(px + TILE_SIZE - 5, py, 5, TILE_SIZE);
          g.fillStyle = '#52752e';
          g.fillRect(px + TILE_SIZE - 2.5, py, 2.5, TILE_SIZE);
          g.fillStyle = 'rgba(210, 232, 224, 0.25)';
          g.fillRect(px + TILE_SIZE - 6.6, py + 1, 1.6, TILE_SIZE - 2);
        }
        if (!south.water) {
          g.fillStyle = 'rgba(210, 232, 224, 0.26)';
          g.fillRect(px + 1, py + TILE_SIZE - 2.8, TILE_SIZE - 2, 1.8);
          if (h > 0.72) {
            g.fillStyle = '#577a32';
            g.fillRect(px + 9, py + TILE_SIZE - 6, 1.6, 6);
            g.fillRect(px + 12, py + TILE_SIZE - 8, 1.6, 8);
            g.fillStyle = '#6e492a';
            g.fillRect(px + 11.6, py + TILE_SIZE - 8, 2.4, 3);
          }
        }
      }
    }

    if (this.chunkCanvasCache.size > 48) {
      const oldest = this.chunkCanvasCache.keys().next().value;
      if (oldest) this.chunkCanvasCache.delete(oldest);
    }
    this.chunkCanvasCache.set(key, c);
    return c;
  }

  public render(state: RenderState): void {
    const { w, h } = this.ensureSize();
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#2d4438';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-state.cameraX, -state.cameraY);

    const halfW = w / (2 * this.zoom) + 64;
    const halfH = h / (2 * this.zoom) + 64;
    const minCx = Math.floor((state.cameraX - halfW) / CHUNK_PX);
    const maxCx = Math.floor((state.cameraX + halfW) / CHUNK_PX);
    const minCy = Math.floor((state.cameraY - halfH) / CHUNK_PX);
    const maxCy = Math.floor((state.cameraY + halfH) / CHUNK_PX);

    // 1. Draw pre-baked HD-2D terrain chunks (+1px overlap eliminates subpixel seams)
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const baked = this.getOrBakeChunk(state.worldGen, cx, cy);
        ctx.drawImage(baked, cx * CHUNK_PX, cy * CHUNK_PX, CHUNK_PX + 1, CHUNK_PX + 1);
      }
    }

    // 2. Animated water lilies, swimming koi fish, wave glints + stepping stones + boat + bridges
    const minTx = Math.floor((state.cameraX - halfW) / TILE_SIZE);
    const maxTx = Math.ceil((state.cameraX + halfW) / TILE_SIZE);
    const minTy = Math.floor((state.cameraY - halfH) / TILE_SIZE);
    const maxTy = Math.ceil((state.cameraY + halfH) / TILE_SIZE);
    drawAnimatedWaterLife(
      ctx,
      minTx,
      maxTx,
      minTy,
      maxTy,
      state.elapsed,
      state.worldGen.seed,
      (gx, gy) => state.worldGen.isWaterAt(gx, gy)
    );
    this.drawRiverProps(ctx, state);

    // 3. Runic Sanctuary ground magic circle + rainbow trails + ability shockwaves + order marker
    this.drawGroundOverlays(ctx, state);

    // 4. Build Y-sorted draw queue for crisp 2.5D depth
    const drawList: DrawItem[] = [];
    const hero = getHeroMichi(state.colony);

    // Discoverable 2.5D Carved World Mines (with lanterns, tracks & ore piles!)
    for (const mine of state.worldGen.mines) {
      if (
        Math.abs(mine.x - state.cameraX) > halfW + 90 ||
        Math.abs(mine.y - state.cameraY) > halfH + 90
      ) {
        continue;
      }
      drawList.push({
        y: mine.y + 8,
        draw: (c) => drawMineEntrance(c, mine, state.elapsed),
      });
    }

    // Camp Island decorative tent + glowing orange campfire (north island!)
    const campIsland = state.worldGen.campIsland;
    drawList.push({
      y: campIsland.y - 16,
      draw: (c) => this.drawCampTent(c, campIsland.x - 16, campIsland.y - 16),
    });
    drawList.push({
      y: campIsland.y + 4,
      draw: (c) => this.drawCampfireProp(c, campIsland.x + 10, campIsland.y + 4, state.elapsed, 0.9),
    });

    // Resources (painterly 2.5D trees, flora, berry shrubs, faceted rocks & ore veins!)
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const list = state.chunks.get(`${cx},${cy}`);
        if (!list) continue;
        for (const r of list) {
          if (
            Math.abs(r.x - state.cameraX) > halfW + 52 ||
            Math.abs(r.y - state.cameraY) > halfH + 52
          ) {
            continue;
          }
          drawList.push({
            y: r.y,
            draw: (c) => drawPainterlyResource(c, r, state.elapsed, hero.x, hero.y),
          });
        }
      }
    }

    // Treasure chests
    for (const chest of state.chests) {
      drawList.push({
        y: chest.y,
        draw: (c) => this.drawTreasureChest(c, chest, state.elapsed),
      });
    }

    // Kingdom structures (excluding bridges which are drawn flat on water)
    for (const s of state.structures) {
      if (s.kind === 'puente') continue;
      drawList.push({
        y: s.y,
        draw: (c) => this.drawStructure(c, s, state.elapsed),
      });
    }

    // Enemies
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      drawList.push({
        y: e.y,
        draw: (c) => this.drawEnemy(c, e),
      });
    }

    // All Colony Michis + Playable Michi Hero!
    for (const m of state.colony.michis) {
      const isHero = m.instanceId === hero.instanceId;
      const isSelected = matchesCommandTarget(m, state.colony.selectedTarget, hero.instanceId);
      const inShallowWater = state.worldGen.isWaterAt(Math.floor(m.x / TILE_SIZE), Math.floor(m.y / TILE_SIZE));
      drawList.push({
        y: m.y,
        draw: (c) => {
          // Cute animated water ripple ring when wading through shallow lakes/rivers!
          if (inShallowWater) {
            const rip = (state.elapsed * 2.2 + m.x * 0.03) % 1;
            c.strokeStyle = `rgba(218, 248, 246, ${(1 - rip) * 0.68})`;
            c.lineWidth = 1.3;
            c.beginPath();
            c.ellipse(m.x, m.y + 4, 8 + rip * 10, 3.5 + rip * 4.5, 0, 0, Math.PI * 2);
            c.stroke();
          }

          // Subtle ground ring for Hero or Selected Michis
          if (isHero) {
            c.strokeStyle = 'rgba(130, 232, 255, 0.72)';
            c.lineWidth = 1.6;
            c.beginPath();
            c.ellipse(m.x, m.y + 4, 12, 5.2, 0, 0, Math.PI * 2);
            c.stroke();
          } else if (isSelected && state.colony.selectedTarget.scope === 'single') {
            c.strokeStyle = 'rgba(255, 214, 102, 0.9)';
            c.lineWidth = 1.8;
            c.beginPath();
            c.ellipse(m.x, m.y + 4, 12, 5.2, 0, 0, Math.PI * 2);
            c.stroke();
          }

          const isPhoto = isPhotoCutoutMichi(m.defId);

          drawMichiSprite(c, {
            defId: m.defId,
            x: m.x,
            y: m.y,
            animPhase: m.animPhase,
            facingX: m.facingX,
            isMoving: m.state === 'move' || m.state === 'fight',
            isAbilityActive: m.abilityActiveTimer > 0,
            isQuirking: m.state === 'quirk',
            isGiant: m.giantTimer > 0,
            isFloppaMode: m.floppaModeTimer > 0,
            breadLost: m.breadLostTimer > 0,
            isSleeping: m.state === 'sleep',
            hitFlash: m.hitFlash > 0,
            scale: isPhoto ? 1.18 : 1.16,
          });

          // Hero attack slash arc
          if (isHero && state.heroAttackSwing > 0) {
            const ang = Math.atan2(m.facingY, m.facingX);
            c.strokeStyle = 'rgba(255, 240, 192, 0.85)';
            c.lineWidth = 3;
            c.beginPath();
            c.arc(m.x, m.y - 8, 24, ang - 0.85, ang + 0.85);
            c.stroke();
          }

          // Compact HP bar if hurt
          const topOffset = isPhoto ? 42 : 26;
          if (m.hp < m.maxHp) {
            c.fillStyle = 'rgba(16, 18, 16, 0.75)';
            c.fillRect(m.x - 10, m.y - topOffset, 20, 3);
            c.fillStyle = '#7ee787';
            c.fillRect(m.x - 9.5, m.y - topOffset + 0.5, 19 * Math.max(0, m.hp / m.maxHp), 2);
          }

          // Meme quirk / order speech bubble!
          if (m.bubbleTimer > 0 && m.bubbleText) {
            this.drawSpeechBubble(
              c,
              m.x,
              m.y - (isPhoto ? 45 : 29),
              m.bubbleText,
              Math.min(1, m.bubbleTimer * 2)
            );
          }
        },
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw(ctx);
    }

    // 5. Projectiles, particles, floating combat/loot text & blueprint placement preview
    this.drawFx(ctx, state);

    // 6. Drifting sunlit pollen motes / fireflies (iconic HD-2D atmosphere!)
    this.drawAmbientMotes(ctx, state, halfW, halfH);

    ctx.restore();

    // 7. Compact night lighting cutout (only runs at dusk/night -> zero midday CPU cost)
    if (state.nightDarkness > 0.03) {
      this.drawNightLighting(ctx, state, w, h);
    }
  }

  private drawRiverProps(ctx: CanvasRenderingContext2D, state: RenderState): void {
    // Stepping stones across the river
    for (const st of state.worldGen.steppingStones) {
      ctx.fillStyle = 'rgba(205, 230, 224, 0.25)';
      ctx.beginPath();
      ctx.ellipse(st.x, st.y + 3, st.r + 2.5, st.r * 0.65 + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d5246';
      ctx.strokeStyle = '#241e18';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(st.x, st.y + 2, st.r, st.r * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8b7b68';
      ctx.beginPath();
      ctx.ellipse(st.x - 1, st.y - 0.5, st.r * 0.82, st.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tiny moss tuft on stone
      ctx.fillStyle = '#62893c';
      ctx.beginPath();
      ctx.arc(st.x - 4, st.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moored wooden rowboat gently bobbing near the NW treasure islet
    const b = state.worldGen.rowboatPos;
    const bob = Math.sin(state.elapsed * 2.1) * 1.4;
    ctx.save();
    ctx.translate(b.x, b.y + bob);
    ctx.rotate(-0.45);
    ctx.fillStyle = 'rgba(20, 32, 30, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d5636';
    ctx.strokeStyle = '#251a12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#583b24';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9a6d45';
    ctx.fillRect(-2, -4.5, 4, 9);
    ctx.restore();

    // Wooden bridges placed by player
    for (const s of state.structures) {
      if (s.kind !== 'puente') continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = s.built ? 1 : 0.6;
      ctx.fillStyle = '#7e5534';
      ctx.strokeStyle = '#281b11';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-16, -12, 32, 24);
      ctx.strokeRect(-16, -12, 32, 24);
      ctx.fillStyle = '#9b6c44';
      for (let x = -13; x <= 11; x += 6) {
        ctx.fillRect(x, -10, 4.5, 20);
      }
      ctx.fillStyle = '#593b22';
      ctx.fillRect(-16, -12, 32, 3);
      ctx.fillRect(-16, 9, 32, 3);
      ctx.restore();
    }
  }

  private drawGroundOverlays(ctx: CanvasRenderingContext2D, state: RenderState): void {
    // Rotating cyan magic rune circle under Runic Sanctuary!
    const sanc = state.structures.find((s) => s.kind === 'santuario');
    if (sanc) {
      ctx.save();
      ctx.translate(sanc.x, sanc.y + 4);
      const pulse = 0.72 + Math.sin(state.elapsed * 2.8) * 0.22;
      ctx.strokeStyle = `rgba(116, 224, 255, ${0.58 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 21, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(164, 240, 255, ${0.42 * pulse})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 14.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating runic ticks
      for (let i = 0; i < 8; i++) {
        const a = state.elapsed * 0.45 + (i * Math.PI) / 4;
        const rx = Math.cos(a) * 29;
        const ry = Math.sin(a) * 17.5;
        ctx.fillStyle = `rgba(166, 244, 255, ${0.75 * pulse})`;
        ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
      }
      ctx.restore();
    }

    // Ñam rainbow ground trail
    for (let i = 0; i < state.rainbowTrail.length; i++) {
      const tr = state.rainbowTrail[i];
      const alpha = Math.min(0.7, tr.life * 0.6);
      const colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#9b5de5'];
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = alpha;
      ctx.fillRect(tr.x - 3, tr.y - 1, 6, 3);
    }
    ctx.globalAlpha = 1;

    // Ability shockwave rings
    for (const ring of state.abilityRings) {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y + 2, ring.radius, ring.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Command order flag marker in world
    const marker = state.colony.globalOrderMarker;
    if (marker) {
      const col =
        marker.kind === 'gather'
          ? '#96f279'
          : marker.kind === 'build'
            ? '#ffd166'
            : marker.kind === 'defend'
              ? '#ff7d6b'
              : '#74dcff';
      const pulse = 1 + Math.sin(state.elapsed * 7) * 0.14;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(marker.x, marker.y, 16 * pulse, 9.5 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Mini flagpole
      ctx.strokeStyle = '#f5eedc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(marker.x, marker.y);
      ctx.lineTo(marker.x, marker.y - 18);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(marker.x, marker.y - 18);
      ctx.lineTo(marker.x + 10, marker.y - 14);
      ctx.lineTo(marker.x, marker.y - 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawCampTent(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(18, 22, 16, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#73533d';
    ctx.strokeStyle = '#241a13';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, 6);
    ctx.lineTo(0, -24);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#33221a';
    ctx.beginPath();
    ctx.moveTo(-5, 6);
    ctx.lineTo(0, -10);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawCampfireProp(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    elapsed: number,
    scale = 1
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Warm ground light pool (matches the vibrant orange campfire glow in the reference!)
    const flick = 0.88 + Math.sin(elapsed * 11 + x) * 0.12;
    ctx.fillStyle = `rgba(255, 146, 52, ${0.24 * flick})`;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34 * flick, 20 * flick, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stones & logs
    ctx.fillStyle = '#5c5852';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9, Math.sin(a) * 5 + 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#52341d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, 3);
    ctx.lineTo(7, -1);
    ctx.moveTo(-6, -1);
    ctx.lineTo(6, 4);
    ctx.stroke();

    // Layered animated flame
    const h1 = 15 + Math.sin(elapsed * 14 + x) * 3;
    ctx.fillStyle = '#ff6d1f';
    ctx.beginPath();
    ctx.moveTo(-7, 1);
    ctx.quadraticCurveTo(-5, -h1 * 0.65, 0, -h1);
    ctx.quadraticCurveTo(6, -h1 * 0.6, 7, 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd15c';
    ctx.beginPath();
    ctx.moveTo(-4, 1);
    ctx.quadraticCurveTo(-2, -h1 * 0.5, 0, -h1 * 0.72);
    ctx.quadraticCurveTo(3, -h1 * 0.45, 4, 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawTreasureChest(ctx: CanvasRenderingContext2D, c: TreasureChest, elapsed: number): void {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Subtle sparkle if unopened
    if (!c.opened) {
      const pulse = 0.55 + Math.sin(elapsed * 4) * 0.35;
      ctx.fillStyle = `rgba(255, 224, 122, ${0.24 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(0, 1, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(18, 22, 16, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.opened ? '#6c492c' : '#a8642d';
    ctx.strokeStyle = '#24180f';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-9, -6, 18, 11);
    ctx.strokeRect(-9, -6, 18, 11);

    // Lid
    ctx.fillStyle = c.opened ? '#4b311d' : '#c47b3a';
    ctx.fillRect(-9.5, c.opened ? -10 : -8, 19, 4.5);
    ctx.strokeRect(-9.5, c.opened ? -10 : -8, 19, 4.5);

    // Gold clasp
    ctx.fillStyle = '#f2c85b';
    ctx.fillRect(-2, -4, 4, 4);
    ctx.restore();
  }

  private drawStructure(
    ctx: CanvasRenderingContext2D,
    s: KingdomStructureInstance,
    elapsed: number
  ): void {
    ctx.save();
    ctx.translate(s.x, s.y);

    if (!s.built) {
      // Unfinished blueprint scaffolding + diegetic progress bar
      ctx.fillStyle = 'rgba(105, 196, 255, 0.16)';
      ctx.strokeStyle = 'rgba(130, 224, 255, 0.85)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Wooden stakes
      ctx.fillStyle = '#b48652';
      ctx.fillRect(-13, -10, 3, 14);
      ctx.fillRect(10, -10, 3, 14);
      ctx.fillRect(-13, -6, 26, 2.5);

      const pct = Math.min(1, s.buildProgress / Math.max(0.1, s.buildWork));
      ctx.fillStyle = 'rgba(16, 18, 16, 0.85)';
      ctx.fillRect(-16, -20, 32, 5);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-15, -19, 30 * pct, 3);
      ctx.restore();
      return;
    }

    switch (s.kind) {
      case 'fogata':
        ctx.restore();
        this.drawCampfireProp(ctx, s.x, s.y, elapsed, 1.15);
        return;

      case 'santuario': {
        // Tall carved monolith stone + floating cyan crystal!
        ctx.fillStyle = 'rgba(18, 22, 18, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 15, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7c848c';
        ctx.strokeStyle = '#202428';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-9, 6);
        ctx.lineTo(-7, -24);
        ctx.lineTo(0, -30);
        ctx.lineTo(7, -24);
        ctx.lineTo(9, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing cyan engraved rune
        const glow = 0.72 + Math.sin(elapsed * 3.4) * 0.28;
        ctx.strokeStyle = `rgba(116, 232, 255, ${glow})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -21);
        ctx.lineTo(0, -4);
        ctx.moveTo(-4, -15);
        ctx.lineTo(0, -19);
        ctx.lineTo(4, -15);
        ctx.stroke();

        // Floating mana crystal on top
        const bob = Math.sin(elapsed * 3.2) * 2.5;
        ctx.fillStyle = '#8ef0ff';
        ctx.beginPath();
        ctx.moveTo(0, -39 + bob);
        ctx.lineTo(4, -33 + bob);
        ctx.lineTo(0, -28 + bob);
        ctx.lineTo(-4, -33 + bob);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'cabana': {
        // Cozy thatch-roof Michi Cottage (matches cottage on right of reference!)
        ctx.fillStyle = 'rgba(16, 20, 14, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 9, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Timber walls
        ctx.fillStyle = '#c8b18c';
        ctx.strokeStyle = '#291e14';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-18, -12, 36, 21);
        ctx.strokeRect(-18, -12, 36, 21);

        // Timber beams
        ctx.fillStyle = '#6c4b2e';
        ctx.fillRect(-18, -12, 4, 21);
        ctx.fillRect(14, -12, 4, 21);
        ctx.fillRect(-18, 6, 36, 3);

        // Door & glowing warm window
        ctx.fillStyle = '#5c3c22';
        ctx.fillRect(-5, -3, 10, 12);
        ctx.fillStyle = '#ffbe55';
        ctx.fillRect(7, -6, 6, 6);
        ctx.strokeRect(7, -6, 6, 6);

        // Layered thatch roof
        ctx.fillStyle = '#9c7c48';
        ctx.beginPath();
        ctx.moveTo(-24, -10);
        ctx.lineTo(0, -31);
        ctx.lineTo(24, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#b9975a';
        ctx.beginPath();
        ctx.moveTo(-18, -13);
        ctx.lineTo(0, -29);
        ctx.lineTo(18, -13);
        ctx.closePath();
        ctx.fill();

        // Cute cat ears on roof ridge!
        ctx.fillStyle = '#7e5c31';
        ctx.beginPath();
        ctx.moveTo(-6, -25);
        ctx.lineTo(-9, -33);
        ctx.lineTo(-2, -28);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(6, -25);
        ctx.lineTo(9, -33);
        ctx.lineTo(2, -28);
        ctx.fill();
        break;
      }

      case 'cofre': {
        ctx.fillStyle = 'rgba(18, 22, 16, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 13, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a86b32';
        ctx.strokeStyle = '#25190e';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-11, -7, 22, 13);
        ctx.strokeRect(-11, -7, 22, 13);
        ctx.fillStyle = '#c98842';
        ctx.fillRect(-12, -10, 24, 5);
        ctx.strokeRect(-12, -10, 24, 5);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-2.5, -5, 5, 4);
        break;
      }

      case 'taladro': {
        ctx.fillStyle = 'rgba(18, 22, 16, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6c7684';
        ctx.strokeStyle = '#1f2328';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-11, -15, 22, 20);
        ctx.strokeRect(-11, -15, 22, 20);
        // Spinning gear
        const spin = elapsed * 4;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -6, 5, spin, spin + 4.5);
        ctx.stroke();
        break;
      }

      case 'horno': {
        ctx.fillStyle = 'rgba(18, 22, 16, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b5c49';
        ctx.strokeStyle = '#261812';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -4, 12, Math.PI, 0);
        ctx.lineTo(12, 6);
        ctx.lineTo(-12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Glowing oven mouth
        ctx.fillStyle = '#ff9838';
        ctx.beginPath();
        ctx.arc(0, 4, 5.5, Math.PI, 0);
        ctx.fill();
        break;
      }

      case 'torre': {
        ctx.fillStyle = 'rgba(18, 22, 16, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 7, 15, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#83877b';
        ctx.strokeStyle = '#20221e';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-10, -24, 20, 30);
        ctx.strokeRect(-10, -24, 20, 30);
        // Battlements
        ctx.fillStyle = '#a0a496';
        ctx.fillRect(-12, -28, 6, 5);
        ctx.fillRect(-3, -28, 6, 5);
        ctx.fillRect(6, -28, 6, 5);
        ctx.fillStyle = '#ffbe55';
        ctx.fillRect(-2, -16, 4, 6);
        break;
      }
    }

    ctx.restore();
  }

  // Resource drawing is now delegated cleanly to drawPainterlyResource in ./worldArt.ts

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    ctx.save();
    ctx.translate(e.x, e.y);
    const hop = Math.abs(Math.sin(e.animPhase)) * 3.5;

    ctx.fillStyle = 'rgba(18, 22, 16, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 4, e.radius + 2, e.radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -hop);
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
    ctx.strokeStyle = '#1c1816';
    ctx.lineWidth = 1.6;

    // Goblin/bug silhouette
    ctx.beginPath();
    ctx.ellipse(0, -e.radius * 0.5, e.radius, e.radius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointy goblin/bug ears
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.8, -e.radius * 0.8);
    ctx.lineTo(-e.radius * 1.4, -e.radius * 1.3);
    ctx.lineTo(-e.radius * 0.2, -e.radius * 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(e.radius * 0.8, -e.radius * 0.8);
    ctx.lineTo(e.radius * 1.4, -e.radius * 1.3);
    ctx.lineTo(e.radius * 0.2, -e.radius * 1.1);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = e.confusedTimer > 0 ? '#d88aff' : '#ffef85';
    ctx.fillRect(-4, -e.radius * 0.7, 2.5, 2.5);
    ctx.fillRect(1.5, -e.radius * 0.7, 2.5, 2.5);

    // Status icon
    if (e.stunTimer > 0) {
      ctx.fillStyle = '#ffe082';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', 0, -e.radius - 8);
    } else if (e.confusedTimer > 0) {
      ctx.fillStyle = '#d39bff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?!', 0, -e.radius - 8);
    }

    // HP bar
    if (e.hp < e.maxHp || e.boss) {
      ctx.fillStyle = 'rgba(18, 16, 16, 0.78)';
      ctx.fillRect(-12, -e.radius - 8, 24, 3.5);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-11.5, -e.radius - 7.5, 23 * Math.max(0, e.hp / e.maxHp), 2.5);
    }

    ctx.restore();
  }

  private drawSpeechBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    alpha: number
  ): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
    const w = Math.max(36, ctx.measureText(text).width + 10);
    const h = 13;
    const bx = x - w * 0.5;
    const by = y - h;
    ctx.fillStyle = 'rgba(24, 20, 17, 0.88)';
    ctx.strokeStyle = 'rgba(232, 206, 152, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbf4e2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + h * 0.5 + 0.5);
    ctx.restore();
  }

  private drawFx(ctx: CanvasRenderingContext2D, state: RenderState): void {
    // Projectiles
    for (const p of state.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Blueprint ghost preview
    if (state.buildMode) {
      const def = getStructureDef(state.buildKind);
      ctx.save();
      ctx.translate(state.pointerWorldX, state.pointerWorldY);
      ctx.fillStyle = 'rgba(116, 224, 255, 0.25)';
      ctx.strokeStyle = '#74e0ff';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 0, def.radius + 4, (def.radius + 4) * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 8px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(def.name, 0, -def.radius - 6);
      ctx.restore();
    }

    // Floating combat / loot text
    ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const t of state.floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = '#181412';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawAmbientMotes(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    halfW: number,
    halfH: number
  ): void {
    // Biome-native atmospheric particles: petals, autumn leaves, snow, embers, crystal sparkles & fireflies!
    const isNight = state.nightDarkness > 0.35;
    const count = state.weather === 'clear' ? 22 : 30;
    for (let i = 0; i < count; i++) {
      const speedX = state.weather === 'petals' || state.weather === 'leaves' ? 14 : 7;
      const fallY = state.weather === 'snow' ? 22 : state.weather === 'petals' || state.weather === 'leaves' ? 12 : 0;
      const rawX = (i * 73.1 + state.elapsed * (speedX + (i % 4) * 2)) % (halfW * 2);
      const rawY = (i * 49.7 + state.elapsed * fallY + Math.sin(state.elapsed * 0.9 + i) * 18) % (halfH * 2);
      const wx = state.cameraX + (rawX < 0 ? rawX + halfW * 2 : rawX) - halfW;
      const wy = state.cameraY + (rawY < 0 ? rawY + halfH * 2 : rawY) - halfH;
      const twinkle = 0.4 + Math.sin(state.elapsed * 3.1 + i * 1.7) * 0.35;

      if (state.weather === 'petals') {
        ctx.fillStyle = `rgba(255, 186, 214, ${0.78})`;
        ctx.beginPath();
        ctx.ellipse(wx, wy, 2.3, 1.3, state.elapsed + i, 0, Math.PI * 2);
        ctx.fill();
      } else if (state.weather === 'leaves') {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 122, 46, 0.8)' : 'rgba(246, 186, 62, 0.8)';
        ctx.beginPath();
        ctx.ellipse(wx, wy, 2.6, 1.4, state.elapsed * 1.5 + i, 0, Math.PI * 2);
        ctx.fill();
      } else if (state.weather === 'snow') {
        ctx.fillStyle = 'rgba(245, 252, 255, 0.82)';
        ctx.beginPath();
        ctx.arc(wx, wy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (state.weather === 'ash') {
        ctx.fillStyle = `rgba(255, 134, 62, ${twinkle + 0.2})`;
        ctx.fillRect(wx, wy, 2, 2);
      } else if (state.weather === 'sparkles') {
        ctx.fillStyle = `rgba(154, 242, 255, ${twinkle + 0.2})`;
        ctx.beginPath();
        ctx.arc(wx, wy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isNight
          ? `rgba(255, 240, 140, ${twinkle})`
          : `rgba(255, 246, 198, ${twinkle * 0.78})`;
        ctx.beginPath();
        ctx.arc(wx, wy, isNight ? 1.8 : 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawNightLighting(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    w: number,
    h: number
  ): void {
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const lctx = this.lightCtx;

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = `rgba(18, 24, 44, ${Math.min(0.76, state.nightDarkness * 0.76)})`;
    lctx.fillRect(0, 0, lw, lh);

    const toLight = (wx: number, wy: number) => ({
      x: ((wx - state.cameraX) * this.zoom + w * 0.5) * (lw / w),
      y: ((wy - state.cameraY) * this.zoom + h * 0.5) * (lh / h),
    });

    const punch = (wx: number, wy: number, worldRadius: number) => {
      const p = toLight(wx, wy);
      const r = worldRadius * this.zoom * (lw / w);
      const grad = lctx.createRadialGradient(p.x, p.y, r * 0.15, p.x, p.y, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.globalCompositeOperation = 'destination-out';
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      lctx.fill();
    };

    const hero = getHeroMichi(state.colony);
    punch(hero.x, hero.y, 135);
    punch(state.worldGen.campIsland.x + 10, state.worldGen.campIsland.y + 4, 110);
    for (const mine of state.worldGen.mines) {
      punch(mine.x, mine.y, 95);
    }
    for (const s of state.structures) {
      if (!s.built) continue;
      const def = getStructureDef(s.kind);
      if (def.lightRadius) punch(s.x, s.y, def.lightRadius);
    }

    ctx.drawImage(this.lightCanvas, 0, 0, w, h);
  }
}
