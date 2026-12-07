import michisJson from '../../data/michis.json';

export type MichiRole =
  | 'tanque'
  | 'soporte'
  | 'explorador'
  | 'economia'
  | 'curador'
  | 'control'
  | 'produccion'
  | 'tirador'
  | 'luchador'
  | 'especial';

export type MichiRarity = 'comun' | 'raro' | 'epico' | 'legendario' | 'mitico';

export type MichiSquad = 'recolectores' | 'constructores' | 'guardia';

export type MichiOrderKind = 'auto' | 'gather' | 'build' | 'defend' | 'follow';

export interface MichiAbilityDef {
  name: string;
  type: 'activa' | 'pasiva';
  desc: string;
}

export interface MichiDef {
  id: string;
  name: string;
  meme: string;
  role: MichiRole;
  rarity: MichiRarity;
  hp: number;
  damage: number;
  speed: number;
  ability: MichiAbilityDef;
  quirk: string;
  secret: string;
  color: string;
  visual: string;
  defaultSquad: MichiSquad;
  summonCost: Record<string, number>;
  abilityCooldown: number;
  quirkLines: string[];
}

export interface MichiOrder {
  kind: MichiOrderKind;
  x?: number;
  y?: number;
  targetId?: string;
}

export interface MichiInstance {
  instanceId: string;
  defId: string;
  nickname: string;
  squad: MichiSquad;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  defenseBonus: number;
  order: MichiOrder;
  taskLabel: string;
  state: 'idle' | 'move' | 'gather' | 'build' | 'fight' | 'heal' | 'quirk' | 'sleep';
  abilityCd: number;
  abilityActiveTimer: number;
  attackCd: number;
  quirkTimer: number;
  quirkDuration: number;
  bubbleText: string;
  bubbleTimer: number;
  petCount: number;
  snacksGiven: number;
  tasksCompleted: number;
  flyStraightTimer: number;
  giantTimer: number;
  floppaModeTimer: number;
  breadLostTimer: number;
  secretUnlocked: boolean;
  hitFlash: number;
  animPhase: number;
  carryingItem?: string;
  carryingAmount?: number;
}

export type StructureKind =
  | 'fogata'
  | 'santuario'
  | 'cabana'
  | 'cofre'
  | 'taladro'
  | 'horno'
  | 'torre'
  | 'puente';

export interface KingdomStructureDef {
  id: StructureKind;
  name: string;
  short: string;
  desc: string;
  color: string;
  cost: Record<string, number>;
  buildWork: number;
  maxHp: number;
  radius: number;
  walkable?: boolean;
  machineType?: 'taladro' | 'horno' | 'cofre';
  popBonus?: number;
  lightRadius?: number;
}

export interface KingdomStructureInstance {
  id: string;
  kind: StructureKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  built: boolean;
  buildProgress: number;
  buildWork: number;
  fireCooldown: number;
  hitFlash: number;
}

const DEFAULT_SQUAD_BY_ROLE: Record<MichiRole, MichiSquad> = {
  produccion: 'recolectores',
  economia: 'recolectores',
  explorador: 'recolectores',
  curador: 'constructores',
  soporte: 'constructores',
  tanque: 'guardia',
  luchador: 'guardia',
  tirador: 'guardia',
  control: 'guardia',
  especial: 'guardia',
};

const SUMMON_COSTS: Record<MichiRarity, Record<string, number>> = {
  comun: { madera: 4, piedra: 2 },
  raro: { madera: 6, piedra: 4, fibra: 2 },
  epico: { madera: 8, piedra: 6, mineral: 3 },
  legendario: { madera: 12, piedra: 10, mineral: 6 },
  mitico: { madera: 10, piedra: 10, mineral: 8, gel: 3 },
};

const COOLDOWNS: Record<string, number> = {
  refunfunio: 6,
  teclitas: 9,
  nyam: 7,
  estiron: 8,
  del_techo: 8,
  licenciado_miau: 10,
  pusheencito: 6,
  ensaladita: 9,
  panadero: 8,
  pop: 5,
  bongo: 8,
  giro: 6,
  eh: 7,
  chillido: 9,
  bingus: 8,
  floppa: 7,
};

const QUIRK_LINES: Record<string, string[]> = {
  refunfunio: ['odio los lunes 😾', 'si pudiera... 💢', 'mrrp... no me gusta', 'no me toques'],
  teclitas: ['*teclea en el Casio* 🎹', '♪ solo épico ♪', '¡arriba dormilones!'],
  nyam: ['★ gatito estrella ★', 'nyan nyan~ 🌈', '¡arcoíris turbo!', '*flota feliz*'],
  estiron: ['¡soy gato banana! 🍌', 'waaa 😭🍌', 'me estirooo...', 'soy un puente banana'],
  del_techo: ['blep 👅', '👀 te vigilo', 'hola desde arriba', 'veo todo...'],
  licenciado_miau: ['☕ 0 ganas hoy', 'reunión a las 5', 'sinergia pura 💼', 'firmá acá, miau'],
  pusheencito: ['*ñam ñam* 🍪', '¿hay snacks?', '*rebota tierno*'],
  ensaladita: ['¡NO quiero ensalada!', '¡mesa indignada!', '😾 ¡qué gritás!'],
  panadero: ['pan calentito 🍞', 'beleza 👍', 'no me toquen el pan', 'amasando...'],
  pop: ['POP! 😮', 'pop pop pop!', '¡O gigante!'],
  bongo: ['*tap tap tap* 🥁', 'ritmo michi!', '♪ bongo loco ♪'],
  giro: ['oiiaiooo!! 🌀', 'oztia...', '*te mira fijamente*', 'modo licuadora'],
  eh: ['esperame... ⏳', 'deja pienso 🤓', '¿eh? 👁️👄👁️', 'de hecho... ☝️'],
  chillido: ['¡MIAAAAUUU!!', 'diavlo 😈', '¡energía 3 AM!', '¡oztiaz papu!'],
  bingus: ['...hola soy Bingus', '*vibra raro*', 'no me importa nada'],
  floppa: ['*cabe en caja mini*', 'respeto al Floppa', 'kerplunk.'],
};

export const PERSONAL_NICKNAMES: string[] = [
  'Bigotes',
  'Mochi',
  'Pelusa',
  'Chispita',
  'Bollo',
  'Cucho',
  'Nube',
  'Tito',
  'Canela',
  'Pantufla',
  'Fideo',
  'Turrón',
  'Pipa',
  'Sombra',
  'Galleta',
  'Copito',
];

export const RARITY_ORDER: MichiRarity[] = ['comun', 'raro', 'epico', 'legendario', 'mitico'];

export const RARITY_LABELS: Record<MichiRarity, { label: string; color: string; bg: string }> = {
  comun: { label: 'Común', color: '#d8d2c3', bg: 'rgba(120, 128, 122, 0.25)' },
  raro: { label: 'Raro', color: '#6fd3ff', bg: 'rgba(56, 152, 212, 0.25)' },
  epico: { label: 'Épico', color: '#d39bff', bg: 'rgba(155, 89, 218, 0.26)' },
  legendario: { label: 'Legendario', color: '#ffd166', bg: 'rgba(217, 155, 38, 0.28)' },
  mitico: { label: 'Mítico', color: '#ff8fb8', bg: 'rgba(220, 74, 134, 0.28)' },
};

export const ROLE_LABELS: Record<MichiRole, string> = {
  tanque: 'Tanque',
  soporte: 'Soporte',
  explorador: 'Explorador',
  economia: 'Economía',
  curador: 'Curador',
  control: 'Control',
  produccion: 'Producción',
  tirador: 'Tirador',
  luchador: 'Luchador',
  especial: 'Especial',
};

interface RawMichiJson {
  name: string;
  meme: string;
  role: MichiRole;
  rarity: MichiRarity;
  hp: number;
  damage: number;
  speed: number;
  ability: MichiAbilityDef;
  quirk: string;
  secret: string;
  color: string;
  visual: string;
}

const rawMichis = (michisJson as { michis: Record<string, RawMichiJson> }).michis;

export const MICHIS_LIST: MichiDef[] = Object.entries(rawMichis)
  .map(([id, m]) => ({
    id,
    ...m,
    defaultSquad: DEFAULT_SQUAD_BY_ROLE[m.role] ?? 'guardia',
    summonCost: { ...SUMMON_COSTS[m.rarity] },
    abilityCooldown: COOLDOWNS[id] ?? 7,
    quirkLines: QUIRK_LINES[id] ?? ['miau!'],
  }))
  .sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));

export const MICHIS_BY_ID: Record<string, MichiDef> = Object.fromEntries(
  MICHIS_LIST.map((m) => [m.id, m])
);

export function getMichiDef(id: string): MichiDef | undefined {
  return MICHIS_BY_ID[id];
}

export const STRUCTURE_ORDER: StructureKind[] = [
  'cabana',
  'cofre',
  'taladro',
  'horno',
  'torre',
  'puente',
  'fogata',
];

export const KINGDOM_STRUCTURES: Record<StructureKind, KingdomStructureDef> = {
  fogata: {
    id: 'fogata',
    name: 'Fogata del Reino',
    short: 'FOG',
    desc: 'Ilumina la noche y cura suavemente a los michis cercanos.',
    color: '#ff9442',
    cost: { madera: 5, piedra: 4 },
    buildWork: 3,
    maxHp: 140,
    radius: 16,
    lightRadius: 210,
  },
  santuario: {
    id: 'santuario',
    name: 'Santuario Rúnico',
    short: 'RUNA',
    desc: 'Monolito mágico para invocar a los 16 michis meme.',
    color: '#63d8ff',
    cost: { piedra: 12, mineral: 6 },
    buildWork: 6,
    maxHp: 260,
    radius: 20,
    lightRadius: 175,
  },
  cabana: {
    id: 'cabana',
    name: 'Cabaña Michi',
    short: 'CASA',
    desc: 'Techo de paja acogedor. +3 de capacidad para tu colonia.',
    color: '#c98e4b',
    cost: { madera: 7, fibra: 3 },
    buildWork: 4.5,
    maxHp: 160,
    radius: 22,
    popBonus: 3,
    lightRadius: 120,
  },
  cofre: {
    id: 'cofre',
    name: 'Cofre del Reino',
    short: 'COFR',
    desc: 'Depósito compartido donde los michis descargan recursos.',
    color: '#b67d3b',
    cost: { madera: 5, piedra: 2 },
    buildWork: 2.5,
    maxHp: 110,
    radius: 14,
    machineType: 'cofre',
  },
  taladro: {
    id: 'taladro',
    name: 'Aserradero / Taladro',
    short: 'TAL',
    desc: 'Extrae piedra automáticamente a 10 Hz (+bono Bongó).',
    color: '#808899',
    cost: { madera: 4, piedra: 5 },
    buildWork: 4,
    maxHp: 120,
    radius: 15,
    machineType: 'taladro',
  },
  horno: {
    id: 'horno',
    name: 'Horno Panadero',
    short: 'HORN',
    desc: 'Procesa mineral (+25% con Panadero en la colonia).',
    color: '#d96e3b',
    cost: { piedra: 7, madera: 3 },
    buildWork: 4,
    maxHp: 130,
    radius: 15,
    machineType: 'horno',
    lightRadius: 125,
  },
  torre: {
    id: 'torre',
    name: 'Torre Vigía',
    short: 'TORR',
    desc: 'Dispara bellotas/flechas a los bichos que se acercan.',
    color: '#8f9b74',
    cost: { madera: 6, piedra: 6 },
    buildWork: 4.5,
    maxHp: 180,
    radius: 16,
    lightRadius: 115,
  },
  puente: {
    id: 'puente',
    name: 'Puente de Madera',
    short: 'PUEN',
    desc: 'Permite cruzar ríos hacia islotes con cofres y campamentos.',
    color: '#a87444',
    cost: { madera: 4 },
    buildWork: 2,
    maxHp: 120,
    radius: 18,
    walkable: true,
  },
};

export function getStructureDef(kind: StructureKind): KingdomStructureDef {
  return KINGDOM_STRUCTURES[kind];
}
