class_name GameWorld
extends Node2D
## Mundo por chunks con semilla. Se cargan 3x3 chunks alrededor del jugador.
## El terreno y la vegetación salen de WorldGen: misma semilla, mismo mundo.

const TILE := 16
const TILES := 16
const CHUNK_PX := TILE * TILES
const VIEW_RADIUS := 1

const MINE_ORIGIN := Vector2(0, 40000)

var player: Player
var ground: Node2D
var entity_layer: Node2D
var gen: WorldGen
var structure_gen: StructureGen

var chunks: Dictionary = {}
var chunk_resources: Dictionary = {}
var chunk_structures: Dictionary = {}
var current_chunk := Vector2i(999999, 999999)

var interior: MineInterior
var interior_mode := false
var overworld_pos := Vector2.ZERO

func _ready() -> void:
	ground = Node2D.new()
	ground.name = "Ground"
	ground.z_index = -10
	add_child(ground)

	entity_layer = Node2D.new()
	entity_layer.name = "Entities"
	entity_layer.y_sort_enabled = true
	add_child(entity_layer)

func setup(p: Player) -> void:
	player = p
	gen = WorldGen.new(GameState.seed_value)
	structure_gen = StructureGen.new(gen, GameState.seed_value)
	refresh_chunks()

func _process(_delta: float) -> void:
	if player != null and not interior_mode:
		refresh_chunks()

func refresh_chunks() -> void:
	if interior_mode:
		return
	var c := Vector2i(
		floori(player.global_position.x / float(CHUNK_PX)),
		floori(player.global_position.y / float(CHUNK_PX))
	)
	if c == current_chunk and not chunks.is_empty():
		return
	current_chunk = c

	for dy in range(-VIEW_RADIUS, VIEW_RADIUS + 1):
		for dx in range(-VIEW_RADIUS, VIEW_RADIUS + 1):
			var cc := c + Vector2i(dx, dy)
			if not chunks.has(cc):
				_load_chunk(cc)

	for cc in chunks.keys():
		if absi(cc.x - c.x) > VIEW_RADIUS + 1 or absi(cc.y - c.y) > VIEW_RADIUS + 1:
			_unload_chunk(cc)

func reset() -> void:
	_discard_interior()
	interior_mode = false
	for cc in chunks.keys():
		_unload_chunk(cc)
	chunks.clear()
	chunk_resources.clear()
	chunk_structures.clear()
	for child in ground.get_children():
		child.queue_free()
	current_chunk = Vector2i(999999, 999999)
	gen = WorldGen.new(GameState.seed_value)
	structure_gen = StructureGen.new(gen, GameState.seed_value)
	if player != null:
		refresh_chunks()

func is_interior() -> bool:
	return interior_mode

## Entra a la mina abandonada. Descarga el exterior y coloca al jugador en la sala.
func enter_mine(return_pos: Vector2) -> void:
	if interior_mode or player == null:
		return
	overworld_pos = return_pos
	interior_mode = true
	for cc in chunks.keys():
		_unload_chunk(cc)
	chunks.clear()
	chunk_resources.clear()
	chunk_structures.clear()
	current_chunk = Vector2i(999999, 999999)

	_discard_interior()
	interior = MineInterior.new()
	add_child(interior)
	interior.position = MINE_ORIGIN
	interior.setup(self, player)
	player.global_position = interior.entry_global() + Vector2(0, -14)

## Vuelve a la superficie por donde se entró.
func leave_mine() -> void:
	if not interior_mode or player == null:
		return
	interior_mode = false
	_discard_interior()
	player.global_position = overworld_pos
	current_chunk = Vector2i(999999, 999999)
	refresh_chunks()

func _discard_interior() -> void:
	if interior != null:
		interior.cleanup()
		interior = null
	for child in get_children():
		if child is MineInterior:
			child.queue_free()

func height_at_world(pos: Vector2) -> int:
	if gen == null:
		return 0
	return gen.height_at(pos.x / float(TILE), pos.y / float(TILE))

## Altura que puede pisar el jugador: el agua y las rampas no bloquean.
func is_walkable(pos: Vector2) -> bool:
	if gen == null or player == null:
		return true
	return not blocks_step(player.global_position, pos)

## ¿Hay un desnivel que bloquee el paso entre dos puntos?
func blocks_step(from: Vector2, to: Vector2) -> bool:
	if gen == null:
		return false
	var gx0 := floori(from.x / float(TILE))
	var gy0 := floori(from.y / float(TILE))
	var gx1 := floori(to.x / float(TILE))
	var gy1 := floori(to.y / float(TILE))
	if gen.is_water_at(float(gx1), float(gy1)):
		return false
	var h0 := gen.height_at(float(gx0), float(gy0))
	var h1 := gen.height_at(float(gx1), float(gy1))
	if h1 > h0 and not gen.is_ramp_at(float(gx1), float(gy1)):
		return true
	return false

func structure_at(pos: Vector2) -> StructureNode:
	for cc in chunk_structures:
		for node in chunk_structures[cc]:
			if not is_instance_valid(node):
				continue
			if node.global_position.distance_to(pos) < 120.0:
				return node
			if node.entrance_global().distance_to(pos) < 60.0:
				return node
	return null

## Estructura cuya boca está a menos de `radius` del punto dado.
func entrance_structure(pos: Vector2, radius: float) -> StructureNode:
	for cc in chunk_structures:
		for node in chunk_structures[cc]:
			if is_instance_valid(node) and node.entrance_global().distance_to(pos) <= radius:
				return node
	return null

func biome_at_world(pos: Vector2) -> String:
	if interior_mode:
		return "mine"
	if gen == null:
		return "meadow"
	return gen.biome_at(pos.x / float(TILE), pos.y / float(TILE))

func nearest_resource(pos: Vector2, radius: float) -> ResourceNode:
	var best: ResourceNode = null
	var best_dist := radius
	for child in entity_layer.get_children():
		if not (child is ResourceNode):
			continue
		var res := child as ResourceNode
		if res.is_queued_for_deletion():
			continue
		var d := res.global_position.distance_to(pos)
		if d < best_dist:
			best = res
			best_dist = d
	return best

func remove_resource(node: ResourceNode) -> void:
	if is_instance_valid(node):
		node.queue_free()

func _load_chunk(cc: Vector2i) -> void:
	var chunk := WorldChunk.new()
	chunk.setup(cc, gen)
	ground.add_child(chunk)
	chunks[cc] = chunk

	var structure_plan: Dictionary = {}
	var reserved := Rect2()
	if structure_gen != null:
		structure_plan = structure_gen.plan_for_chunk(cc)
		if not structure_plan.is_empty():
			var structure := structure_gen.build(structure_plan)
			entity_layer.add_child(structure)
			chunk_structures[cc] = [structure]
			reserved = structure_gen.reserved_rect(structure_plan)

	var list: Array = []
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("%d:%d:%d" % [cc.x, cc.y, GameState.seed_value])

	var center := Vector2(cc.x * TILES + TILES * 0.5, cc.y * TILES + TILES * 0.5)
	var center_info: Dictionary = gen.info(gen.biome_at(center.x, center.y))
	var attempts := int(center_info.get("attempts", 8))
	attempts = maxi(4, int(round(float(attempts) * 1.15)))

	var placed: Array[Vector2] = []
	for i in attempts:
		var tx := rng.randi_range(0, TILES - 1)
		var ty := rng.randi_range(0, TILES - 1)
		var gx := cc.x * TILES + tx
		var gy := cc.y * TILES + ty
		var s := gen.sample(float(gx), float(gy))
		if bool(s.get("water", false)):
			continue

		var info: Dictionary = gen.info(String(s.get("biome", "meadow")))
		var kind := _pick(rng, info.get("spawns", []))
		if kind.is_empty():
			continue

		var wx := float(gx * TILE + TILE / 2)
		var wy := float(gy * TILE + TILE / 2 + 6)
		var world_pos := Vector2(wx, wy)
		if world_pos.length() < 56.0:
			continue
		if not structure_plan.is_empty() and reserved.has_point(world_pos):
			continue

		var overlaps := false
		for other in placed:
			if other.distance_to(world_pos) < 18.0:
				overlaps = true
				break
		if overlaps:
			continue
		placed.append(world_pos)

		var id := "%d_%d_%d" % [cc.x, cc.y, i]
		if GameState.removed.has(id):
			continue

		var node := ResourceNode.new()
		node.setup(id, kind, rng.randf_range(0.88, 1.14))
		node.position = world_pos
		entity_layer.add_child(node)
		list.append(node)

	chunk_resources[cc] = list

func _pick(rng: RandomNumberGenerator, options: Array) -> String:
	if options.is_empty():
		return ""
	var total := 0
	for o in options:
		total += int(o[1])
	if total <= 0:
		return ""
	var r := rng.randi_range(0, total - 1)
	for o in options:
		r -= int(o[1])
		if r < 0:
			return String(o[0])
	return ""

func _unload_chunk(cc: Vector2i) -> void:
	var chunk: Node = chunks.get(cc)
	if is_instance_valid(chunk):
		chunk.queue_free()
	chunks.erase(cc)

	for node in chunk_resources.get(cc, []):
		if is_instance_valid(node):
			node.queue_free()
	chunk_resources.erase(cc)

	for node in chunk_structures.get(cc, []):
		if is_instance_valid(node):
			node.queue_free()
	chunk_structures.erase(cc)
