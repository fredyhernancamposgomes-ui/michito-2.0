export type BiomeId =
  | 'meadow'
  | 'forest'
  | 'autumn'
  | 'cherry'
  | 'swamp'
  | 'desert'
  | 'snow'
  | 'highland'
  | 'crystal'
  | 'ember'
  | 'beach'
  | 'water'
  | 'deep_water';

export type WeatherMode =
  | 'clear'
  | 'rain'
  | 'storm'
  | 'snow'
  | 'fog'
  | 'petals'
  | 'leaves'
  | 'fireflies'
  | 'dust'
  | 'ash'
  | 'sparkles';

export interface BiomeInfo {
  id: BiomeId;
  name: string;
  base: string;
  alt: string;
  dark: string;
  accent: string;
  deco: string;
  attempts: number;
  spawns: Array<[string, number]>;
}

export interface TileSample {
  biome: BiomeId;
  water: boolean;
  elevation: number;
  temperature: number;
  humidity: number;
  detail: number;
  magic: number;
  height: number;
}

export interface ResourceInstance {
  id: string;
  kind: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  scale: number;
  hitFlash: number;
  shakeTimer: number;
  solid: boolean;
  radius: number;
}

export interface WorldMine {
  id: string;
  name: string;
  tier: 'hierro' | 'cobre' | 'oro' | 'cristal' | 'obsidiana';
  x: number;
  y: number;
  loot: Record<string, number>;
  cooldown: number;
}

export const TILE_SIZE = 24;
export const CHUNK_TILES = 16;
export const CHUNK_PX = TILE_SIZE * CHUNK_TILES;

export const BIOME_PALETTE: Record<BiomeId, BiomeInfo> = {
  meadow: {
    id: 'meadow',
    name: 'Pradera Miau',
    base: '#628a39',
    alt: '#78a247',
    dark: '#4c702c',
    accent: '#f0dc7a',
    deco: 'flowers',
    attempts: 20,
    spawns: [
      ['oak', 32],
      ['birch', 18],
      ['berry_bush', 16],
      ['bush', 8],
      ['wildflower', 10],
      ['rock', 10],
      ['veta_cobre', 6],
    ],
  },
  forest: {
    id: 'forest',
    name: 'Bosque Profundo',
    base: '#3f6b35',
    alt: '#528243',
    dark: '#2c4f26',
    accent: '#a7d162',
    deco: 'ferns',
    attempts: 32,
    spawns: [
      ['pine', 34],
      ['oak', 26],
      ['fern', 14],
      ['moss_log', 8],
      ['mushroom', 8],
      ['berry_bush', 6],
      ['veta_hierro', 4],
    ],
  },
  autumn: {
    id: 'autumn',
    name: 'Bosque Otoñal',
    base: '#756b3a',
    alt: '#947e45',
    dark: '#574d2a',
    accent: '#e38036',
    deco: 'leaves',
    attempts: 22,
    spawns: [
      ['autumn_tree', 52],
      ['birch', 12],
      ['berry_bush', 14],
      ['mushroom', 8],
      ['veta_cobre', 8],
      ['rock', 6],
    ],
  },
  cherry: {
    id: 'cherry',
    name: 'Valle de Cerezos',
    base: '#5c8c58',
    alt: '#72a368',
    dark: '#456d44',
    accent: '#f7adc9',
    deco: 'petals',
    attempts: 22,
    spawns: [
      ['cherry_tree', 44],
      ['bamboo', 24],
      ['wildflower', 14],
      ['berry_bush', 10],
      ['rock', 8],
    ],
  },
  swamp: {
    id: 'swamp',
    name: 'Pantano Místico',
    base: '#3b5949',
    alt: '#4b6e57',
    dark: '#2a4236',
    accent: '#8cd17e',
    deco: 'mushrooms',
    attempts: 20,
    spawns: [
      ['willow', 34],
      ['mushroom', 24],
      ['reed', 18],
      ['fern', 12],
      ['dead_tree', 12],
    ],
  },
  desert: {
    id: 'desert',
    name: 'Desierto Dorado',
    base: '#cfa968',
    alt: '#e0c284',
    dark: '#b08b4d',
    accent: '#f2e4b0',
    deco: 'ripples',
    attempts: 11,
    spawns: [
      ['cactus', 40],
      ['palm', 18],
      ['rock', 22],
      ['veta_oro', 12],
      ['veta_cobre', 8],
    ],
  },
  snow: {
    id: 'snow',
    name: 'Tundra Nevada',
    base: '#d8e4e8',
    alt: '#edf4f2',
    dark: '#b5c7d0',
    accent: '#ffffff',
    deco: 'snow',
    attempts: 14,
    spawns: [
      ['snow_pine', 54],
      ['rock', 22],
      ['veta_hierro', 14],
      ['crystal', 10],
    ],
  },
  highland: {
    id: 'highland',
    name: 'Cumbres Rocosas',
    base: '#6d7369',
    alt: '#82887a',
    dark: '#53584e',
    accent: '#adb09b',
    deco: 'stones',
    attempts: 17,
    spawns: [
      ['pine', 26],
      ['rock', 30],
      ['veta_hierro', 22],
      ['veta_oro', 14],
      ['berry_bush', 8],
    ],
  },
  crystal: {
    id: 'crystal',
    name: 'Gruta de Cristales',
    base: '#483e6e',
    alt: '#5c5087',
    dark: '#352c54',
    accent: '#91ebf2',
    deco: 'crystals',
    attempts: 15,
    spawns: [
      ['crystal', 38],
      ['veta_cristal', 26],
      ['mushroom', 20],
      ['rock', 16],
    ],
  },
  ember: {
    id: 'ember',
    name: 'Tierras Volcánicas',
    base: '#3b2b2b',
    alt: '#4d3631',
    dark: '#2a1d1d',
    accent: '#ff7a3a',
    deco: 'embers',
    attempts: 14,
    spawns: [
      ['dead_tree', 34],
      ['obsidiana', 30],
      ['veta_oro', 18],
      ['rock', 18],
    ],
  },
  beach: {
    id: 'beach',
    name: 'Costa Arenosa',
    base: '#d9c48c',
    alt: '#e6d6a6',
    dark: '#bfa872',
    accent: '#f2e8c4',
    deco: 'shells',
    attempts: 6,
    spawns: [
      ['palm', 38],
      ['reed', 26],
      ['rock', 22],
      ['berry_bush', 14],
    ],
  },
  water: {
    id: 'water',
    name: 'Lago Esmeralda',
    base: '#448287',
    alt: '#56979b',
    dark: '#34686d',
    accent: '#a4ded9',
    deco: 'waves',
    attempts: 0,
    spawns: [],
  },
  deep_water: {
    id: 'deep_water',
    name: 'Aguas Profundas',
    base: '#2e5d6b',
    alt: '#3a6f7d',
    dark: '#214754',
    accent: '#76b5bf',
    deco: 'waves',
    attempts: 0,
    spawns: [],
  },
};

export function hash2D(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);

  const v00 = hash2D(x0, y0, seed) * 2 - 1;
  const v10 = hash2D(x0 + 1, y0, seed) * 2 - 1;
  const v01 = hash2D(x0, y0 + 1, seed) * 2 - 1;
  const v11 = hash2D(x0 + 1, y0 + 1, seed) * 2 - 1;

  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbm2D(
  x: number,
  y: number,
  seed: number,
  frequency: number,
  octaves: number,
  lacunarity = 2.0,
  gain = 0.5
): number {
  let sum = 0;
  let amp = 1;
  let maxAmp = 0;
  let freq = frequency;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, seed + i * 1013) * amp;
    maxAmp += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return maxAmp > 0 ? sum / maxAmp : 0;
}

export class WorldGen {
  public readonly seed: number;
  // Guaranteed abandoned mine placed clearly near spawn (northeast of meadow clearing)
  public readonly mineEntrance: { x: number; y: number };
  public readonly mines: WorldMine[];
  public readonly ruinCenter: { x: number; y: number };
  public readonly treasureIsland: { x: number; y: number };
  public readonly campIsland: { x: number; y: number };
  public readonly rowboatPos: { x: number; y: number };
  public readonly steppingStones: Array<{ x: number; y: number; r: number }>;
  private tileCache = new Map<string, TileSample>();

  constructor(seed = 12345) {
    this.seed = seed | 0;
    this.mineEntrance = { x: 9.5 * TILE_SIZE, y: -5.5 * TILE_SIZE };
    this.ruinCenter = { x: -16.5 * TILE_SIZE, y: 12.5 * TILE_SIZE };

    // Scenic Lago Esmeralda to the far NW — NEVER blocks north/east/south/west open exploration!
    this.treasureIsland = { x: -12.5 * TILE_SIZE, y: -11.5 * TILE_SIZE };
    this.campIsland = { x: 1.5 * TILE_SIZE, y: -13.5 * TILE_SIZE };
    this.rowboatPos = { x: -9.6 * TILE_SIZE, y: -10.8 * TILE_SIZE };
    this.steppingStones = [
      { x: 1.5 * TILE_SIZE, y: -8.6 * TILE_SIZE, r: 15 },
      { x: 1.8 * TILE_SIZE, y: -10.1 * TILE_SIZE, r: 15 },
      { x: -9.8 * TILE_SIZE, y: -9.2 * TILE_SIZE, r: 14 },
      { x: -10.9 * TILE_SIZE, y: -10.4 * TILE_SIZE, r: 14 },
    ];

    // 5 Discoverable 2.5D Mines across the open world!
    this.mines = [
      {
        id: 'mine_kingdom',
        name: 'Mina del Reino',
        tier: 'hierro',
        x: this.mineEntrance.x,
        y: this.mineEntrance.y,
        loot: { piedra: 6, mineral: 5 },
        cooldown: 0,
      },
      {
        id: 'mine_copper_se',
        name: 'Mina de Cobre',
        tier: 'cobre',
        x: 34 * TILE_SIZE,
        y: 22 * TILE_SIZE,
        loot: { piedra: 5, mineral: 6, cobre: 4 },
        cooldown: 0,
      },
      {
        id: 'mine_gold_ne',
        name: 'Mina de Oro Alto',
        tier: 'oro',
        x: 42 * TILE_SIZE,
        y: -36 * TILE_SIZE,
        loot: { mineral: 8, oro: 5, piedra: 4 },
        cooldown: 0,
      },
      {
        id: 'mine_crystal_nw',
        name: 'Gruta de Amatista',
        tier: 'cristal',
        x: -44 * TILE_SIZE,
        y: -30 * TILE_SIZE,
        loot: { cristal: 6, mineral: 6 },
        cooldown: 0,
      },
      {
        id: 'mine_obsidian_sw',
        name: 'Fosa Volcánica',
        tier: 'obsidiana',
        x: -38 * TILE_SIZE,
        y: 42 * TILE_SIZE,
        loot: { obsidiana: 5, oro: 4, mineral: 8 },
        cooldown: 0,
      },
    ];
  }

  public isOnSteppingStone(wx: number, wy: number): boolean {
    for (const s of this.steppingStones) {
      if (Math.hypot(wx - s.x, wy - s.y) <= s.r + 6) return true;
    }
    return false;
  }

  public isOnOpenRoad(gx: number, gy: number): boolean {
    // 4 wide open scenic dirt/meadow corridors radiating N, S, E, W so NOTHING ever blocks free exploration!
    const dist = Math.hypot(gx, gy);
    if (dist < 8.5 || dist > 64) return false;
    const waveN = Math.sin(gy * 0.14) * 2.0;
    const waveE = Math.sin(gx * 0.14) * 2.0;
    const onNorthSouth = Math.abs(gx - waveN) < 1.85;
    const onEastWest = Math.abs(gy - waveE) < 1.85;
    return onNorthSouth || onEastWest;
  }

  public sample(gx: number, gy: number): TileSample {
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const isInt = gx === ix && gy === iy;
    if (isInt) {
      const key = `${ix},${iy}`;
      const cached = this.tileCache.get(key);
      if (cached) return cached;
      const computed = this.computeSample(ix, iy);
      if (this.tileCache.size > 48000) {
        this.tileCache.clear();
      }
      this.tileCache.set(key, computed);
      return computed;
    }
    return this.computeSample(gx, gy);
  }

  private computeSample(gx: number, gy: number): TileSample {
    const distOrigin = Math.hypot(gx, gy);
    const distMine = Math.hypot(gx - 9.5, gy + 5.5);

    // Grand sweeping continental biome scale so forests, meadows, cherry groves & valleys feel huge!
    const e = fbm2D(gx, gy, this.seed + 11, 0.011, 4, 2.0, 0.5);
    const t = fbm2D(gx, gy, this.seed + 23, 0.010, 3, 2.0, 0.5);
    const h = fbm2D(gx, gy, this.seed + 37, 0.012, 3, 2.0, 0.5);
    const d = fbm2D(gx, gy, this.seed + 53, 0.14, 2, 2.0, 0.5);
    const m = fbm2D(gx, gy, this.seed + 71, 0.013, 2, 2.0, 0.55);
    const r = Math.abs(fbm2D(gx, gy, this.seed + 97, 0.011, 2, 2.0, 0.5));

    // Safe spawn clearing + starter cottage/sanctuary valley + guaranteed mine clearing: always lush walkable meadow
    if (distOrigin < 8.6 || distMine < 4.5 || Math.hypot(gx - 7.0, gy + 0.5) < 3.6) {
      return {
        biome: 'meadow',
        water: false,
        elevation: 0.2,
        temperature: t,
        humidity: h,
        detail: d,
        magic: m,
        height: 0,
      };
    }

    // Keep all world mine clearings dry & approachable!
    for (const mine of this.mines) {
      const mgx = mine.x / TILE_SIZE;
      const mgy = mine.y / TILE_SIZE;
      if (Math.hypot(gx - mgx, gy - mgy) < 4.2) {
        const b: BiomeId =
          mine.tier === 'oro'
            ? 'highland'
            : mine.tier === 'cristal'
              ? 'crystal'
              : mine.tier === 'obsidiana'
                ? 'ember'
                : mine.tier === 'cobre'
                  ? 'autumn'
                  : 'meadow';
        return {
          biome: b,
          water: false,
          elevation: 0.25,
          temperature: t,
          humidity: h,
          detail: d,
          magic: m,
          height: 0,
        };
      }
    }

    // Scenic NW Lake & Islands (shifted out so you have wide open land around the entire kingdom!)
    const distTreasureIslet = Math.hypot((gx + 12.5) / 1.9, (gy + 11.5) / 1.7);
    const distCampIsland = Math.hypot((gx - 1.5) / 3.4, (gy + 13.5) / 2.2);
    if (distTreasureIslet < 1.05 || distCampIsland < 1.05) {
      return {
        biome: 'meadow',
        water: false,
        elevation: 0.18,
        temperature: t,
        humidity: h,
        detail: d,
        magic: m,
        height: 0,
      };
    }

    // Pretty open Lago Esmeralda to the NW (rounded natural lake, NOT a blocking moat!)
    const distEmeraldLake = Math.hypot((gx + 12.2) / 5.4, (gy + 11.2) / 4.2);
    const distNorthPond = Math.hypot((gx - 1.5) / 5.2, (gy + 13.0) / 3.5);
    const onRoad = this.isOnOpenRoad(gx, gy);

    if (!onRoad && (distEmeraldLake < 1.0 || distNorthPond < 1.0)) {
      const deep = distEmeraldLake < 0.45 && distTreasureIslet > 1.3;
      return {
        biome: deep ? 'deep_water' : 'water',
        water: true,
        elevation: deep ? -0.45 : -0.32,
        temperature: t,
        humidity: h,
        detail: d,
        magic: m,
        height: 0,
      };
    }

    // Natural meandering rivers & lakes across the vast open world (never cut off the 4 cardinal roads!)
    const isWater = !onRoad && (e < -0.28 || (r < 0.036 && e < 0.22));
    if (isWater) {
      const deep = e < -0.46 || r < 0.011;
      return {
        biome: deep ? 'deep_water' : 'water',
        water: true,
        elevation: e,
        temperature: t,
        humidity: h,
        detail: d,
        magic: m,
        height: 0,
      };
    }

    if (!onRoad && e < -0.20) {
      return {
        biome: 'beach',
        water: false,
        elevation: e,
        temperature: t,
        humidity: h,
        detail: d,
        magic: m,
        height: 0,
      };
    }

    // Sweeping natural progression: lush green kingdom valley (meadow/forest/cherry/autumn) near spawn,
    // then deserts, tundra, highlands, crystal grottos & volcanic lands further out in the vast world!
    const cold = t - e * 0.2 - Math.max(0, -gy - 26) * 0.008;
    const warmBias = Math.max(0, gy - 24) * 0.008;
    const magicBoost = m + (gx < -24 && gy < -18 ? 0.28 : 0);
    const emberBias = m - (gx < -24 && gy > 24 ? 0.30 : 0);

    let biome: BiomeId = 'meadow';
    if (distOrigin < 22) {
      // Inner lush storybook valley: rolling meadows, dense pine/oak forests, sakura & autumn groves
      if (gx > 11 && gy > 1) {
        biome = 'cherry';
      } else if (gx > 12 && gy < -6) {
        biome = 'autumn';
      } else if (gx < -9 || gy > 10 || h > 0.04) {
        biome = 'forest';
      } else {
        biome = 'meadow';
      }
    } else if (cold < -0.26) {
      biome = 'snow';
    } else if (e > 0.32 || (gx > 28 && gy < -20 && e > 0.10)) {
      biome = 'highland';
    } else if (distOrigin > 26 && magicBoost > 0.32 && h > -0.1) {
      biome = 'crystal';
    } else if (distOrigin > 25 && cold + warmBias > 0.22 && h < 0.1) {
      biome = 'desert';
    } else if (h > 0.26 && cold > -0.18) {
      biome = 'swamp';
    } else if (magicBoost > 0.16 && h > -0.06) {
      biome = 'cherry';
    } else if (cold + warmBias > 0.06 && h > -0.08) {
      biome = 'autumn';
    } else if (h > 0.02 || (gx < -14 && gy > -10 && gy < 20)) {
      biome = 'forest';
    }
    if (distOrigin > 30 && emberBias < -0.38 && e > -0.05) {
      biome = 'ember';
    }

    let height = 0;
    const mnt = fbm2D(gx, gy, this.seed + 131, 0.016, 3, 2.0, 0.5);
    if (mnt > 0.16) height = 1;
    if (mnt > 0.28) height = 2;
    if (mnt > 0.4) height = 3;
    if (biome === 'highland') {
      height = Math.max(height, 1);
      if (e > 0.5) height = Math.max(height, 2);
      if (e > 0.62) height = Math.max(height, 3);
    } else if (biome === 'snow') {
      height = Math.max(height, 1);
    }

    return {
      biome,
      water: false,
      elevation: e,
      temperature: t,
      humidity: h,
      detail: d,
      magic: m,
      height,
    };
  }

  public heightAt(gx: number, gy: number): number {
    return this.sample(gx, gy).height;
  }

  public isRampAt(gx: number, gy: number): boolean {
    const h = this.heightAt(gx, gy);
    if (h <= 0) return false;
    const s = fbm2D(gx, gy, this.seed + 149, 0.035, 2, 2.0, 0.5);
    if (s < 0.08) return false;
    const dirs: Array<[number, number]> = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (const [dx, dy] of dirs) {
      if (this.heightAt(gx + dx, gy + dy) < h) return true;
    }
    return false;
  }

  public isWaterAt(gx: number, gy: number): boolean {
    return this.sample(gx, gy).water;
  }

  public isDeepWaterAt(gx: number, gy: number): boolean {
    return this.sample(gx, gy).biome === 'deep_water';
  }

  public biomeAt(gx: number, gy: number): BiomeId {
    return this.sample(gx, gy).biome;
  }

  public displayName(biome: BiomeId): string {
    return BIOME_PALETTE[biome]?.name ?? biome;
  }

  public weatherForBiome(biome: BiomeId, isNight: boolean): WeatherMode {
    if (isNight && (biome === 'meadow' || biome === 'forest' || biome === 'swamp')) {
      return 'fireflies';
    }
    switch (biome) {
      case 'cherry':
        return 'petals';
      case 'autumn':
        return 'leaves';
      case 'snow':
        return 'snow';
      case 'swamp':
        return 'fog';
      case 'desert':
        return 'dust';
      case 'ember':
        return 'ash';
      case 'crystal':
        return 'sparkles';
      default:
        return 'clear';
    }
  }

  public generateChunkResources(
    cx: number,
    cy: number,
    removedIds: Record<string, boolean>,
    getResourceHp: (kind: string) => number
  ): ResourceInstance[] {
    const resources: ResourceInstance[] = [];
    const baseTx = cx * CHUNK_TILES;
    const baseTy = cy * CHUNK_TILES;

    // Guaranteed lush starter perimeter showcase (oak, birch, cherry, berry bush, wildflowers, copper & stone!)
    if (cx === 0 && cy === 0) {
      const starterSpots: Array<{ id: string; kind: string; tx: number; ty: number }> = [
        { id: 'starter_oak_1', kind: 'oak', tx: 5.2, ty: -3.4 },
        { id: 'starter_birch_1', kind: 'birch', tx: 8.6, ty: 2.8 },
        { id: 'starter_oak_2', kind: 'oak', tx: 6.4, ty: 5.2 },
        { id: 'starter_cherry_1', kind: 'cherry_tree', tx: 12.2, ty: 4.5 },
        { id: 'starter_rock_1', kind: 'rock', tx: 2.4, ty: 5.0 },
        { id: 'starter_copper_1', kind: 'veta_cobre', tx: 6.0, ty: 5.4 },
        { id: 'starter_bush_1', kind: 'bush', tx: 3.1, ty: -2.8 },
        { id: 'starter_berry_2', kind: 'berry_bush', tx: 8.8, ty: 1.4 },
        { id: 'starter_flower_1', kind: 'wildflower', tx: 2.2, ty: 2.3 },
        { id: 'starter_fern_1', kind: 'fern', tx: 10.6, ty: -1.8 },
      ];
      for (const s of starterSpots) {
        if (removedIds[s.id]) continue;
        const hp = getResourceHp(s.kind);
        const nonSolid =
          s.kind === 'bush' ||
          s.kind === 'berry_bush' ||
          s.kind === 'mushroom' ||
          s.kind === 'reed' ||
          s.kind === 'fern' ||
          s.kind === 'wildflower';
        resources.push({
          id: s.id,
          kind: s.kind,
          x: s.tx * TILE_SIZE,
          y: s.ty * TILE_SIZE,
          hp,
          maxHp: hp,
          scale: 1.0,
          hitFlash: 0,
          shakeTimer: 0,
          solid: !nonSolid,
          radius: nonSolid ? 7 : s.kind === 'rock' || s.kind.startsWith('veta_') ? 11 : 12,
        });
      }
    }

    if (cx === -1 && cy === -1) {
      const nwSpots: Array<{ id: string; kind: string; tx: number; ty: number }> = [
        { id: 'starter_pine_nw', kind: 'pine', tx: -5.4, ty: -3.6 },
        { id: 'starter_rock_nw', kind: 'rock', tx: -3.2, ty: -4.4 },
        { id: 'starter_oak_nw', kind: 'oak', tx: -6.8, ty: -1.6 },
        { id: 'starter_flower_nw', kind: 'wildflower', tx: -4.4, ty: -1.4 },
        { id: 'starter_iron_nw', kind: 'veta_hierro', tx: -7.5, ty: -5.2 },
      ];
      for (const s of nwSpots) {
        if (removedIds[s.id]) continue;
        const hp = getResourceHp(s.kind);
        const nonSolid = s.kind === 'wildflower';
        resources.push({
          id: s.id,
          kind: s.kind,
          x: s.tx * TILE_SIZE,
          y: s.ty * TILE_SIZE,
          hp,
          maxHp: hp,
          scale: 1.0,
          hitFlash: 0,
          shakeTimer: 0,
          solid: !nonSolid,
          radius: nonSolid ? 7 : 11,
        });
      }
    }

    const centerSample = this.sample(baseTx + CHUNK_TILES * 0.5, baseTy + CHUNK_TILES * 0.5);
    const biomeInfo = BIOME_PALETTE[centerSample.biome];
    const attempts = biomeInfo.attempts;

    for (let i = 0; i < attempts; i++) {
      const rx = hash2D(cx * 31 + i, cy * 17 + 3, this.seed + 503);
      const ry = hash2D(cx * 19 + 7, cy * 29 + i, this.seed + 719);
      const gx = baseTx + rx * CHUNK_TILES;
      const gy = baseTy + ry * CHUNK_TILES;
      const wx = gx * TILE_SIZE;
      const wy = gy * TILE_SIZE;

      // Keep spawn center, Runic Sanctuary, starter Cottage, open roads, and mine portals clear!
      if (Math.hypot(gx, gy) < 4.5) continue;
      if (Math.hypot(wx - 92, wy - 36) < 60) continue;
      if (Math.hypot(wx - 164, wy + 14) < 66) continue;
      if (this.isOnOpenRoad(gx, gy)) continue;

      let nearMine = false;
      for (const mine of this.mines) {
        if (Math.hypot(wx - mine.x, wy - mine.y) < 74) {
          nearMine = true;
          break;
        }
      }
      if (nearMine) continue;

      const tile = this.sample(gx, gy);
      if (tile.water) continue;

      const info = BIOME_PALETTE[tile.biome];
      if (!info || info.spawns.length === 0) continue;

      const roll = hash2D(cx * 41 + i, cy * 43 + i, this.seed + 911) * 100;
      let acc = 0;
      let kind = info.spawns[0][0];
      for (const [k, weight] of info.spawns) {
        acc += weight;
        if (roll <= acc) {
          kind = k;
          break;
        }
      }

      const id = `r_${cx}_${cy}_${i}`;
      if (removedIds[id]) continue;

      // Avoid overlapping existing resources in this chunk
      let overlaps = false;
      for (const existing of resources) {
        if (Math.hypot(existing.x - wx, existing.y - wy) < 30) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const hp = getResourceHp(kind);
      const scale = 0.88 + hash2D(i * 13, cx + cy * 7, this.seed + 1009) * 0.28;
      const nonSolid =
        kind === 'bush' ||
        kind === 'berry_bush' ||
        kind === 'mushroom' ||
        kind === 'reed' ||
        kind === 'fern' ||
        kind === 'wildflower';

      resources.push({
        id,
        kind,
        x: wx,
        y: wy,
        hp,
        maxHp: hp,
        scale,
        hitFlash: 0,
        shakeTimer: 0,
        solid: !nonSolid,
        radius: nonSolid ? 7 : kind === 'rock' || kind === 'crystal' || kind.startsWith('veta_') || kind === 'obsidiana' ? 11 : 12,
      });
    }

    return resources;
  }
}
