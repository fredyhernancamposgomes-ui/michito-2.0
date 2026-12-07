import {
  getEnemyDef,
  getMachineDef,
  getResourceDef,
  RESOURCE_BONUS_DROPS,
} from './gameData';
import {
  addItemToInventory,
  craftRecipe,
  formatClock,
  getAttackPower,
  getHotbarItems,
  getNightDarkness,
  getToolPowerFor,
  hasItems,
  isNightAt,
  spendItemsFromInventory,
} from './gameRules';
import {
  ColonyEnemyRef,
  ColonyState,
  CommandTarget,
  computeKingdomBuffs,
  createStarterColony,
  getColonyCapacity,
  getHeroMichi,
  issueColonyCommand,
  KingdomBuffs,
  petMichi,
  setHeroMichi,
  stepColonyAI,
  summonMichiAtSanctuary,
  triggerMichiAbility,
} from './colonySim';
import {
  getMichiDef,
  getStructureDef,
  KingdomStructureInstance,
  MICHIS_LIST,
  MichiInstance,
  MichiOrderKind,
  MichiSquad,
  StructureKind,
} from './michiData';
import { MachineSim } from './machineSim';
import { SoundFx } from './soundFx';
import {
  BiomeId,
  CHUNK_PX,
  CHUNK_TILES,
  ResourceInstance,
  TILE_SIZE,
  WorldGen,
} from './worldGen';
import { CanvasRenderer, FloatingText, Particle, Projectile, TreasureChest } from './canvasRenderer';

export type GameModeState = 'title' | 'playing' | 'paused' | 'defeat';

export interface EnemyEntity extends ColonyEnemyRef {
  type: string;
  radius: number;
  speed: number;
  rate: number;
  color: string;
  boss: boolean;
  homeX?: number;
  homeY?: number;
  attackCd: number;
  telegraphTimer: number;
  telegraphDirX: number;
  telegraphDirY: number;
  hitFlash: number;
  knockVx: number;
  knockVy: number;
  animPhase: number;
  drop: { item: string; amount: number };
  score: number;
}

export interface HudMichiSummary {
  instanceId: string;
  defId: string;
  name: string;
  nickname: string;
  role: string;
  rarity: string;
  squad: MichiSquad;
  hp: number;
  maxHp: number;
  taskLabel: string;
  state: MichiInstance['state'];
  orderKind: MichiOrderKind;
  isHero: boolean;
  secretUnlocked: boolean;
  abilityCd: number;
  abilityMaxCd: number;
  abilityName: string;
  abilityActive: boolean;
}

export interface HudSnapshot {
  mode: GameModeState;
  heroName: string;
  heroDefId: string;
  heroAbilityName: string;
  heroAbilityDesc: string;
  heroAbilityCd: number;
  heroAbilityMaxCd: number;
  heroAbilityActive: boolean;
  health: number;
  maxHealth: number;
  day: number;
  clock: string;
  isNight: boolean;
  biome: BiomeId;
  biomeName: string;
  waveActive: boolean;
  waveNumber: number;
  enemiesAlive: number;
  score: number;
  inventory: Record<string, number>;
  hotbar: string[];
  selectedItem: string;
  selectedTarget: CommandTarget;
  pendingOrder: MichiOrderKind | null;
  buildMode: boolean;
  buildKind: StructureKind;
  michis: HudMichiSummary[];
  unlockedIds: string[];
  totalMichis: number;
  colonyCapacity: number;
  buffs: KingdomBuffs;
  contextHint: string;
  toast: string;
  muted: boolean;
  hasSave: boolean;
  structuresBuilt: number;
  blueprintsPending: number;
  heroX: number;
  heroY: number;
  heroFacingX: number;
  heroFacingY: number;
  michiPositions: Array<{ x: number; y: number; isHero: boolean }>;
  structurePositions: Array<{ x: number; y: number; kind: string }>;
  exploredKeys: string[];
}

const SAVE_KEY = 'michi_mundo_save_v1';

interface SavedKingdom {
  version: number;
  seed: number;
  day: number;
  time: number;
  score: number;
  waveNumber: number;
  inventory: Record<string, number>;
  removed: Record<string, boolean>;
  openedChests: Record<string, boolean>;
  colony: ColonyState;
  structures: KingdomStructureInstance[];
}

export class GameEngine {
  public mode: GameModeState = 'title';
  public seed = 12345;
  public worldGen = new WorldGen(12345);
  public machineSim = new MachineSim();
  public sound = new SoundFx();
  public renderer: CanvasRenderer;

  public colony: ColonyState = createStarterColony(0, -34);
  public structures: KingdomStructureInstance[] = [];
  public chests: TreasureChest[] = [];
  public openedChests: Record<string, boolean> = {};
  public enemies: EnemyEntity[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public abilityRings: Array<{ x: number; y: number; radius: number; maxRadius: number; color: string; life: number; maxLife: number }> = [];
  public rainbowTrail: Array<{ x: number; y: number; life: number }> = [];

  public inventory: Record<string, number> = {};
  public removed: Record<string, boolean> = {};
  public selectedItem = '';
  public buildMode = false;
  public buildKind: StructureKind = 'cabana';
  public pendingOrder: MichiOrderKind | null = null;

  public day = 1;
  public time = 0.44;
  public waveNumber = 0;
  public waveActive = false;
  public waveSpawnQueue: string[] = [];
  public waveSpawnTimer = 0;
  public score = 0;

  public cameraX = 0;
  public cameraY = -66;
  public shakeTrauma = 0;
  public hitstopTimer = 0;
  public elapsed = 0;
  public heroAttackSwing = 0;
  public heroAttackCd = 0;
  public heroStepTimer = 0;
  public heroHurtCd = 0;

  public chunks = new Map<string, ResourceInstance[]>();
  private keys = new Set<string>();
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private pointerWorldX = 0;
  private pointerWorldY = 0;
  private canvas: HTMLCanvasElement;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTs = 0;
  private hudAccum = 0;
  private saveAccum = 0;
  private nextEnemyId = 1;
  private nextStructureId = 10;
  private toastText = '';
  private toastTimer = 0;
  private exploredRegions = new Set<string>();
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onOpenModal: (modal: 'sanctuary' | 'build' | 'craft' | 'pause' | 'map' | null) => void;
  private modalOpen = false;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onOpenModal: (modal: 'sanctuary' | 'build' | 'craft' | 'pause' | 'map' | null) => void
  ) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;
    this.onOpenModal = onOpenModal;
    this.renderer = new CanvasRenderer(canvas);

    this.initNewKingdom(false);
    this.bindEvents();
    this.startLoop();
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) this.keys.clear();
  }

  public hasSavedGame(): boolean {
    try {
      return Boolean(window.localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  private getCampfirePos(): { x: number; y: number } {
    const camp = this.structures.find((s) => s.kind === 'fogata');
    return camp ? { x: camp.x, y: camp.y } : { x: 0, y: -34 };
  }

  private getSanctuaryPos(): { x: number; y: number } {
    const s = this.structures.find((st) => st.kind === 'santuario');
    return s ? { x: s.x, y: s.y } : { x: 88, y: 36 };
  }

  public initNewKingdom(enterPlaying: boolean): void {
    const prevSeed = this.seed;
    this.seed = 12345;
    if (prevSeed !== this.seed) {
      this.worldGen = new WorldGen(this.seed);
      this.renderer.resetWorldCache();
    }
    this.machineSim = new MachineSim();
    this.chunks.clear();
    this.removed = {};
    this.openedChests = {};
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.abilityRings = [];
    this.rainbowTrail = [];
    this.day = 1;
    this.time = 0.44;
    this.waveNumber = 0;
    this.waveActive = false;
    this.waveSpawnQueue = [];
    this.score = 0;
    this.buildMode = false;
    this.pendingOrder = null;
    this.exploredRegions.clear();
    this.markExploredAround(0, 0);
    for (const m of this.worldGen.mines) m.cooldown = 0;

    // Generous starter kingdom resources so players can immediately summon a Michi or build a blueprint!
    this.inventory = {
      madera: 14,
      piedra: 10,
      fibra: 8,
      mineral: 4,
      gel: 2,
      hacha_piedra: 1,
      pico_piedra: 1,
    };
    this.selectedItem = 'hacha_piedra';

    this.structures = [
      {
        id: 'st_fogata',
        kind: 'fogata',
        x: 0,
        y: -34,
        hp: 140,
        maxHp: 140,
        built: true,
        buildProgress: 3,
        buildWork: 3,
        fireCooldown: 0,
        hitFlash: 0,
      },
      {
        id: 'st_santuario',
        kind: 'santuario',
        x: 92,
        y: 36,
        hp: 260,
        maxHp: 260,
        built: true,
        buildProgress: 6,
        buildWork: 6,
        fireCooldown: 0,
        hitFlash: 0,
      },
      {
        id: 'st_cabana',
        kind: 'cabana',
        x: 164,
        y: -14,
        hp: 160,
        maxHp: 160,
        built: true,
        buildProgress: 4.5,
        buildWork: 4.5,
        fireCooldown: 0,
        hitFlash: 0,
      },
      {
        id: 'st_cofre',
        kind: 'cofre',
        x: -74,
        y: 26,
        hp: 110,
        maxHp: 110,
        built: true,
        buildProgress: 2.5,
        buildWork: 2.5,
        fireCooldown: 0,
        hitFlash: 0,
      },
    ];
    this.syncMachineSim();

    this.colony = createStarterColony(0, -34);

    // Island treasure chests (NW treasure islet + distant exploration chests)
    this.chests = [
      {
        id: 'chest_islet_nw',
        x: this.worldGen.treasureIsland.x,
        y: this.worldGen.treasureIsland.y,
        opened: false,
        loot: { madera: 8, piedra: 6, mineral: 5, gel: 3 },
      },
      {
        id: 'chest_camp_n',
        x: this.worldGen.campIsland.x + 34,
        y: this.worldGen.campIsland.y - 10,
        opened: false,
        loot: { madera: 10, piedra: 8, mineral: 6, gel: 4 },
      },
      {
        id: 'chest_ruins_sw',
        x: this.worldGen.ruinCenter.x,
        y: this.worldGen.ruinCenter.y,
        opened: false,
        loot: { madera: 12, piedra: 10, mineral: 8, gel: 5 },
      },
    ];

    // Spawn cozy island goblin/bug camp across the north river (matches the reference screenshot!)
    this.spawnCampEnemies();

    const hero = getHeroMichi(this.colony);
    this.cameraX = enterPlaying ? hero.x : 0;
    this.cameraY = enterPlaying ? hero.y - 24 : -78;

    this.ensureChunksAround(0, 0);
    this.setMode(enterPlaying ? 'playing' : 'title');
    if (enterPlaying) {
      this.showToast('¡Bienvenido a Michi Mundo! Usa 1-4 para comandar o E en el Santuario.');
    }
    this.emitHud();
  }

  private spawnCampEnemies(): void {
    const camp = this.worldGen.campIsland;
    const spots: Array<[string, number, number]> = [
      ['limo', camp.x - 36, camp.y + 4],
      ['escarabajo', camp.x + 26, camp.y + 8],
      ['limo', camp.x + 6, camp.y - 22],
    ];
    for (const [type, x, y] of spots) {
      this.spawnEnemyAt(type, x, y, camp.x, camp.y);
    }
  }

  public loadSavedKingdom(): boolean {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw) as SavedKingdom;
      if (!saved || saved.version !== 1 || !saved.colony || !Array.isArray(saved.structures)) {
        return false;
      }
      this.seed = saved.seed || 12345;
      this.worldGen = new WorldGen(this.seed);
      this.renderer.resetWorldCache();
      this.chunks.clear();
      this.day = saved.day || 1;
      this.time = typeof saved.time === 'number' ? saved.time : 0.44;
      this.score = saved.score || 0;
      this.waveNumber = saved.waveNumber || 0;
      this.inventory = { ...saved.inventory };
      this.removed = { ...saved.removed };
      this.openedChests = { ...saved.openedChests };
      this.colony = saved.colony;
      this.structures = saved.structures;
      this.enemies = [];
      this.projectiles = [];
      this.chests = [
        {
          id: 'chest_islet_nw',
          x: this.worldGen.treasureIsland.x,
          y: this.worldGen.treasureIsland.y,
          opened: Boolean(this.openedChests.chest_islet_nw),
          loot: { madera: 8, piedra: 6, mineral: 5, gel: 3 },
        },
        {
          id: 'chest_camp_n',
          x: this.worldGen.campIsland.x + 34,
          y: this.worldGen.campIsland.y - 10,
          opened: Boolean(this.openedChests.chest_camp_n),
          loot: { madera: 10, piedra: 8, mineral: 6, gel: 4 },
        },
        {
          id: 'chest_ruins_sw',
          x: this.worldGen.ruinCenter.x,
          y: this.worldGen.ruinCenter.y,
          opened: Boolean(this.openedChests.chest_ruins_sw),
          loot: { madera: 12, piedra: 10, mineral: 8, gel: 5 },
        },
      ];
      this.spawnCampEnemies();
      this.syncMachineSim();
      const hero = getHeroMichi(this.colony);
      this.cameraX = hero.x;
      this.cameraY = hero.y - 18;
      this.ensureChunksAround(hero.x, hero.y);
      this.setMode('playing');
      this.showToast('Reino cargado correctamente.');
      this.emitHud();
      return true;
    } catch {
      return false;
    }
  }

  public saveKingdom(): void {
    try {
      const payload: SavedKingdom = {
        version: 1,
        seed: this.seed,
        day: this.day,
        time: this.time,
        score: this.score,
        waveNumber: this.waveNumber,
        inventory: this.inventory,
        removed: this.removed,
        openedChests: this.openedChests,
        colony: this.colony,
        structures: this.structures,
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  public setMode(next: GameModeState): void {
    this.mode = next;
    document.body.dataset.state = next;
    this.emitHud();
  }

  public startGame(continueSave = false): void {
    if (continueSave && this.loadSavedKingdom()) return;
    this.initNewKingdom(true);
  }

  public toggleMute(): void {
    this.sound.muted = !this.sound.muted;
    this.emitHud();
  }

  public selectCommandTarget(target: CommandTarget): void {
    this.colony.selectedTarget = target;
    this.sound.play('command');
    this.emitHud();
  }

  public cycleCommandScope(): void {
    const cur = this.colony.selectedTarget;
    if (cur.scope === 'all') {
      this.colony.selectedTarget = { scope: 'squad', squad: 'recolectores' };
    } else if (cur.scope === 'squad' && cur.squad === 'recolectores') {
      this.colony.selectedTarget = { scope: 'squad', squad: 'constructores' };
    } else if (cur.scope === 'squad' && cur.squad === 'constructores') {
      this.colony.selectedTarget = { scope: 'squad', squad: 'guardia' };
    } else {
      this.colony.selectedTarget = { scope: 'all' };
    }
    this.sound.play('command');
    this.emitHud();
  }

  public assignMichiSquad(instanceId: string, squad: MichiSquad): void {
    const m = this.colony.michis.find((x) => x.instanceId === instanceId);
    if (!m) return;
    m.squad = squad;
    this.sound.play('command');
    this.emitHud();
  }

  public switchHeroTo(instanceId: string): void {
    if (setHeroMichi(this.colony, instanceId)) {
      const hero = getHeroMichi(this.colony);
      const def = getMichiDef(hero.defId);
      this.sound.play('summon');
      this.showToast(`Ahora controlás a ${def?.name ?? hero.nickname} (${hero.nickname})`);
      this.spawnBurst(hero.x, hero.y, def?.color ?? '#ffe082', 12);
      this.emitHud();
    }
  }

  public summonMichi(specificDefId?: string): { ok: boolean; reason?: string } {
    const sanctuary = this.getSanctuaryPos();
    const cap = getColonyCapacity(this.structures);
    const res = summonMichiAtSanctuary(
      this.colony,
      this.inventory,
      sanctuary.x,
      sanctuary.y,
      specificDefId,
      cap
    );
    if (!res.ok || !res.michi) {
      if (res.reason) this.showToast(res.reason);
      return { ok: false, reason: res.reason };
    }
    this.inventory = res.inventory;
    const def = getMichiDef(res.michi.defId);
    this.sound.play('summon');
    this.abilityRings.push({
      x: sanctuary.x,
      y: sanctuary.y,
      radius: 10,
      maxRadius: 96,
      color: '#63d8ff',
      life: 0.65,
      maxLife: 0.65,
    });
    this.spawnBurst(res.michi.x, res.michi.y, def?.color ?? '#63d8ff', 18);
    this.showToast(`¡${def?.name ?? 'Michi'} ("${res.michi.nickname}") se unió al reino!`);
    this.score += 50;
    this.saveKingdom();
    this.emitHud();
    return { ok: true };
  }

  public triggerOrderShortcut(kind: MichiOrderKind): void {
    this.buildMode = false;
    const hero = getHeroMichi(this.colony);

    if (kind === 'auto' || kind === 'follow' || kind === 'build') {
      this.pendingOrder = null;
      const count = issueColonyCommand(this.colony, kind, hero.x, hero.y);
      this.sound.play('command');
      const label =
        kind === 'build'
          ? 'Construir planos'
          : kind === 'follow'
            ? '¡Seguir al Héroe!'
            : 'Modo Autónomo';
      this.showToast(
        count > 0
          ? `Orden "${label}" enviada a ${count} michi${count > 1 ? 's' : ''}.`
          : 'No hay michis en el grupo seleccionado.'
      );
      this.emitHud();
      return;
    }

    // For gather / defend: immediately order around hero AND allow clicking anywhere on map to pinpoint!
    const count = issueColonyCommand(this.colony, kind, hero.x, hero.y);
    this.pendingOrder = kind;
    this.sound.play('command');
    this.showToast(
      count > 0
        ? `Orden "${kind === 'gather' ? 'Recolectar' : 'Defender'}" activa (${count}). Clic en el mapa para marcar punto.`
        : 'Seleccioná un michi o escuadrón primero.'
    );
    this.emitHud();
  }

  public toggleBuildMode(kind?: StructureKind): void {
    if (kind) {
      this.buildKind = kind;
      this.buildMode = true;
      this.pendingOrder = null;
    } else {
      this.buildMode = !this.buildMode;
      if (this.buildMode) this.pendingOrder = null;
    }
    this.emitHud();
  }

  public placeBlueprintAt(wx: number, wy: number): boolean {
    const def = getStructureDef(this.buildKind);
    if (!def) return false;

    const gx = Math.floor(wx / TILE_SIZE);
    const gy = Math.floor(wy / TILE_SIZE);
    const tile = this.worldGen.sample(gx, gy);

    if (def.id === 'puente') {
      if (!tile.water) {
        this.showToast('El Puente de Madera se coloca sobre el agua.');
        return false;
      }
    } else if (tile.water) {
      this.showToast('Esa estructura debe ir en tierra firme.');
      return false;
    }

    for (const s of this.structures) {
      if (Math.hypot(s.x - wx, s.y - wy) < (s.kind === 'puente' ? 22 : 34)) {
        this.showToast('Ya hay una estructura muy cerca.');
        return false;
      }
    }

    if (!hasItems(this.inventory, def.cost)) {
      this.showToast(`Faltan materiales para ${def.name}.`);
      return false;
    }

    const nextInv = spendItemsFromInventory(this.inventory, def.cost);
    if (!nextInv) return false;
    this.inventory = nextInv;

    const inst: KingdomStructureInstance = {
      id: `st_${this.nextStructureId++}`,
      kind: def.id,
      x: wx,
      y: wy,
      hp: Math.round(def.maxHp * 0.35),
      maxHp: def.maxHp,
      built: false,
      buildProgress: 0,
      buildWork: def.buildWork,
      fireCooldown: 0,
      hitFlash: 0,
    };
    this.structures.push(inst);
    this.sound.play('place');
    this.spawnBurst(wx, wy, '#ffe082', 10);

    // Automatically call free/constructor michis to build!
    issueColonyCommand(this.colony, 'build', wx, wy, inst.id, {
      scope: 'squad',
      squad: 'constructores',
    });
    this.showToast(`Plano de ${def.name} colocado. ¡Tus michis van a construirlo!`);
    this.buildMode = false;
    this.saveKingdom();
    this.emitHud();
    return true;
  }

  public craft(recipeId: string): boolean {
    const res = craftRecipe(this.inventory, recipeId);
    if (!res.ok) {
      this.showToast('Faltan materiales para esa receta.');
      return false;
    }
    this.inventory = res.inventory;
    this.sound.play('craft');
    this.showToast(`¡Crafteado: ${res.craftedId}!`);
    this.saveKingdom();
    this.emitHud();
    return true;
  }

  public triggerHeroAbility(): void {
    if (this.mode !== 'playing') return;
    const hero = getHeroMichi(this.colony);
    const events = triggerMichiAbility(hero, this.colony, this.enemies);
    if (events.length === 0) {
      this.showToast(`Habilidad recargando (${hero.abilityCd.toFixed(1)}s)`);
      return;
    }
    this.sound.play('ability');
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
    this.applyColonyEvents(events);
    this.emitHud();
  }

  public triggerContextInteract(): void {
    if (this.mode !== 'playing') return;
    const hero = getHeroMichi(this.colony);

    // 1. Near Runic Sanctuary -> open 16-Michi Sanctuary modal!
    const sanc = this.getSanctuaryPos();
    if (Math.hypot(hero.x - sanc.x, hero.y - sanc.y) < 72) {
      this.sound.play('command');
      this.onOpenModal('sanctuary');
      return;
    }

    // 2. Near any of the 5 World Mines -> extract rich ore vein!
    for (const mine of this.worldGen.mines) {
      if (Math.hypot(hero.x - mine.x, hero.y - mine.y) < 76) {
        if (mine.cooldown > 0) {
          this.showToast(`${mine.name}: vetas regenerándose (${Math.ceil(mine.cooldown)}s)`);
          return;
        }
        mine.cooldown = 18;
        const lootLabels: string[] = [];
        for (const [item, amt] of Object.entries(mine.loot)) {
          this.inventory = addItemToInventory(this.inventory, item, amt);
          lootLabels.push(`+${amt} ${item}`);
        }
        this.score += 65;
        this.sound.play('mine');
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.22);
        this.spawnBurst(mine.x, mine.y - 6, '#ffd24c', 16);
        this.addFloatingText(mine.x, mine.y - 24, lootLabels.slice(0, 2).join(' · '), '#ffe082');
        this.showToast(`¡Extracción en ${mine.name}: ${lootLabels.join(', ')}!`);
        this.saveKingdom();
        this.emitHud();
        return;
      }
    }

    // 3. Near unopened Treasure Chest -> open it!
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(hero.x - c.x, hero.y - c.y) < 52) {
        c.opened = true;
        this.openedChests[c.id] = true;
        for (const [item, amt] of Object.entries(c.loot)) {
          this.inventory = addItemToInventory(this.inventory, item, amt);
        }
        this.score += 80;
        this.sound.play('chest');
        this.spawnBurst(c.x, c.y, '#ffd166', 18);
        this.addFloatingText(c.x, c.y - 16, '¡Cofre del Tesoro!', '#ffd166');
        this.showToast('¡Abriste un Cofre del Tesoro con suministros raros!');
        this.saveKingdom();
        this.emitHud();
        return;
      }
    }

    // 4. Near another Michi -> PET them! (triggers Don Refunfuño secret at 3 pets!)
    let nearestMichi: MichiInstance | null = null;
    let bestD = 58;
    for (const m of this.colony.michis) {
      if (m.instanceId === hero.instanceId) continue;
      const d = Math.hypot(m.x - hero.x, m.y - hero.y);
      if (d < bestD) {
        bestD = d;
        nearestMichi = m;
      }
    }
    if (nearestMichi) {
      const evs = petMichi(nearestMichi);
      this.sound.play('pet');
      this.applyColonyEvents(evs);
      this.emitHud();
      return;
    }

    // 4. Near unfinished blueprint -> hero helps hammer!
    for (const s of this.structures) {
      if (!s.built && Math.hypot(hero.x - s.x, hero.y - s.y) < 58) {
        s.buildProgress += 1.5;
        this.sound.play('place');
        this.spawnBurst(s.x, s.y, '#ffe082', 6);
        if (s.buildProgress >= s.buildWork) {
          s.built = true;
          s.hp = s.maxHp;
          this.syncMachineSim();
          this.addFloatingText(s.x, s.y - 16, '¡Construido!', '#ffe082');
        }
        this.emitHud();
        return;
      }
    }

    // 5. Fallback -> hero performs quick attack/harvest
    this.performHeroAttack(hero.x + hero.facingX * 26, hero.y + hero.facingY * 26);
  }

  public summonNightWaveNow(): void {
    if (this.mode !== 'playing') return;
    if (this.waveActive) {
      this.showToast('¡Ya hay una oleada en curso!');
      return;
    }
    this.startWave();
  }

  private startWave(): void {
    this.waveNumber += 1;
    this.waveActive = true;
    const count = 4 + this.waveNumber * 2;
    this.waveSpawnQueue = [];
    for (let i = 0; i < count; i++) {
      const r = i % 3;
      this.waveSpawnQueue.push(r === 0 ? 'limo' : r === 1 ? 'escarabajo' : 'avispa');
    }
    if (this.waveNumber % 2 === 0) {
      this.waveSpawnQueue.push('jefe_escarabajo');
    }
    this.waveSpawnTimer = 0.5;
    this.sound.play('nightHorn');
    this.showToast(`¡Oleada ${this.waveNumber}! ¡A defender Michi Mundo!`);
    this.emitHud();
  }

  private spawnEnemyAt(type: string, x: number, y: number, homeX?: number, homeY?: number): void {
    const def = getEnemyDef(type) ?? getEnemyDef('limo');
    if (!def) return;
    this.enemies.push({
      id: this.nextEnemyId++,
      type: def.id,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: def.hp,
      maxHp: def.hp,
      damage: def.damage,
      radius: def.radius,
      speed: def.speed,
      rate: def.rate,
      color: def.color,
      boss: Boolean(def.boss),
      homeX,
      homeY,
      attackCd: 0.6,
      telegraphTimer: 0,
      telegraphDirX: 0,
      telegraphDirY: 0,
      stunTimer: 0,
      confusedTimer: 0,
      terrifiedTimer: 0,
      hesitateTimer: 0,
      hitFlash: 0,
      knockVx: 0,
      knockVy: 0,
      animPhase: Math.random() * 6,
      drop: def.drop,
      score: def.score,
    });
  }

  private syncMachineSim(): void {
    const builtMachines = this.structures
      .filter((s) => s.built && (s.kind === 'taladro' || s.kind === 'horno' || s.kind === 'cofre'))
      .map((s) => ({
        id: s.id,
        type: s.kind,
        x: s.x,
        y: s.y,
        progress: 0,
        working: false,
        bufferIn: {} as Record<string, number>,
        bufferOut: {} as Record<string, number>,
      }));
    // Preserve existing machine inventories where IDs match
    const existing = new Map(this.machineSim.machines.map((m) => [m.id, m]));
    this.machineSim.machines = builtMachines.map((m) => existing.get(m.id) ?? m);
  }

  public isWalkable(wx: number, wy: number, allowWaterBridge = false): boolean {
    const gx = Math.floor(wx / TILE_SIZE);
    const gy = Math.floor(wy / TILE_SIZE);
    const tile = this.worldGen.sample(gx, gy);
    // Free open-world exploration: shallow water can be waded through smoothly; only deep water needs a bridge or flight!
    if (!tile.water || tile.biome === 'water') return true;
    if (allowWaterBridge) return true;
    if (this.worldGen.isOnSteppingStone(wx, wy)) return true;
    for (const s of this.structures) {
      if (s.built && s.kind === 'puente' && Math.hypot(s.x - wx, s.y - wy) <= 30) {
        return true;
      }
    }
    return false;
  }

  private markExploredAround(wx: number, wy: number): void {
    const rx = Math.floor(wx / (TILE_SIZE * 8));
    const ry = Math.floor(wy / (TILE_SIZE * 8));
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.exploredRegions.add(`${rx + dx},${ry + dy}`);
      }
    }
  }

  private performHeroAttack(tx: number, ty: number): void {
    if (this.heroAttackCd > 0) return;
    const hero = getHeroMichi(this.colony);
    const def = getMichiDef(hero.defId);
    const dx = tx - hero.x;
    const dy = ty - hero.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      hero.facingX = dx / dist;
      hero.facingY = dy / dist;
    }
    this.heroAttackSwing = 0.22;
    this.heroAttackCd = 0.34;
    this.sound.play('swing');

    const atkPower =
      Math.max(getAttackPower(this.selectedItem), def?.damage ?? 6) *
      (hero.floppaModeTimer > 0 ? 2 : 1);

    // Hit enemies in arc
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - hero.x, e.y - hero.y);
      if (d <= 62) {
        this.damageEnemy(e, atkPower, hero.facingX, hero.facingY);
        hitAny = true;
      }
    }
    if (hitAny) return;

    // Otherwise chop/mine nearest resource in reach
    const resources = this.getNearbyResources(hero.x, hero.y);
    let bestRes: ResourceInstance | null = null;
    let bestD = 58;
    for (const r of resources) {
      if (r.hp <= 0) continue;
      const d = Math.hypot(r.x - hero.x, r.y - hero.y);
      if (d < bestD) {
        bestD = d;
        bestRes = r;
      }
    }
    if (bestRes) {
      const power = getToolPowerFor(this.selectedItem, bestRes.kind) + 1;
      bestRes.hp -= power;
      bestRes.hitFlash = 0.16;
      bestRes.shakeTimer = 0.16;
      this.sound.play(bestRes.kind === 'rock' || bestRes.kind === 'crystal' ? 'mine' : 'chop');
      this.spawnBurst(bestRes.x, bestRes.y, '#d6c89a', 6);
      if (bestRes.hp <= 0) {
        this.collectResource(bestRes);
      }
    }
  }

  private collectResource(res: ResourceInstance): void {
    this.removed[res.id] = true;
    const def = getResourceDef(res.kind);
    if (!def) return;
    const buffs = computeKingdomBuffs(this.colony);
    const amount = Math.max(1, Math.round(def.loot.amount * buffs.gatherMultiplier));
    this.inventory = addItemToInventory(this.inventory, def.loot.item, amount);
    const bonus = RESOURCE_BONUS_DROPS[res.kind];
    let label = `+${amount} ${def.loot.item}`;
    if (bonus) {
      this.inventory = addItemToInventory(this.inventory, bonus.item, bonus.amount);
      label += ` · +${bonus.amount} ${bonus.item.replace('madera_', '')}`;
    }
    this.score += 10;
    this.sound.play('pickup');
    this.addFloatingText(res.x, res.y - 12, label, '#a3f78b');
    this.emitHud();
  }

  private damageEnemy(e: EnemyEntity, dmg: number, dirX: number, dirY: number): void {
    e.hp -= dmg;
    e.hitFlash = 0.16;
    e.knockVx += dirX * 130;
    e.knockVy += dirY * 130;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
    this.sound.play('hit');
    this.addFloatingText(e.x, e.y - 14, `-${dmg}`, '#ff8f70');
    this.spawnBurst(e.x, e.y, e.color, 7);

    if (e.hp <= 0) {
      this.score += e.score;
      this.inventory = addItemToInventory(this.inventory, e.drop.item, e.drop.amount);
      this.sound.play('enemyKo');
      this.spawnBurst(e.x, e.y, '#ffe082', 14);
      this.addFloatingText(e.x, e.y - 22, `+${e.drop.amount} ${e.drop.item}`, '#ffe082');
    }
  }

  private applyColonyEvents(events: ReturnType<typeof stepColonyAI>): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'gather_loot':
        case 'quarterly_bonus':
          if (ev.item && ev.amount) {
            this.inventory = addItemToInventory(this.inventory, ev.item, ev.amount);
            this.score += ev.type === 'quarterly_bonus' ? 40 : 8;
            this.addFloatingText(ev.x, ev.y - 12, ev.text ?? `+${ev.amount}`, ev.color ?? '#a3f78b');
          }
          break;
        case 'structure_built':
          this.syncMachineSim();
          this.sound.play('craft');
          this.score += 45;
          this.spawnBurst(ev.x, ev.y, '#ffe082', 14);
          this.addFloatingText(ev.x, ev.y - 18, '¡Construido!', '#ffe082');
          break;
        case 'enemy_hit': {
          const enemy = this.enemies.find((e) => e.id === ev.enemyId && e.hp > 0);
          if (enemy && ev.damage) {
            const m = this.colony.michis.find((x) => x.instanceId === ev.michiId);
            const dx = m ? enemy.x - m.x : 1;
            const dy = m ? enemy.y - m.y : 0;
            const len = Math.max(1, Math.hypot(dx, dy));
            this.damageEnemy(enemy, ev.damage, dx / len, dy / len);
          }
          break;
        }
        case 'heal_ally':
          this.sound.play('pet');
          this.spawnBurst(ev.x, ev.y, '#7ee787', 8);
          this.addFloatingText(ev.x, ev.y - 12, ev.text ?? '+HP', '#7ee787');
          break;
        case 'ability_fx':
          this.abilityRings.push({
            x: ev.x,
            y: ev.y,
            radius: 10,
            maxRadius: ev.radius ?? 76,
            color: ev.color ?? '#ffe082',
            life: 0.45,
            maxLife: 0.45,
          });
          this.spawnBurst(ev.x, ev.y, ev.color ?? '#ffe082', 12);
          break;
        case 'secret_unlocked':
          this.sound.play('summon');
          this.showToast(ev.text ?? '¡Secreto descubierto!');
          this.addFloatingText(ev.x, ev.y - 20, '★ ¡SECRETO! ★', '#ffd166');
          break;
        case 'pet_heart':
          this.addFloatingText(ev.x, ev.y - 12, '♥', '#ff8fb8');
          break;
      }
    }
  }

  private getNearbyResources(wx: number, wy: number): ResourceInstance[] {
    const cx = Math.floor(wx / CHUNK_PX);
    const cy = Math.floor(wy / CHUNK_PX);
    const list: ResourceInstance[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(`${cx + dx},${cy + dy}`);
        if (chunk) list.push(...chunk);
      }
    }
    return list;
  }

  private ensureChunksAround(wx: number, wy: number): void {
    const cx = Math.floor(wx / CHUNK_PX);
    const cy = Math.floor(wy / CHUNK_PX);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const key = `${cx + dx},${cy + dy}`;
        if (!this.chunks.has(key)) {
          const items = this.worldGen.generateChunkResources(
            cx + dx,
            cy + dy,
            this.removed,
            (kind) => getResourceDef(kind)?.hp ?? 5
          );
          this.chunks.set(key, items);
        }
      }
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastText = '';
    }
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.2);
    }

    // Even on title screen, keep the HD-2D diorama kingdom gently alive!
    if (this.mode === 'title') {
      const camp = this.getCampfirePos();
      this.cameraX = Math.sin(this.elapsed * 0.2) * 18;
      this.cameraY = -72 + Math.cos(this.elapsed * 0.16) * 8;
      const nearbyRes = this.getNearbyResources(0, 0);
      stepColonyAI(
        this.colony,
        {
          heroX: camp.x,
          heroY: camp.y + 42,
          campfireX: camp.x,
          campfireY: camp.y,
          resources: nearbyRes,
          structures: this.structures,
          enemies: [],
          getResourceLoot: (k) => getResourceDef(k)?.loot,
          isWalkable: (x, y, b) => this.isWalkable(x, y, b),
        },
        dt
      );
      this.updateParticles(dt);
      return;
    }

    if (this.mode !== 'playing' || this.modalOpen) return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Day / Night cycle (full day = ~180s)
    const wasNight = isNightAt(this.time);
    this.time += dt / 180;
    if (this.time >= 1) {
      this.time -= 1;
      this.day += 1;
    }
    const nowNight = isNightAt(this.time);
    if (!wasNight && nowNight && !this.waveActive) {
      this.startWave();
    }

    // Hero movement
    const hero = getHeroMichi(this.colony);
    const heroDef = getMichiDef(hero.defId);
    if (this.heroAttackSwing > 0) this.heroAttackSwing = Math.max(0, this.heroAttackSwing - dt);
    if (this.heroAttackCd > 0) this.heroAttackCd = Math.max(0, this.heroAttackCd - dt);
    if (this.heroHurtCd > 0) this.heroHurtCd = Math.max(0, this.heroHurtCd - dt);

    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    // Mine vein cooldowns tick
    for (const mine of this.worldGen.mines) {
      if (mine.cooldown > 0) mine.cooldown = Math.max(0, mine.cooldown - dt);
    }

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      hero.facingX = mx;
      hero.facingY = my;
      const baseSpeed = 112 + (heroDef?.speed ?? 50) * 0.74;
      const nyamBonus = hero.defId === 'nyam' ? 1.25 : 1;
      const onWater = this.worldGen.isWaterAt(Math.floor(hero.x / TILE_SIZE), Math.floor(hero.y / TILE_SIZE));
      const wadeMult = onWater && hero.defId !== 'nyam' ? 0.74 : 1;
      const speed = baseSpeed * nyamBonus * wadeMult;
      const allowBridge = hero.defId === 'nyam' || hero.defId === 'estiron';
      const nx = hero.x + mx * speed * dt;
      const ny = hero.y + my * speed * dt;
      if (this.isWalkable(nx, hero.y, allowBridge)) hero.x = nx;
      if (this.isWalkable(hero.x, ny, allowBridge)) hero.y = ny;
      hero.state = 'move';
      this.markExploredAround(hero.x, hero.y);
      this.heroStepTimer -= dt;
      if (this.heroStepTimer <= 0) {
        this.heroStepTimer = 0.28;
        this.sound.play('step');
      }
      if (hero.defId === 'nyam') {
        hero.flyStraightTimer += dt;
        this.rainbowTrail.push({ x: hero.x, y: hero.y, life: 1.4 });
        if (this.rainbowTrail.length > 42) this.rainbowTrail.shift();
      }
    } else {
      hero.state = 'idle';
      hero.flyStraightTimer = 0;
    }

    // Smooth camera follow
    this.cameraX += (hero.x - this.cameraX) * Math.min(1, dt * 8);
    this.cameraY += (hero.y - 14 - this.cameraY) * Math.min(1, dt * 8);
    this.ensureChunksAround(hero.x, hero.y);

    // Update colony autonomous AI & abilities
    const camp = this.getCampfirePos();
    const nearbyResources = this.getNearbyResources(hero.x, hero.y);
    const colonyEvents = stepColonyAI(
      this.colony,
      {
        heroX: hero.x,
        heroY: hero.y,
        campfireX: camp.x,
        campfireY: camp.y,
        resources: nearbyResources,
        structures: this.structures,
        enemies: this.enemies,
        getResourceLoot: (k) => getResourceDef(k)?.loot,
        isWalkable: (x, y, b) => this.isWalkable(x, y, b),
      },
      dt
    );
    this.applyColonyEvents(colonyEvents);

    // Clean removed resources from chunks
    for (const [key, list] of this.chunks.entries()) {
      let dirty = false;
      for (const r of list) {
        if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt);
        if (r.shakeTimer > 0) r.shakeTimer = Math.max(0, r.shakeTimer - dt);
        if (r.hp <= 0) {
          this.removed[r.id] = true;
          dirty = true;
        }
      }
      if (dirty) {
        this.chunks.set(
          key,
          list.filter((r) => r.hp > 0)
        );
      }
    }

    // 10 Hz MachineSim (boosted by Bongó & Panadero!)
    const buffs = computeKingdomBuffs(this.colony);
    this.machineSim.advance(dt * buffs.machineSpeedMultiplier);
    // Collect any produced items stored in Cofre del Reino into shared kingdom inventory
    for (const m of this.machineSim.machines) {
      const def = getMachineDef(m.type);
      if (def?.storage) {
        for (const [itemId, qty] of Object.entries(m.bufferOut)) {
          if (qty > 0) {
            const mult = itemId === 'mineral' || itemId === 'lingote' ? buffs.furnaceMultiplier : 1;
            this.inventory = addItemToInventory(
              this.inventory,
              itemId,
              Math.max(1, Math.round(qty * mult))
            );
            delete m.bufferOut[itemId];
          }
        }
      }
    }

    // Watchtower auto-turrets
    for (const s of this.structures) {
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
      if (!s.built || s.kind !== 'torre') continue;
      if (s.fireCooldown > 0) {
        s.fireCooldown -= dt;
        continue;
      }
      const target = this.enemies.find((e) => e.hp > 0 && Math.hypot(e.x - s.x, e.y - s.y) < 175);
      if (target) {
        s.fireCooldown = 1.15;
        const dx = target.x - s.x;
        const dy = target.y - s.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        this.projectiles.push({
          x: s.x,
          y: s.y - 16,
          vx: (dx / len) * 230,
          vy: (dy / len) * 230,
          damage: 7,
          color: '#ffe082',
          life: 1.1,
        });
      }
    }

    // Update projectiles
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 7) {
          this.damageEnemy(e, p.damage, p.vx / 230, p.vy / 230);
          p.life = 0;
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);

    // Wave spawning
    if (this.waveActive && this.waveSpawnQueue.length > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        this.waveSpawnTimer = 1.6;
        const nextType = this.waveSpawnQueue.shift()!;
        const angle = Math.random() * Math.PI * 2;
        const sx = camp.x + Math.cos(angle) * 290;
        const sy = camp.y + Math.sin(angle) * 240;
        this.spawnEnemyAt(nextType, sx, sy);
      }
    }

    // Update enemies
    this.updateEnemies(dt, hero, buffs);

    if (this.waveActive && this.waveSpawnQueue.length === 0 && this.enemies.filter((e) => !e.homeX).length === 0) {
      this.waveActive = false;
      this.score += 120 * this.waveNumber;
      this.inventory = addItemToInventory(this.inventory, 'mineral', 3 + this.waveNumber);
      this.inventory = addItemToInventory(this.inventory, 'madera', 5);
      this.sound.play('victory');
      this.showToast(`¡Oleada ${this.waveNumber} superada! +Botín del Reino.`);
      this.saveKingdom();
    }

    // Update VFX
    this.updateParticles(dt);

    // Check hero defeat (auto-revive if another colony michi is alive, or defeat if whole colony wiped)
    if (hero.hp <= 0) {
      const aliveAlly = this.colony.michis.find((m) => m.hp > 0 && m.instanceId !== hero.instanceId);
      if (aliveAlly) {
        this.switchHeroTo(aliveAlly.instanceId);
        hero.hp = Math.round(hero.maxHp * 0.4);
        hero.x = camp.x;
        hero.y = camp.y + 32;
      } else {
        this.sound.play('defeat');
        this.setMode('defeat');
      }
    }

    // Periodic HUD + autosave (throttled cleanly; instant emit still fires on every user action)
    this.hudAccum += dt;
    if (this.hudAccum >= 0.3) {
      this.hudAccum = 0;
      this.emitHud();
    }
    this.saveAccum += dt;
    if (this.saveAccum >= 15) {
      this.saveAccum = 0;
      this.saveKingdom();
    }
  }

  private updateEnemies(dt: number, hero: MichiInstance, buffs: KingdomBuffs): void {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.animPhase += dt * 6;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.attackCd > 0) e.attackCd = Math.max(0, e.attackCd - dt);
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }
      if (e.hesitateTimer > 0) {
        e.hesitateTimer = Math.max(0, e.hesitateTimer - dt);
        continue;
      }
      if (e.confusedTimer > 0) e.confusedTimer = Math.max(0, e.confusedTimer - dt);
      if (e.terrifiedTimer > 0) e.terrifiedTimer = Math.max(0, e.terrifiedTimer - dt);

      // Apply knockback decay
      if (Math.hypot(e.knockVx, e.knockVy) > 4) {
        e.x += e.knockVx * dt;
        e.y += e.knockVy * dt;
        e.knockVx *= Math.pow(0.06, dt);
        e.knockVy *= Math.pow(0.06, dt);
      }

      // Confused enemies (Ensaladita!) attack another enemy
      if (e.confusedTimer > 0) {
        const other = this.enemies.find((o) => o.id !== e.id && o.hp > 0);
        if (other) {
          const dx = other.x - e.x;
          const dy = other.y - e.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          e.x += (dx / dist) * e.speed * dt;
          e.y += (dy / dist) * e.speed * dt;
          if (dist < e.radius + other.radius + 6 && e.attackCd <= 0) {
            e.attackCd = 1.0;
            this.damageEnemy(other, e.damage, dx / dist, dy / dist);
          }
          continue;
        }
      }

      // Camp guards stay near their island unless player/michis come close
      let targetMichi: MichiInstance | null = null;
      let bestDist = e.homeX !== undefined ? 135 : 560;
      for (const m of this.colony.michis) {
        if (m.hp <= 0) continue;
        const d = Math.hypot(m.x - e.x, m.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          targetMichi = m;
        }
      }

      if (!targetMichi && e.homeX !== undefined && e.homeY !== undefined) {
        const dx = e.homeX - e.x;
        const dy = e.homeY - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 18) {
          e.x += (dx / dist) * e.speed * 0.55 * dt;
          e.y += (dy / dist) * e.speed * 0.55 * dt;
        }
        continue;
      }

      const tgt = targetMichi ?? hero;
      const dx = tgt.x - e.x;
      const dy = tgt.y - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      if (dist > e.radius + 14) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      } else if (e.attackCd <= 0) {
        // Don Refunfuño passive: Mala cara hesitation!
        if (tgt.defId === 'refunfunio' && Math.random() < 0.35) {
          e.hesitateTimer = 1.0;
          continue;
        }
        e.attackCd = e.rate;
        // ¿Eh? passive: 20% dodge! Bingus: -15% enemy accuracy!
        const dodgeChance = (tgt.defId === 'eh' ? 0.2 : 0) + buffs.enemyAccuracyPenalty;
        if (Math.random() < dodgeChance) {
          this.addFloatingText(tgt.x, tgt.y - 16, tgt.defId === 'eh' ? '¿eh? *esquiva*' : '¡Falló!', '#9ee7ff');
          continue;
        }
        const rawDmg = e.terrifiedTimer > 0 ? Math.round(e.damage * 0.7) : e.damage;
        const finalDmg = Math.max(1, rawDmg - tgt.defenseBonus);
        if (tgt.instanceId === hero.instanceId && this.heroHurtCd > 0) continue;
        tgt.hp = Math.max(0, tgt.hp - finalDmg);
        tgt.hitFlash = 0.2;
        if (tgt.defId === 'panadero' && Math.random() < 0.3) {
          tgt.breadLostTimer = 6.0;
          tgt.bubbleText = '¡MI PAN! 🍞💢';
          tgt.bubbleTimer = 2.4;
          tgt.secretUnlocked = true;
        }
        if (tgt.instanceId === hero.instanceId) {
          this.heroHurtCd = 0.55;
          this.sound.play('playerHurt');
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
        }
        this.addFloatingText(tgt.x, tgt.y - 14, `-${finalDmg}`, '#ff6b6b');
      }
    }

    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const t of this.floatingTexts) {
      t.y -= 24 * dt;
      t.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((t) => t.life > 0);

    for (const r of this.abilityRings) {
      r.life -= dt;
      const f = 1 - r.life / r.maxLife;
      r.radius = 12 + (r.maxRadius - 12) * f;
    }
    this.abilityRings = this.abilityRings.filter((r) => r.life > 0);

    for (const tr of this.rainbowTrail) {
      tr.life -= dt;
    }
    this.rainbowTrail = this.rainbowTrail.filter((tr) => tr.life > 0);
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 24 + Math.random() * 68;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        size: 2 + Math.random() * 2.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
    if (this.particles.length > 160) {
      this.particles.splice(0, this.particles.length - 160);
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    if (this.floatingTexts.length > 28) this.floatingTexts.shift();
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 3.4;
  }

  private getContextHint(): string {
    if (this.mode !== 'playing') return '';
    const hero = getHeroMichi(this.colony);
    const sanc = this.getSanctuaryPos();
    if (Math.hypot(hero.x - sanc.x, hero.y - sanc.y) < 72) {
      return '[E] Santuario Rúnico — Invocar los 16 Michis';
    }
    for (const mine of this.worldGen.mines) {
      if (Math.hypot(hero.x - mine.x, hero.y - mine.y) < 76) {
        return mine.cooldown > 0
          ? `${mine.name} regenerando vetas (${Math.ceil(mine.cooldown)}s)`
          : `[E] Extraer minerales en ${mine.name}`;
      }
    }
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(hero.x - c.x, hero.y - c.y) < 52) {
        return '[E] Abrir Cofre del Tesoro';
      }
    }
    for (const m of this.colony.michis) {
      if (m.instanceId !== hero.instanceId && Math.hypot(m.x - hero.x, m.y - hero.y) < 52) {
        const def = getMichiDef(m.defId);
        return `[E] Acariciar a ${def?.name ?? m.nickname}`;
      }
    }
    if (this.buildMode) {
      return `Colocar plano: ${getStructureDef(this.buildKind).name} (Clic para ubicar · Esc cancela)`;
    }
    if (this.pendingOrder) {
      return `Clic en el mapa para marcar punto de "${this.pendingOrder === 'gather' ? 'Recolectar' : 'Defender'}"`;
    }
    return '';
  }

  public emitHud(): void {
    const hero = getHeroMichi(this.colony);
    const heroDef = getMichiDef(hero.defId) ?? MICHIS_LIST[0];
    const gx = Math.floor(hero.x / TILE_SIZE);
    const gy = Math.floor(hero.y / TILE_SIZE);
    const biome = this.worldGen.biomeAt(gx, gy);
    const buffs = computeKingdomBuffs(this.colony);

    const michisSummary: HudMichiSummary[] = this.colony.michis.map((m) => {
      const d = getMichiDef(m.defId) ?? MICHIS_LIST[0];
      return {
        instanceId: m.instanceId,
        defId: m.defId,
        name: d.name,
        nickname: m.nickname,
        role: d.role,
        rarity: d.rarity,
        squad: m.squad,
        hp: Math.ceil(m.hp),
        maxHp: m.maxHp,
        taskLabel: m.taskLabel,
        state: m.state,
        orderKind: m.order.kind,
        isHero: m.instanceId === this.colony.heroInstanceId,
        secretUnlocked: m.secretUnlocked,
        abilityCd: m.abilityCd,
        abilityMaxCd: d.abilityCooldown,
        abilityName: d.ability.name,
        abilityActive: m.abilityActiveTimer > 0,
      };
    });

    this.onHudUpdate({
      mode: this.mode,
      heroName: heroDef.name,
      heroDefId: heroDef.id,
      heroAbilityName: heroDef.ability.name,
      heroAbilityDesc: heroDef.ability.desc,
      heroAbilityCd: hero.abilityCd,
      heroAbilityMaxCd: heroDef.abilityCooldown,
      heroAbilityActive: hero.abilityActiveTimer > 0,
      health: Math.ceil(hero.hp),
      maxHealth: hero.maxHp,
      day: this.day,
      clock: formatClock(this.time),
      isNight: isNightAt(this.time),
      biome,
      biomeName: this.worldGen.displayName(biome),
      waveActive: this.waveActive,
      waveNumber: this.waveNumber,
      enemiesAlive: this.enemies.length,
      score: this.score,
      inventory: { ...this.inventory },
      hotbar: getHotbarItems(this.inventory),
      selectedItem: this.selectedItem,
      selectedTarget: this.colony.selectedTarget,
      pendingOrder: this.pendingOrder,
      buildMode: this.buildMode,
      buildKind: this.buildKind,
      michis: michisSummary,
      unlockedIds: [...this.colony.unlockedIds],
      totalMichis: MICHIS_LIST.length,
      colonyCapacity: getColonyCapacity(this.structures),
      buffs,
      contextHint: this.getContextHint(),
      toast: this.toastText,
      muted: this.sound.muted,
      hasSave: this.hasSavedGame(),
      structuresBuilt: this.structures.filter((s) => s.built).length,
      blueprintsPending: this.structures.filter((s) => !s.built).length,
      heroX: hero.x,
      heroY: hero.y,
      heroFacingX: hero.facingX,
      heroFacingY: hero.facingY,
      michiPositions: this.colony.michis.map((m) => ({
        x: m.x,
        y: m.y,
        isHero: m.instanceId === this.colony.heroInstanceId,
      })),
      structurePositions: this.structures.map((s) => ({ x: s.x, y: s.y, kind: s.kind })),
      exploredKeys: Array.from(this.exploredRegions),
    });
  }

  private render(): void {
    const hero = getHeroMichi(this.colony);
    const gx = Math.floor(hero.x / TILE_SIZE);
    const gy = Math.floor(hero.y / TILE_SIZE);
    const biome = this.worldGen.biomeAt(gx, gy);
    const shakeX = (Math.random() - 0.5) * 10 * this.shakeTrauma * this.shakeTrauma;
    const shakeY = (Math.random() - 0.5) * 10 * this.shakeTrauma * this.shakeTrauma;

    this.renderer.render({
      worldGen: this.worldGen,
      cameraX: this.cameraX + shakeX,
      cameraY: this.cameraY + shakeY,
      elapsed: this.elapsed,
      time: this.time,
      nightDarkness: getNightDarkness(this.time),
      weather: this.worldGen.weatherForBiome(biome, isNightAt(this.time)),
      chunks: this.chunks,
      structures: this.structures,
      chests: this.chests,
      colony: this.colony,
      enemies: this.enemies,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      abilityRings: this.abilityRings,
      rainbowTrail: this.rainbowTrail,
      heroAttackSwing: this.heroAttackSwing,
      buildMode: this.buildMode,
      buildKind: this.buildKind,
      pointerWorldX: this.pointerWorldX,
      pointerWorldY: this.pointerWorldY,
      pendingOrder: this.pendingOrder,
    });
  }

  private startLoop(): void {
    const tick = (ts: number) => {
      if (this.destroyed) return;
      const frameStart = performance.now();
      const rawDt = this.lastTs ? (ts - this.lastTs) / 1000 : 0.016;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.update(dt);
      if (!this.modalOpen) {
        this.render();
      }

      const frameMs = performance.now() - frameStart;
      // Pause canvas loop cadence gently while modal overlay is open, or when CPU rasterizer lags
      if (this.modalOpen) {
        this.timeoutId = window.setTimeout(() => {
          this.rafId = window.requestAnimationFrame(tick);
        }, 180);
      } else if (frameMs > 6 || rawDt > 0.026) {
        const yieldMs = Math.min(95, Math.max(36, Math.round(frameMs * 1.45)));
        this.timeoutId = window.setTimeout(() => {
          this.rafId = window.requestAnimationFrame(tick);
        }, yieldMs);
      } else {
        this.rafId = window.requestAnimationFrame(tick);
      }
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const zoom = this.renderer.zoom;
    return {
      x: this.cameraX + (sx - rect.width * 0.5) / zoom,
      y: this.cameraY + (sy - rect.height * 0.5) / zoom,
    };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (this.mode !== 'playing') return;

    if (e.code === 'Escape') {
      if (this.buildMode || this.pendingOrder) {
        this.buildMode = false;
        this.pendingOrder = null;
        this.emitHud();
      } else if (this.modalOpen) {
        this.onOpenModal(null);
      } else {
        this.setMode('paused');
        this.onOpenModal('pause');
      }
      return;
    }

    if (this.modalOpen) return;

    this.keys.add(e.code);

    if (e.code === 'KeyQ' || e.code === 'Space') {
      e.preventDefault();
      this.triggerHeroAbility();
    } else if (e.code === 'KeyE') {
      e.preventDefault();
      this.triggerContextInteract();
    } else if (e.code === 'Digit1') {
      this.triggerOrderShortcut('gather');
    } else if (e.code === 'Digit2') {
      this.triggerOrderShortcut('build');
    } else if (e.code === 'Digit3') {
      this.triggerOrderShortcut('defend');
    } else if (e.code === 'Digit4') {
      this.triggerOrderShortcut('follow');
    } else if (e.code === 'Digit0') {
      this.triggerOrderShortcut('auto');
    } else if (e.code === 'Tab') {
      e.preventDefault();
      this.cycleCommandScope();
    } else if (e.code === 'KeyM') {
      this.onOpenModal('sanctuary');
    } else if (e.code === 'KeyN') {
      this.onOpenModal('map');
    } else if (e.code === 'KeyB') {
      this.onOpenModal('build');
    } else if (e.code === 'KeyC' || e.code === 'KeyI') {
      this.onOpenModal('craft');
    } else if (e.code === 'KeyP') {
      this.setMode('paused');
      this.onOpenModal('pause');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.pointerWorldX = w.x;
    this.pointerWorldY = w.y;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'playing' || this.modalOpen) return;
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.pointerWorldX = w.x;
    this.pointerWorldY = w.y;

    // Right click: instant contextual command for selected Michi/Squad
    if (e.button === 2) {
      const bp = this.structures.find((s) => !s.built && Math.hypot(s.x - w.x, s.y - w.y) < 34);
      if (bp) {
        issueColonyCommand(this.colony, 'build', bp.x, bp.y, bp.id);
        this.sound.play('command');
        this.showToast('¡Michis enviados a construir!');
        this.emitHud();
        return;
      }
      const res = this.getNearbyResources(w.x, w.y).find((r) => Math.hypot(r.x - w.x, r.y - w.y) < 28);
      if (res) {
        issueColonyCommand(this.colony, 'gather', res.x, res.y, res.id);
        this.sound.play('command');
        this.showToast('¡Michis enviados a recolectar ahí!');
        this.emitHud();
        return;
      }
      issueColonyCommand(this.colony, 'defend', w.x, w.y);
      this.sound.play('command');
      this.showToast('¡Punto de guardia / ataque marcado!');
      this.emitHud();
      return;
    }

    if (e.button !== 0) return;

    if (this.buildMode) {
      this.placeBlueprintAt(w.x, w.y);
      return;
    }

    if (this.pendingOrder) {
      const kind = this.pendingOrder;
      this.pendingOrder = null;
      const count = issueColonyCommand(this.colony, kind, w.x, w.y);
      this.sound.play('command');
      this.showToast(
        count > 0
          ? `¡Punto marcado para ${count} michi${count > 1 ? 's' : ''}!`
          : 'No hay michis seleccionados.'
      );
      this.emitHud();
      return;
    }

    // Clicking on the Runic Sanctuary opens the 16-Michi modal
    const sanc = this.getSanctuaryPos();
    if (Math.hypot(w.x - sanc.x, w.y - sanc.y) < 32) {
      this.sound.play('command');
      this.onOpenModal('sanctuary');
      return;
    }

    // Clicking on a colony Michi selects that specific Michi for targeted commands!
    const hero = getHeroMichi(this.colony);
    const clickedMichi = this.colony.michis.find(
      (m) => m.instanceId !== hero.instanceId && Math.hypot(m.x - w.x, m.y - w.y) < 20
    );
    if (clickedMichi) {
      this.colony.selectedTarget = { scope: 'single', instanceId: clickedMichi.instanceId };
      const def = getMichiDef(clickedMichi.defId);
      this.sound.play('command');
      this.showToast(
        `Seleccionado: ${def?.name ?? clickedMichi.nickname} ("${clickedMichi.nickname}"). Usa 1-4 o clic derecho.`
      );
      this.emitHud();
      return;
    }

    // Otherwise hero attacks / chops toward cursor
    this.performHeroAttack(w.x, w.y);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleBlur = (): void => {
    this.keys.clear();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.mode !== 'playing' || this.modalOpen) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    this.renderer.zoom = Math.max(1.05, Math.min(2.25, this.renderer.zoom * factor));
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) window.clearTimeout(this.timeoutId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('wheel', this.handleWheel);
  }
}
