class_name StructureGen
extends RefCounted
## Elige y ubica estructuras de forma determinista por semilla.
## Las plantillas viven en data/structures.json; el mundo solo recibe el nodo.

const TILES := GameWorld.TILES
const TILE := GameWorld.TILE

var gen: WorldGen
var seed_value := 0
var configs: Array = []
var templates: Dictionary = {}
var guaranteed: Array = []
var _planned: Dictionary = {}
var _forced: Dictionary = {}

func _init(world_gen: WorldGen, world_seed: int) -> void:
	gen = world_gen
	seed_value = world_seed
	configs = GameData.structures
	templates = GameData.structure_templates
	guaranteed = GameData.structure_guaranteed
	_resolve_guaranteed()

## Devuelve {config, rows, anchor} o {} si este chunk no lleva estructura.
func plan_for_chunk(cc: Vector2i) -> Dictionary:
	var config := _config_for_chunk(cc)
	if config.is_empty():
		return {}
	var rows: Array = templates.get(String(config.get("template", "")), [])
	if rows.is_empty():
		return {}

	var fixed := _guaranteed_anchor(cc, config)
	var anchor := _find_anchor(cc, config, rows, fixed)
	if anchor.x == -999999:
		return {}
	_planned[cc] = true
	return {"config": config, "rows": rows, "anchor": anchor}

func build(plan: Dictionary) -> StructureNode:
	var node := StructureNode.new()
	node.setup(plan.get("config", {}), plan.get("rows", []))
	node.position = Vector2(plan.get("anchor", Vector2i.ZERO)) * float(TILE)
	return node

## Rectángulo en píxeles que no debe recibir recursos.
func reserved_rect(plan: Dictionary) -> Rect2:
	var rows: Array = plan.get("rows", [])
	var w := 0
	for row in rows:
		w = maxi(w, String(row).length())
	var h := rows.size()
	var origin := Vector2(plan.get("anchor", Vector2i.ZERO)) * float(TILE)
	return Rect2(origin - Vector2(14, 14), Vector2(w * TILE, h * TILE) + Vector2(28, 28))

func _config_for_chunk(cc: Vector2i) -> Dictionary:
	if _forced.has(cc):
		return _forced[cc]["config"]

	var ring := maxi(absi(cc.x), absi(cc.y))
	var center := Vector2(cc.x * TILES + TILES * 0.5, cc.y * TILES + TILES * 0.5)
	var biome := gen.biome_at(center.x, center.y)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("struct:%d:%d:%d" % [cc.x, cc.y, seed_value])
	var roll := rng.randf()

	for config in configs:
		var biomes: Array = config.get("biomes", [])
		if not biomes.has(biome):
			continue
		if ring < int(config.get("min_ring", 1)) or ring > int(config.get("max_ring", 9)):
			continue
		if roll <= float(config.get("chance", 0.0)):
			return config
	return {}

func _config_by_id(id: String) -> Dictionary:
	for config in configs:
		if String(config.get("id", "")) == id:
			return config
	return {}

## Posición mundial de la entrada de una estructura garantizada (para depurar).
func forced_entrance(id: String) -> Vector2:
	for cc in _forced:
		var info: Dictionary = _forced[cc]
		if String(info["config"].get("id", "")) != id:
			continue
		var rows: Array = templates.get(String(info["config"].get("template", "")), [])
		var anchor: Vector2i = info["anchor"]
		for y in rows.size():
			var row := String(rows[y])
			var x := row.find("E")
			if x >= 0:
				return Vector2(anchor.x + x + 0.5, anchor.y + y + 0.5) * float(TILE)
		return Vector2(anchor) * float(TILE)
	return Vector2.INF

func forced_chunks() -> Array:
	return _forced.keys()

func _guaranteed_anchor(cc: Vector2i, config: Dictionary) -> Vector2i:
	if _forced.has(cc) and String(_forced[cc]["config"].get("id", "")) == String(config.get("id", "")):
		return _forced[cc]["anchor"]
	return Vector2i(-999999, -999999)

## Busca, al iniciar la partida, el chunk de tierra más cercano para cada
## estructura garantizada. Así la primera mina aparece siempre cerca del spawn
## aunque la semilla cambie.
func _resolve_guaranteed() -> void:
	for g in guaranteed:
		var config := _config_by_id(String(g.get("id", "")))
		if config.is_empty():
			continue
		var rows: Array = templates.get(String(config.get("template", "")), [])
		if rows.is_empty():
			continue
		var found := _find_guaranteed_chunk(config, rows)
		if found.is_empty():
			continue
		_forced[found["chunk"]] = {"config": config, "anchor": found["anchor"]}

func _find_guaranteed_chunk(config: Dictionary, rows: Array) -> Dictionary:
	for ring in range(1, 4):
		for dy in range(-ring, ring + 1):
			for dx in range(-ring, ring + 1):
				if maxi(absi(dx), absi(dy)) != ring:
					continue
				var cc := Vector2i(dx, dy)
				if _forced.has(cc):
					continue
				if _too_close_to_forced(cc):
					continue
				var anchor := _find_anchor(cc, config, rows, Vector2i(-999999, -999999), true)
				if anchor.x != -999999:
					return {"chunk": cc, "anchor": anchor}
	return {}

func _too_close_to_forced(cc: Vector2i) -> bool:
	for other in _forced.keys():
		var oc: Vector2i = other
		if absi(oc.x - cc.x) <= 1 and absi(oc.y - cc.y) <= 1:
			return true
	return false

func _find_anchor(cc: Vector2i, config: Dictionary, rows: Array, fixed: Vector2i, ignore_biome_all: bool = false) -> Vector2i:
	var w := 0
	for row in rows:
		w = maxi(w, String(row).length())
	var h := rows.size()
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("anchor:%d:%d:%d" % [cc.x, cc.y, seed_value])

	for attempt in 24:
		var tx := 1
		var ty := 1
		if fixed.x != -999999 and attempt == 0:
			tx = fixed.x - cc.x * TILES
			ty = fixed.y - cc.y * TILES
		else:
			tx = rng.randi_range(1, maxi(1, TILES - w - 1))
			ty = rng.randi_range(1, maxi(1, TILES - h - 1))
		var anchor := Vector2i(cc.x * TILES + tx, cc.y * TILES + ty)
		var ignore_biome := ignore_biome_all or (fixed.x != -999999 and attempt == 0)
		if _area_valid(anchor, w, h, config, ignore_biome):
			return anchor
	return Vector2i(-999999, -999999)

func _area_valid(anchor: Vector2i, w: int, h: int, config: Dictionary, ignore_biome: bool = false) -> bool:
	var min_h := int(config.get("min_height", 0))
	var max_h := int(config.get("max_height", 3))
	var biomes: Array = config.get("biomes", [])
	for y in h:
		for x in w:
			var gx := float(anchor.x + x)
			var gy := float(anchor.y + y)
			var s := gen.sample(gx, gy)
			if bool(s.get("water", false)):
				return false
			var height := int(s.get("height", 0))
			if height < min_h or height > max_h:
				return false
			if not ignore_biome and not biomes.has(String(s.get("biome", "meadow"))):
				return false
	# Un margen de tierra alrededor evita entradas cortadas por agua.
	for x in range(-1, w + 1):
		if gen.is_water_at(float(anchor.x + x), float(anchor.y - 1)):
			return false
		if gen.is_water_at(float(anchor.x + x), float(anchor.y + h)):
			return false
	for y in range(-1, h + 1):
		if gen.is_water_at(float(anchor.x - 1), float(anchor.y + y)):
			return false
		if gen.is_water_at(float(anchor.x + w), float(anchor.y + y)):
			return false
	return true
