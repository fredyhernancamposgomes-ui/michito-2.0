import {
  getMichiDef,
  KingdomStructureInstance,
  MICHIS_LIST,
  MichiInstance,
  MichiOrderKind,
  MichiSquad,
  PERSONAL_NICKNAMES,
} from './michiData';
import { hasItems, spendItemsFromInventory } from './gameRules';
import { ResourceInstance } from './worldGen';

export type CommandTarget =
  | { scope: 'all' }
  | { scope: 'squad'; squad: MichiSquad }
  | { scope: 'single'; instanceId: string };

export interface ColonyEnemyRef {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  stunTimer: number;
  confusedTimer: number;
  terrifiedTimer: number;
  hesitateTimer: number;
  vx: number;
  vy: number;
}

export interface ColonyState {
  michis: MichiInstance[];
  unlockedIds: string[];
  heroInstanceId: string;
  selectedTarget: CommandTarget;
  nextInstanceNum: number;
  globalOrderMarker: { kind: MichiOrderKind; x: number; y: number; timer: number } | null;
}

export interface KingdomBuffs {
  gatherMultiplier: number;
  furnaceMultiplier: number;
  machineSpeedMultiplier: number;
  visionBonus: number;
  enemyAccuracyPenalty: number;
  musicianComboActive: boolean;
}

export interface ColonyEvent {
  type:
    | 'gather_loot'
    | 'structure_built'
    | 'enemy_hit'
    | 'heal_ally'
    | 'ability_fx'
    | 'secret_unlocked'
    | 'quarterly_bonus'
    | 'pet_heart';
  x: number;
  y: number;
  michiId: string;
  item?: string;
  amount?: number;
  text?: string;
  color?: string;
  radius?: number;
  enemyId?: number;
  damage?: number;
}

export interface ColonyWorldContext {
  heroX: number;
  heroY: number;
  campfireX: number;
  campfireY: number;
  resources: ResourceInstance[];
  structures: KingdomStructureInstance[];
  enemies: ColonyEnemyRef[];
  getResourceLoot: (kind: string) => { item: string; amount: number } | undefined;
  isWalkable: (x: number, y: number, allowWaterBridge?: boolean) => boolean;
}

export function createMichiInstance(
  defId: string,
  instanceNum: number,
  x: number,
  y: number
): MichiInstance {
  const def = getMichiDef(defId) ?? MICHIS_LIST[0];
  const nickname = PERSONAL_NICKNAMES[(instanceNum - 1) % PERSONAL_NICKNAMES.length];
  return {
    instanceId: `michi_${instanceNum}`,
    defId: def.id,
    nickname,
    squad: def.defaultSquad,
    x,
    y,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    hp: def.hp,
    maxHp: def.hp,
    defenseBonus: 0,
    order: { kind: 'auto' },
    taskLabel: 'Autónomo',
    state: 'idle',
    abilityCd: 1.5,
    abilityActiveTimer: 0,
    attackCd: 0,
    quirkTimer: 7 + ((instanceNum * 3.7) % 8),
    quirkDuration: 0,
    bubbleText: '',
    bubbleTimer: 0,
    petCount: 0,
    snacksGiven: 0,
    tasksCompleted: 0,
    flyStraightTimer: 0,
    giantTimer: 0,
    floppaModeTimer: 0,
    breadLostTimer: 0,
    secretUnlocked: false,
    hitFlash: 0,
    animPhase: instanceNum * 1.1,
  };
}

export function createStarterColony(campfireX = 0, campfireY = -28): ColonyState {
  // 6 photorealistic 2D cutout meme starters framed cleanly around the kingdom clearing!
  const hero = createMichiInstance('giro', 1, campfireX, campfireY + 46);
  const tank = createMichiInstance('refunfunio', 2, campfireX - 78, campfireY + 12);
  const office = createMichiInstance('licenciado_miau', 3, campfireX - 42, campfireY + 56);
  const baker = createMichiInstance('panadero', 4, campfireX + 74, campfireY - 12);
  const nerd = createMichiInstance('eh', 5, campfireX + 46, campfireY + 50);
  const screamer = createMichiInstance('chillido', 6, campfireX + 18, campfireY - 26);

  // Hero starts with Oiiaiooo ability ready immediately!
  hero.abilityCd = 0;

  // Balanced squads across the 6 starters (2 recolectores, 2 constructores, 1 guardia + hero)
  office.squad = 'recolectores';
  baker.squad = 'recolectores';
  nerd.squad = 'constructores';
  screamer.squad = 'constructores';
  tank.squad = 'guardia';

  // Staggered opening meme lines so bubbles never pile up on top of each other
  office.bubbleText = '☕ reunión a las 5';
  office.bubbleTimer = 3.8;
  screamer.bubbleText = '¡MIAAAAUUU!!';
  screamer.bubbleTimer = 3.2;

  tank.quirkTimer = 3.5;
  nerd.quirkTimer = 6.2;
  baker.quirkTimer = 9.0;
  office.quirkTimer = 11.5;
  screamer.quirkTimer = 14.0;

  return {
    michis: [hero, tank, baker, office, nerd, screamer],
    unlockedIds: ['giro', 'refunfunio', 'panadero', 'licenciado_miau', 'eh', 'chillido'],
    heroInstanceId: hero.instanceId,
    selectedTarget: { scope: 'all' },
    nextInstanceNum: 7,
    globalOrderMarker: null,
  };
}

export function getHeroMichi(colony: ColonyState): MichiInstance {
  return (
    colony.michis.find((m) => m.instanceId === colony.heroInstanceId) ?? colony.michis[0]
  );
}

export function setHeroMichi(colony: ColonyState, instanceId: string): boolean {
  const found = colony.michis.find((m) => m.instanceId === instanceId);
  if (!found) return false;
  colony.heroInstanceId = found.instanceId;
  found.order = { kind: 'auto' };
  found.taskLabel = 'Héroe';
  found.state = 'idle';
  return true;
}

export function getColonyCapacity(structures: KingdomStructureInstance[]): number {
  let cap = 6; // Base kingdom capacity
  for (const s of structures) {
    if (!s.built) continue;
    if (s.kind === 'cabana') cap += 3;
    if (s.kind === 'santuario') cap += 2;
  }
  return Math.min(16, cap);
}

export function summonMichiAtSanctuary(
  colony: ColonyState,
  inventory: Record<string, number>,
  sanctuaryX: number,
  sanctuaryY: number,
  specificDefId?: string,
  maxCapacity = 16
): {
  ok: boolean;
  reason?: string;
  inventory: Record<string, number>;
  michi?: MichiInstance;
} {
  if (colony.michis.length >= maxCapacity) {
    return {
      ok: false,
      reason: 'Construye otra Cabaña Michi para ampliar la colonia.',
      inventory,
    };
  }

  let def = specificDefId ? getMichiDef(specificDefId) : undefined;
  if (def && colony.unlockedIds.includes(def.id)) {
    return { ok: false, reason: `${def.name} ya forma parte del reino.`, inventory };
  }
  if (!def) {
    const locked = MICHIS_LIST.filter((m) => !colony.unlockedIds.includes(m.id));
    if (locked.length === 0) {
      return { ok: false, reason: '¡Ya invocaste a los 16 michis del reino!', inventory };
    }
    def = locked[0];
  }

  if (!hasItems(inventory, def.summonCost)) {
    return { ok: false, reason: 'Faltan suministros para invocar este michi.', inventory };
  }

  const nextInv = spendItemsFromInventory(inventory, def.summonCost);
  if (!nextInv) {
    return { ok: false, reason: 'Faltan suministros.', inventory };
  }

  const angle = (colony.nextInstanceNum * 2.1) % (Math.PI * 2);
  const spawnX = sanctuaryX + Math.cos(angle) * 34;
  const spawnY = sanctuaryY + Math.sin(angle) * 28 + 18;
  const inst = createMichiInstance(def.id, colony.nextInstanceNum++, spawnX, spawnY);
  inst.bubbleText = def.quirkLines[0] ?? '¡Miau!';
  inst.bubbleTimer = 3.5;

  colony.michis.push(inst);
  if (!colony.unlockedIds.includes(def.id)) {
    colony.unlockedIds.push(def.id);
  }

  return { ok: true, inventory: nextInv, michi: inst };
}

export function matchesCommandTarget(
  michi: MichiInstance,
  target: CommandTarget,
  heroInstanceId: string
): boolean {
  if (michi.instanceId === heroInstanceId) return false;
  if (target.scope === 'all') return true;
  if (target.scope === 'squad') return michi.squad === target.squad;
  return michi.instanceId === target.instanceId;
}

export function issueColonyCommand(
  colony: ColonyState,
  orderKind: MichiOrderKind,
  worldX?: number,
  worldY?: number,
  targetId?: string,
  overrideTarget?: CommandTarget
): number {
  const target = overrideTarget ?? colony.selectedTarget;
  let affected = 0;

  const labels: Record<MichiOrderKind, string> = {
    auto: 'Autónomo',
    gather: 'Recolectar',
    build: 'Construir',
    defend: 'Defender',
    follow: '¡Conmigo!',
  };

  for (const m of colony.michis) {
    if (!matchesCommandTarget(m, target, colony.heroInstanceId)) continue;
    m.order = { kind: orderKind, x: worldX, y: worldY, targetId };
    m.taskLabel = labels[orderKind];
    m.quirkDuration = 0;
    if (m.state === 'sleep') m.state = 'idle';
    m.bubbleText =
      orderKind === 'gather'
        ? '¡A recolectar!'
        : orderKind === 'build'
          ? '¡Obra michi!'
          : orderKind === 'defend'
            ? '¡A defender!'
            : orderKind === 'follow'
              ? '¡Te sigo!'
              : 'Modo libre';
    m.bubbleTimer = 2.0;
    affected++;
  }

  if (affected > 0 && worldX !== undefined && worldY !== undefined && orderKind !== 'auto') {
    colony.globalOrderMarker = { kind: orderKind, x: worldX, y: worldY, timer: 4.5 };
  }

  return affected;
}

export function petMichi(michi: MichiInstance): ColonyEvent[] {
  const events: ColonyEvent[] = [];
  michi.petCount += 1;
  michi.state = michi.state === 'sleep' ? 'idle' : michi.state;
  michi.bubbleText = michi.defId === 'refunfunio' ? 'mrrp... bueno, un poco' : '♥ purrrr~ ♥';
  michi.bubbleTimer = 2.2;

  events.push({
    type: 'pet_heart',
    x: michi.x,
    y: michi.y - 16,
    michiId: michi.instanceId,
    text: '♥',
    color: '#ff8fb8',
  });

  // Don Refunfuño secret: pet 3 times -> permanent defense boost!
  if (michi.defId === 'refunfunio' && michi.petCount >= 3 && !michi.secretUnlocked) {
    michi.secretUnlocked = true;
    michi.defenseBonus += 6;
    michi.bubbleText = '¡Secreto! Defensa +6 😾';
    michi.bubbleTimer = 3.5;
    events.push({
      type: 'secret_unlocked',
      x: michi.x,
      y: michi.y - 24,
      michiId: michi.instanceId,
      text: 'Secreto de Don Refunfuño: ¡Defensa permanente!',
      color: '#ffd166',
    });
  }

  return events;
}

export function computeKingdomBuffs(colony: ColonyState): KingdomBuffs {
  let gatherMultiplier = 1;
  let furnaceMultiplier = 1;
  let machineSpeedMultiplier = 1;
  let visionBonus = 0;
  let enemyAccuracyPenalty = 0;
  let musicians = 0;

  for (const m of colony.michis) {
    if (m.hp <= 0) continue;
    if (m.defId === 'licenciado_miau') gatherMultiplier += 0.15;
    if (m.defId === 'panadero') furnaceMultiplier += 0.25;
    if (m.defId === 'bongo') {
      machineSpeedMultiplier += 0.1;
      musicians += 1;
    }
    if (m.defId === 'teclitas') musicians += 1;
    if (m.defId === 'chillido') musicians += 1;
    if (m.defId === 'del_techo') visionBonus += 120;
    if (m.defId === 'bingus') enemyAccuracyPenalty = Math.max(enemyAccuracyPenalty, 0.15);
  }

  // Bongó secret: 3 musical michis together boost the whole kingdom!
  const musicianComboActive = musicians >= 3;
  if (musicianComboActive) {
    machineSpeedMultiplier += 0.25;
    gatherMultiplier += 0.15;
  }

  return {
    gatherMultiplier,
    furnaceMultiplier,
    machineSpeedMultiplier,
    visionBonus,
    enemyAccuracyPenalty,
    musicianComboActive,
  };
}

export function triggerMichiAbility(
  michi: MichiInstance,
  colony: ColonyState,
  enemies: ColonyEnemyRef[]
): ColonyEvent[] {
  const def = getMichiDef(michi.defId);
  if (!def || michi.abilityCd > 0) return [];

  const events: ColonyEvent[] = [];
  michi.abilityCd = def.abilityCooldown;
  const powerScale = michi.floppaModeTimer > 0 ? 2 : michi.breadLostTimer > 0 ? 2 : 1;

  switch (def.id) {
    case 'giro': {
      // Giro infinito: 3s AoE tornado
      michi.abilityActiveTimer = 3.0;
      michi.bubbleText = '¡OIIAIOOO! 🌀';
      michi.bubbleTimer = 2.4;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: 'Giro infinito',
        color: '#ffe082',
        radius: 68,
      });
      for (const e of enemies) {
        if (Math.hypot(e.x - michi.x, e.y - michi.y) <= 72) {
          events.push({
            type: 'enemy_hit',
            x: e.x,
            y: e.y,
            michiId: michi.instanceId,
            enemyId: e.id,
            damage: Math.round(def.damage * 1.4 * powerScale),
          });
        }
      }
      break;
    }
    case 'floppa': {
      // Floppa slam: heavy AoE crush
      michi.abilityActiveTimer = 0.8;
      michi.bubbleText = '¡FLOPPA SLAM!';
      michi.bubbleTimer = 2.2;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: 'Floppa Slam',
        color: '#ff9e44',
        radius: 86,
      });
      for (const e of enemies) {
        if (Math.hypot(e.x - michi.x, e.y - michi.y) <= 88) {
          e.stunTimer = Math.max(e.stunTimer, 1.2);
          events.push({
            type: 'enemy_hit',
            x: e.x,
            y: e.y,
            michiId: michi.instanceId,
            enemyId: e.id,
            damage: Math.round(def.damage * 1.8 * powerScale),
          });
        }
      }
      break;
    }
    case 'pusheencito': {
      // Snack: heal 25% to most injured ally + giant Pusheen after 5 snacks
      let target = michi;
      let lowestRatio = michi.hp / michi.maxHp;
      for (const ally of colony.michis) {
        if (ally.hp <= 0) continue;
        const ratio = ally.hp / ally.maxHp;
        if (Math.hypot(ally.x - michi.x, ally.y - michi.y) <= 140 && ratio < lowestRatio) {
          lowestRatio = ratio;
          target = ally;
        }
      }
      const healAmt = Math.max(12, Math.round(target.maxHp * 0.25));
      target.hp = Math.min(target.maxHp, target.hp + healAmt);
      michi.snacksGiven += 1;
      michi.bubbleText = '¡Snack curativo! 🍪';
      michi.bubbleTimer = 2.0;
      events.push({
        type: 'heal_ally',
        x: target.x,
        y: target.y - 12,
        michiId: michi.instanceId,
        amount: healAmt,
        text: `+${healAmt} HP`,
        color: '#7ee787',
      });
      if (michi.snacksGiven >= 5) {
        michi.snacksGiven = 0;
        michi.giantTimer = 10.0;
        if (!michi.secretUnlocked) {
          michi.secretUnlocked = true;
          events.push({
            type: 'secret_unlocked',
            x: michi.x,
            y: michi.y - 22,
            michiId: michi.instanceId,
            text: '¡Secreto: Pusheen Gigante!',
            color: '#ffd166',
          });
        }
      }
      break;
    }
    case 'teclitas': {
      // Solo de teclado: +20% attack speed 4s & wakes sleeping michis
      michi.abilityActiveTimer = 4.0;
      michi.bubbleText = '♪ Solo de teclado ♪';
      michi.bubbleTimer = 2.4;
      for (const ally of colony.michis) {
        if (ally.state === 'sleep') {
          ally.state = 'idle';
          ally.bubbleText = '¡Despierto!';
          ally.bubbleTimer = 1.6;
          if (!michi.secretUnlocked) {
            michi.secretUnlocked = true;
            events.push({
              type: 'secret_unlocked',
              x: michi.x,
              y: michi.y - 20,
              michiId: michi.instanceId,
              text: 'Secreto de Teclitas: ¡Despertó a la colonia!',
              color: '#ffd166',
            });
          }
        }
      }
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: 'Solo de Teclado',
        color: '#ffd166',
        radius: 120,
      });
      break;
    }
    case 'pop': {
      // Pop sonic wave: knockback + 1s stun
      michi.abilityActiveTimer = 0.6;
      michi.bubbleText = '¡POP! 😮';
      michi.bubbleTimer = 1.8;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: 'POP!',
        color: '#9ee7ff',
        radius: 95,
      });
      for (const e of enemies) {
        const dist = Math.hypot(e.x - michi.x, e.y - michi.y);
        if (dist <= 98) {
          e.stunTimer = Math.max(e.stunTimer, 1.1);
          const nx = (e.x - michi.x) / Math.max(1, dist);
          const ny = (e.y - michi.y) / Math.max(1, dist);
          e.vx += nx * 190;
          e.vy += ny * 190;
          events.push({
            type: 'enemy_hit',
            x: e.x,
            y: e.y,
            michiId: michi.instanceId,
            enemyId: e.id,
            damage: Math.round(def.damage * 1.3),
          });
        }
      }
      break;
    }
    case 'ensaladita': {
      // Grito de mesa: confuse enemies 2.5s
      michi.abilityActiveTimer = 1.0;
      michi.bubbleText = '¡SIN ENSALADA! 😾';
      michi.bubbleTimer = 2.2;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: 'Grito de mesa',
        color: '#a3f78b',
        radius: 105,
      });
      for (const e of enemies) {
        if (Math.hypot(e.x - michi.x, e.y - michi.y) <= 108) {
          e.confusedTimer = Math.max(e.confusedTimer, 2.5);
        }
      }
      break;
    }
    case 'chillido': {
      // Grito: terrify enemies (-30% damage 3s) & wake sleeping michis
      michi.abilityActiveTimer = 1.2;
      michi.bubbleText = '¡MIAAAAUUU!!';
      michi.bubbleTimer = 2.2;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: '¡Chillido!',
        color: '#ff90b3',
        radius: 118,
      });
      for (const e of enemies) {
        if (Math.hypot(e.x - michi.x, e.y - michi.y) <= 120) {
          e.terrifiedTimer = Math.max(e.terrifiedTimer, 3.2);
        }
      }
      for (const ally of colony.michis) {
        if (ally.state === 'sleep') ally.state = 'idle';
      }
      break;
    }
    case 'estiron': {
      // Estirar: 3s long body barrier blocking & knocking enemies
      michi.abilityActiveTimer = 3.0;
      michi.bubbleText = '¡ESTIRÓÓÓN!';
      michi.bubbleTimer = 2.2;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: 'Estirar',
        color: '#f2f0e8',
        radius: 76,
      });
      for (const e of enemies) {
        const dist = Math.hypot(e.x - michi.x, e.y - michi.y);
        if (dist <= 78) {
          e.stunTimer = Math.max(e.stunTimer, 0.9);
          e.vx += ((e.x - michi.x) / Math.max(1, dist)) * 160;
          e.vy += ((e.y - michi.y) / Math.max(1, dist)) * 160;
        }
      }
      break;
    }
    default: {
      // Passive/utility michis get an active pulse boost when controlled or triggered
      michi.abilityActiveTimer = 2.5;
      michi.bubbleText = `¡${def.ability.name}!`;
      michi.bubbleTimer = 2.0;
      events.push({
        type: 'ability_fx',
        x: michi.x,
        y: michi.y,
        michiId: michi.instanceId,
        text: def.ability.name,
        color: def.color,
        radius: 75,
      });
      if (def.id === 'refunfunio') {
        for (const e of enemies) {
          if (Math.hypot(e.x - michi.x, e.y - michi.y) <= 85) {
            e.hesitateTimer = Math.max(e.hesitateTimer, 1.4);
          }
        }
      }
      break;
    }
  }

  return events;
}

function moveToward(
  m: MichiInstance,
  tx: number,
  ty: number,
  speed: number,
  dt: number,
  isWalkable: (x: number, y: number, allowWaterBridge?: boolean) => boolean
): number {
  const dx = tx - m.x;
  const dy = ty - m.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    m.vx = 0;
    m.vy = 0;
    return 0;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  m.facingX = nx;
  m.facingY = ny;
  const step = Math.min(dist, speed * dt);
  const canBridge = m.defId === 'nyam' || m.defId === 'estiron';
  const nextX = m.x + nx * step;
  const nextY = m.y + ny * step;
  if (isWalkable(nextX, m.y, canBridge)) m.x = nextX;
  if (isWalkable(m.x, nextY, canBridge)) m.y = nextY;
  m.vx = nx * speed;
  m.vy = ny * speed;
  return dist;
}

export function stepColonyAI(
  colony: ColonyState,
  ctx: ColonyWorldContext,
  dt: number
): ColonyEvent[] {
  const events: ColonyEvent[] = [];
  const buffs = computeKingdomBuffs(colony);

  if (colony.globalOrderMarker) {
    colony.globalOrderMarker.timer -= dt;
    if (colony.globalOrderMarker.timer <= 0) {
      colony.globalOrderMarker = null;
    }
  }

  // Check if Teclitas solo haste aura is active
  const teclitasAura = colony.michis.find(
    (m) => m.defId === 'teclitas' && m.abilityActiveTimer > 0 && m.hp > 0
  );

  for (const m of colony.michis) {
    const def = getMichiDef(m.defId);
    if (!def) continue;

    m.animPhase += dt * (m.state === 'move' ? 8 : 3.2);
    if (m.abilityCd > 0) m.abilityCd = Math.max(0, m.abilityCd - dt);
    if (m.abilityActiveTimer > 0) m.abilityActiveTimer = Math.max(0, m.abilityActiveTimer - dt);
    if (m.attackCd > 0) m.attackCd = Math.max(0, m.attackCd - dt);
    if (m.bubbleTimer > 0) m.bubbleTimer = Math.max(0, m.bubbleTimer - dt);
    if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
    if (m.giantTimer > 0) m.giantTimer = Math.max(0, m.giantTimer - dt);
    if (m.floppaModeTimer > 0) m.floppaModeTimer = Math.max(0, m.floppaModeTimer - dt);
    if (m.breadLostTimer > 0) m.breadLostTimer = Math.max(0, m.breadLostTimer - dt);

    // Passive Giro spin tick damage while active
    if (m.defId === 'giro' && m.abilityActiveTimer > 0 && m.attackCd <= 0) {
      m.attackCd = 0.45;
      for (const e of ctx.enemies) {
        if (Math.hypot(e.x - m.x, e.y - m.y) <= 58) {
          events.push({
            type: 'enemy_hit',
            x: e.x,
            y: e.y,
            michiId: m.instanceId,
            enemyId: e.id,
            damage: Math.round(def.damage * 0.9),
          });
        }
      }
    }

    // Floppa secret: below 40% HP activates Modo Floppa!
    if (m.defId === 'floppa' && m.hp > 0 && m.hp < m.maxHp * 0.4 && m.floppaModeTimer <= 0) {
      m.floppaModeTimer = 8.0;
      m.bubbleText = '¡MODO FLOPPA x2!';
      m.bubbleTimer = 3.0;
      if (!m.secretUnlocked) {
        m.secretUnlocked = true;
        events.push({
          type: 'secret_unlocked',
          x: m.x,
          y: m.y - 24,
          michiId: m.instanceId,
          text: '¡Secreto: Modo Floppa activado!',
          color: '#ffd166',
        });
      }
    }

    // Gentle campfire healing for all michis
    if (m.hp < m.maxHp && Math.hypot(m.x - ctx.campfireX, m.y - ctx.campfireY) < 95) {
      m.hp = Math.min(m.maxHp, m.hp + 2.5 * dt);
    }

    // Hero is directly controlled by player
    if (m.instanceId === colony.heroInstanceId) {
      m.taskLabel = 'Héroe';
      continue;
    }

    // Respawn fainted colony michis gently at campfire
    if (m.hp <= 0) {
      m.hp = Math.round(m.maxHp * 0.5);
      m.x = ctx.campfireX + (Math.random() - 0.5) * 32;
      m.y = ctx.campfireY + 28;
      m.bubbleText = 'recuperándome...';
      m.bubbleTimer = 2.5;
      continue;
    }

    // Periodic meme quirk personality moments (never blocks urgent combat)
    const nearbyEnemy = findNearestEnemy(m.x, m.y, ctx.enemies, 145);
    m.quirkTimer -= dt;
    if (m.quirkDuration > 0 && !nearbyEnemy) {
      m.quirkDuration -= dt;
      m.vx = 0;
      m.vy = 0;
      continue;
    }
    if (m.quirkTimer <= 0 && !nearbyEnemy) {
      m.quirkTimer = 11 + Math.random() * 11;
      const lines = def.quirkLines;
      m.bubbleText = lines[Math.floor(Math.random() * lines.length)] ?? 'miau!';
      m.bubbleTimer = 2.6;
      if (m.order.kind === 'auto') {
        m.quirkDuration = 1.8;
        m.state = def.id === 'estiron' ? 'sleep' : 'quirk';
        continue;
      }
    }

    const moveSpeed = def.speed * 1.35 * (m.giantTimer > 0 ? 1.15 : 1);
    const haste = teclitasAura && Math.hypot(m.x - teclitasAura.x, m.y - teclitasAura.y) < 150 ? 1.25 : 1;

    // Healer auto-ability when anyone nearby is hurt
    if (def.id === 'pusheencito' && m.abilityCd <= 0) {
      const hurtAlly = colony.michis.find(
        (a) => a.hp > 0 && a.hp < a.maxHp * 0.8 && Math.hypot(a.x - m.x, a.y - m.y) < 135
      );
      if (hurtAlly) {
        events.push(...triggerMichiAbility(m, colony, ctx.enemies));
      }
    }

    // Determine effective intent (manual order OR natural autonomous role)
    const orderKind: MichiOrderKind =
      m.order.kind !== 'auto'
        ? m.order.kind
        : def.role === 'produccion' || def.role === 'economia' || def.role === 'explorador'
          ? 'gather'
          : def.role === 'curador' || def.role === 'soporte'
            ? 'build'
            : 'defend';

    // Urgent combat response for guards or anyone attacked closely
    const threatRadius = orderKind === 'defend' || orderKind === 'follow' ? 155 : 82;
    const combatEnemy = findNearestEnemy(m.x, m.y, ctx.enemies, threatRadius);
    if (combatEnemy && orderKind !== 'build') {
      m.state = 'fight';
      m.taskLabel = 'Peleando';
      const dist = moveToward(m, combatEnemy.x, combatEnemy.y, moveSpeed * 1.1, dt, ctx.isWalkable);
      const atkRange = def.role === 'tirador' ? 92 : 30;
      if (dist <= atkRange && m.attackCd <= 0) {
        m.attackCd = Math.max(0.45, 1.05 / haste);
        const dmg = Math.round(
          def.damage *
            (m.floppaModeTimer > 0 ? 2 : 1) *
            (m.breadLostTimer > 0 ? 2 : 1) *
            (m.giantTimer > 0 ? 1.4 : 1)
        );
        events.push({
          type: 'enemy_hit',
          x: combatEnemy.x,
          y: combatEnemy.y,
          michiId: m.instanceId,
          enemyId: combatEnemy.id,
          damage: dmg,
        });
        if (m.abilityCd <= 0 && def.ability.type === 'activa') {
          events.push(...triggerMichiAbility(m, colony, ctx.enemies));
        }
      }
      continue;
    }

    // Execute primary order
    if (orderKind === 'follow') {
      m.taskLabel = 'Siguiendo';
      const angle = (parseInt(m.instanceId.split('_')[1] || '1', 10) * 1.45) % (Math.PI * 2);
      const fx = ctx.heroX + Math.cos(angle) * 42;
      const fy = ctx.heroY + Math.sin(angle) * 34;
      const dist = moveToward(m, fx, fy, moveSpeed * 1.25, dt, ctx.isWalkable);
      m.state = dist > 10 ? 'move' : 'idle';
      continue;
    }

    if (orderKind === 'build') {
      const blueprint = findNearestBlueprint(m.x, m.y, ctx.structures);
      if (blueprint) {
        m.taskLabel = 'Construyendo';
        const dist = moveToward(m, blueprint.x, blueprint.y + 12, moveSpeed, dt, ctx.isWalkable);
        if (dist <= 30) {
          m.state = 'build';
          blueprint.buildProgress += dt * 1.25 * haste;
          if (blueprint.buildProgress >= blueprint.buildWork) {
            blueprint.built = true;
            blueprint.buildProgress = blueprint.buildWork;
            blueprint.hp = blueprint.maxHp;
            m.tasksCompleted += 1;
            m.bubbleText =
              m.defId === 'licenciado_miau'
                ? '¡Aprobado por RRHH! ☕'
                : m.defId === 'eh'
                  ? 'beleza 👍 🤓'
                  : m.defId === 'chillido'
                    ? '¡OBRA TERMINADAAA!!'
                    : '¡Beleza 👍!';
            m.bubbleTimer = 2.4;
            events.push({
              type: 'structure_built',
              x: blueprint.x,
              y: blueprint.y,
              michiId: m.instanceId,
              text: '¡Construido!',
              color: '#ffe082',
            });
          }
        } else {
          m.state = 'move';
        }
        continue;
      }
      // Fallback to gather if no pending blueprints
    }

    if (orderKind === 'gather' || orderKind === 'build') {
      // Also help build any blueprint right next to kingdom if idle builder
      const anchorX = m.order.x ?? ctx.campfireX;
      const anchorY = m.order.y ?? ctx.campfireY;
      const res = findNearestResource(anchorX, anchorY, ctx.resources, 280);
      if (res) {
        m.taskLabel = 'Recolectando';
        const dist = moveToward(m, res.x, res.y, moveSpeed, dt, ctx.isWalkable);
        if (dist <= 28) {
          m.state = 'gather';
          if (m.attackCd <= 0) {
            m.attackCd = 0.85 / haste;
            res.hp -= 2;
            res.hitFlash = 0.16;
            res.shakeTimer = 0.14;
            if (res.hp <= 0) {
              const loot = ctx.getResourceLoot(res.kind);
              if (loot) {
                const yieldAmt = Math.max(
                  1,
                  Math.round(loot.amount * buffs.gatherMultiplier)
                );
                m.tasksCompleted += 1;
                events.push({
                  type: 'gather_loot',
                  x: res.x,
                  y: res.y,
                  michiId: m.instanceId,
                  item: loot.item,
                  amount: yieldAmt,
                  text: `+${yieldAmt} ${loot.item}`,
                  color: '#a3f78b',
                });
                // Licenciado Miau secret: quarterly bonus every 10 tasks!
                if (m.defId === 'licenciado_miau' && m.tasksCompleted % 10 === 0) {
                  m.secretUnlocked = true;
                  m.bubbleText = '¡Cierre trimestral! 💼';
                  m.bubbleTimer = 3.0;
                  events.push({
                    type: 'quarterly_bonus',
                    x: m.x,
                    y: m.y - 20,
                    michiId: m.instanceId,
                    item: 'mineral',
                    amount: 4,
                    text: '¡Cierre trimestral +4 mineral!',
                    color: '#ffd166',
                  });
                }
              }
            }
          }
        } else {
          m.state = 'move';
        }
        continue;
      }
    }

    // Defend / patrol around anchor or campfire
    m.taskLabel = m.order.kind === 'defend' ? 'Guardia' : 'Patrullando';
    const baseX = m.order.x ?? ctx.campfireX;
    const baseY = m.order.y ?? ctx.campfireY;
    const orbitIdx = parseInt(m.instanceId.split('_')[1] || '1', 10);
    const orbitAngle = orbitIdx * 1.7 + m.animPhase * 0.08;
    const patrolX = baseX + Math.cos(orbitAngle) * 62;
    const patrolY = baseY + Math.sin(orbitAngle) * 48;
    const dist = moveToward(m, patrolX, patrolY, moveSpeed * 0.72, dt, ctx.isWalkable);
    m.state = dist > 8 ? 'move' : 'idle';
  }

  // Soft separation so colony michis never stack on top of each other
  for (let i = 0; i < colony.michis.length; i++) {
    for (let j = i + 1; j < colony.michis.length; j++) {
      const a = colony.michis[i];
      const b = colony.michis[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < 20) {
        const push = (20 - dist) * 0.25;
        const nx = dx / dist;
        const ny = dy / dist;
        if (a.instanceId !== colony.heroInstanceId) {
          a.x -= nx * push;
          a.y -= ny * push;
        }
        if (b.instanceId !== colony.heroInstanceId) {
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  return events;
}

function findNearestEnemy(
  x: number,
  y: number,
  enemies: ColonyEnemyRef[],
  maxDist: number
): ColonyEnemyRef | null {
  let best: ColonyEnemyRef | null = null;
  let bestD = maxDist;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function findNearestBlueprint(
  x: number,
  y: number,
  structures: KingdomStructureInstance[]
): KingdomStructureInstance | null {
  let best: KingdomStructureInstance | null = null;
  let bestD = Infinity;
  for (const s of structures) {
    if (s.built) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function findNearestResource(
  x: number,
  y: number,
  resources: ResourceInstance[],
  maxDist: number
): ResourceInstance | null {
  let best: ResourceInstance | null = null;
  let bestD = maxDist;
  for (const r of resources) {
    if (r.hp <= 0) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}
