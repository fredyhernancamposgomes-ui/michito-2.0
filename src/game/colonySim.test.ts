import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeKingdomBuffs,
  createStarterColony,
  getColonyCapacity,
  getHeroMichi,
  issueColonyCommand,
  petMichi,
  setHeroMichi,
  stepColonyAI,
  summonMichiAtSanctuary,
  triggerMichiAbility,
} from './colonySim';
import { KingdomStructureInstance, MICHIS_LIST } from './michiData';

test('Catalog loads all 16 meme michis from data/michis.json', () => {
  assert.equal(MICHIS_LIST.length, 16);
  const ids = new Set(MICHIS_LIST.map((m) => m.id));
  for (const required of ['refunfunio', 'panadero', 'pusheencito', 'giro', 'floppa', 'bingus', 'nyam']) {
    assert.ok(ids.has(required), `Missing michi ${required}`);
  }
});

test('Hybrid command system targets single michi, squad, or entire colony accurately', () => {
  const colony = createStarterColony(0, 0);
  assert.equal(colony.michis.length, 6);
  const tank = colony.michis.find((m) => m.defId === 'refunfunio')!;
  const baker = colony.michis.find((m) => m.defId === 'panadero')!;
  const office = colony.michis.find((m) => m.defId === 'licenciado_miau')!;
  const nerd = colony.michis.find((m) => m.defId === 'eh')!;

  // Single target order
  const singleCount = issueColonyCommand(colony, 'defend', 100, 50, undefined, {
    scope: 'single',
    instanceId: tank.instanceId,
  });
  assert.equal(singleCount, 1);
  assert.equal(tank.order.kind, 'defend');
  assert.equal(baker.order.kind, 'auto');

  // Squad target order (panadero + licenciado_miau are recolectores)
  const squadCount = issueColonyCommand(colony, 'gather', 40, 20, undefined, {
    scope: 'squad',
    squad: 'recolectores',
  });
  assert.equal(squadCount, 2);
  assert.equal(baker.order.kind, 'gather');
  assert.equal(office.order.kind, 'gather');
  assert.equal(nerd.order.kind, 'auto');

  // Global order affects all 5 non-hero starter michis
  const allCount = issueColonyCommand(colony, 'follow', 0, 0, undefined, { scope: 'all' });
  assert.equal(allCount, 5);
  assert.equal(nerd.order.kind, 'follow');
  assert.equal(getHeroMichi(colony).order.kind, 'auto');
});

test('Runic Sanctuary summoning deducts supplies, respects capacity, and enables hero switching', () => {
  const colony = createStarterColony(0, 0);
  const inv = { madera: 20, piedra: 20, fibra: 10, mineral: 10, gel: 5 };
  const cap = getColonyCapacity([
    {
      id: 'c1',
      kind: 'cabana',
      x: 50,
      y: 0,
      hp: 160,
      maxHp: 160,
      built: true,
      buildProgress: 4.5,
      buildWork: 4.5,
      fireCooldown: 0,
      hitFlash: 0,
    },
  ]);
  assert.equal(cap, 9);

  const res = summonMichiAtSanctuary(colony, inv, 90, 30, 'teclitas', cap);
  assert.equal(res.ok, true);
  assert.ok(res.michi);
  assert.equal(res.michi?.defId, 'teclitas');
  assert.ok(colony.unlockedIds.includes('teclitas'));
  assert.equal(res.inventory.madera, 14);

  // Switch playable Hero to newly summoned Teclitas
  const switched = setHeroMichi(colony, res.michi!.instanceId);
  assert.equal(switched, true);
  assert.equal(getHeroMichi(colony).defId, 'teclitas');
});

test('Autonomous michis construct placed blueprints to completion', () => {
  const colony = createStarterColony(0, 0);
  const blueprint: KingdomStructureInstance = {
    id: 'bp_1',
    kind: 'torre',
    x: 22,
    y: 12,
    hp: 60,
    maxHp: 180,
    built: false,
    buildProgress: 0,
    buildWork: 2.0,
    fireCooldown: 0,
    hitFlash: 0,
  };

  issueColonyCommand(colony, 'build', blueprint.x, blueprint.y, blueprint.id, { scope: 'all' });

  let builtEventSeen = false;
  for (let i = 0; i < 40; i++) {
    const events = stepColonyAI(
      colony,
      {
        heroX: 0,
        heroY: 0,
        campfireX: 0,
        campfireY: 0,
        resources: [],
        structures: [blueprint],
        enemies: [],
        getResourceLoot: () => ({ item: 'madera', amount: 2 }),
        isWalkable: () => true,
      },
      0.1
    );
    if (events.some((e) => e.type === 'structure_built')) {
      builtEventSeen = true;
      break;
    }
  }

  assert.equal(blueprint.built, true);
  assert.equal(builtEventSeen, true);
});

test('Meme secrets and abilities work: Don Refunfuño 3 pets, Giró AoE, Licenciado Miau buffs', () => {
  const colony = createStarterColony(0, 0);
  const tank = colony.michis.find((m) => m.defId === 'refunfunio')!;
  const hero = getHeroMichi(colony);

  // Pet 3 times unlocks Don Refunfuño secret
  petMichi(tank);
  petMichi(tank);
  assert.equal(tank.secretUnlocked, false);
  const thirdEvents = petMichi(tank);
  assert.equal(tank.secretUnlocked, true);
  assert.equal(tank.defenseBonus, 6);
  assert.ok(thirdEvents.some((e) => e.type === 'secret_unlocked'));

  // Giró active ability damages nearby enemies
  hero.abilityCd = 0;
  const enemies = [
    {
      id: 1,
      x: hero.x + 20,
      y: hero.y,
      hp: 30,
      maxHp: 30,
      damage: 5,
      stunTimer: 0,
      confusedTimer: 0,
      terrifiedTimer: 0,
      hesitateTimer: 0,
      vx: 0,
      vy: 0,
    },
  ];
  const abEvents = triggerMichiAbility(hero, colony, enemies);
  assert.ok(abEvents.some((e) => e.type === 'enemy_hit' && e.enemyId === 1));
  assert.ok(hero.abilityActiveTimer > 0);

  // Buffs include Panadero +25% furnace
  const buffs = computeKingdomBuffs(colony);
  assert.equal(buffs.furnaceMultiplier, 1.25);
});
