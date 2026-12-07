import test from 'node:test';
import assert from 'node:assert/strict';
import { WorldGen } from './worldGen';
import { getResourceDef } from './gameData';

test('WorldGen is deterministic for the same seed', () => {
  const a = new WorldGen(12345);
  const b = new WorldGen(12345);
  for (let x = -25; x <= 25; x += 5) {
    for (let y = -25; y <= 25; y += 5) {
      assert.deepEqual(a.sample(x, y), b.sample(x, y));
    }
  }
});

test('Spawn clearing around origin and mine entrance are always walkable meadow', () => {
  const gen = new WorldGen(99999);
  for (let x = -5; x <= 5; x++) {
    for (let y = -5; y <= 5; y++) {
      if (Math.hypot(x, y) < 7) {
        const tile = gen.sample(x, y);
        assert.equal(tile.biome, 'meadow');
        assert.equal(tile.water, false);
        assert.equal(tile.height, 0);
      }
    }
  }
  const mineTile = gen.sample(9.5, -5.5);
  assert.equal(mineTile.biome, 'meadow');
  assert.equal(mineTile.water, false);
});

test('World generates diverse biomes across a wide exploration area', () => {
  const gen = new WorldGen(12345);
  const seen = new Set<string>();
  for (let x = -120; x <= 120; x += 6) {
    for (let y = -120; y <= 120; y += 6) {
      seen.add(gen.biomeAt(x, y));
    }
  }
  assert.ok(seen.size >= 5, `Expected at least 5 distinct biomes, got ${seen.size}`);
});

test('Starter chunk generates accessible oak, rock, and bush resources', () => {
  const gen = new WorldGen(12345);
  const res = gen.generateChunkResources(0, 0, {}, () => 6);
  const kinds = new Set(res.map((r) => r.kind));
  assert.ok(kinds.has('oak'));
  assert.ok(kinds.has('rock'));
  assert.ok(kinds.has('bush'));
});

test('Open world provides unobstructed cardinal roads and 5 dry discoverable mines', () => {
  const gen = new WorldGen(12345);
  assert.ok(gen.mines.length >= 5, `Expected at least 5 mines, got ${gen.mines.length}`);
  for (const mine of gen.mines) {
    const sample = gen.sample(Math.floor(mine.x / 24), Math.floor(mine.y / 24));
    assert.equal(sample.water, false, `Mine ${mine.id} must be on dry land`);
  }
  // Cardinal roads extending N, S, E, W must stay dry & open for free exploration
  for (let d = 10; d <= 45; d += 5) {
    assert.equal(gen.isDeepWaterAt(0, -d), false, `North exploration corridor blocked at y=${-d}`);
    assert.equal(gen.isDeepWaterAt(0, d), false, `South exploration corridor blocked at y=${d}`);
    assert.equal(gen.isDeepWaterAt(d, 0), false, `East exploration corridor blocked at x=${d}`);
    assert.equal(gen.isDeepWaterAt(-d, 0), false, `West exploration corridor blocked at x=${-d}`);
  }
});

test('Expanded woods, flora, and ore veins resolve cleanly via getResourceDef', () => {
  const expected = [
    'oak',
    'pine',
    'birch',
    'cherry_tree',
    'autumn_tree',
    'willow',
    'bamboo',
    'palm',
    'berry_bush',
    'fern',
    'wildflower',
    'veta_cobre',
    'veta_hierro',
    'veta_oro',
    'veta_cristal',
    'obsidiana',
  ];
  for (const kind of expected) {
    const def = getResourceDef(kind);
    assert.ok(def, `Missing resource definition for ${kind}`);
    assert.ok(def.hp > 0);
  }
});
