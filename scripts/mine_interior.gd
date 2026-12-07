class_name MineInterior
extends Node2D
## Interior de la mina abandonada: una sala subterránea con oscuridad, vetas,
## un derrumbe que bloquea el paso y el topo minero como mini-jefe.
## Vive muy lejos en coordenadas de mundo; el mundo exterior se descarga al entrar.

signal message(text: String)
signal barrier_opened

const TILE := 16
const COLS := 24
const ROWS := 16
const W := COLS * TILE
const H := ROWS * TILE
const BARRIER_X := 14 * TILE
const WALL := 14

var world: GameWorld
var player: Player
var veins: Array = []
var mole: Enemy
var open := false

var entry := Vector2(W * 0.5, H - 30.0)
var _barrier_body: StaticBody2D
var _torches: Array = []
var _torch_pos: Array = []
var _t := 0.0
var _pillars := [
	{"center": Vector2(4.5 * TILE, 6.0 * TILE), "size": Vector2(20, 20)},
	{"center": Vector2(9.5 * TILE, 10.5 * TILE), "size": Vector2(22, 22)},
	{"center": Vector2(19.0 * TILE, 4.5 * TILE), "size": Vector2(20, 20)},
	{"center": Vector2(20.5 * TILE, 11.5 * TILE), "size": Vector2(22, 22)},
]

func setup(world_ref: GameWorld, player_ref: Player) -> void:
	world = world_ref
	player = player_ref
	name = "MineInterior"
	z_index = -4
	open = GameState.has_progress("topo_minero")
	_build_collision()
	_build_torches()
	_spawn_veins()
	if not open:
		_spawn_mole()
	queue_redraw()

func entry_global() -> Vector2:
	return global_position + entry

func mole_alive() -> bool:
	return mole != null and is_instance_valid(mole) and mole.hp > 0

## Libera las entidades que viven en la capa del mundo exterior.
func cleanup() -> void:
	for v in veins:
		if is_instance_valid(v):
			v.queue_free()
	veins.clear()
	if is_instance_valid(mole):
		mole.queue_free()
	mole = null
	for t in _torches:
		if is_instance_valid(t):
			t.queue_free()
	_torches.clear()

func _build_collision() -> void:
	var body := StaticBody2D.new()
	body.name = "MineWalls"
	body.collision_layer = 2
	body.collision_mask = 0
	# Perímetro.
	_add_rect(body, Vector2(W * 0.5, WALL * 0.5), Vector2(W, WALL))
	_add_rect(body, Vector2(W * 0.5, H - WALL * 0.5), Vector2(W, WALL))
	_add_rect(body, Vector2(WALL * 0.5, H * 0.5), Vector2(WALL, H))
	_add_rect(body, Vector2(W - WALL * 0.5, H * 0.5), Vector2(WALL, H))
	# Pilares.
	for p in _pillars:
		_add_rect(body, p["center"], p["size"])
	add_child(body)

	if not open:
		_barrier_body = StaticBody2D.new()
		_barrier_body.name = "Rubble"
		_barrier_body.collision_layer = 2
		_barrier_body.collision_mask = 0
		_add_rect(_barrier_body, Vector2(BARRIER_X, 8.0 * TILE), Vector2(14, 10.0 * TILE))
		add_child(_barrier_body)

func _add_rect(body: StaticBody2D, center: Vector2, size: Vector2) -> void:
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = size
	shape.shape = rect
	shape.position = center
	body.add_child(shape)

func _build_torches() -> void:
	_torch_pos = [
		Vector2(2.0 * TILE, 1.1 * TILE),
		Vector2(7.5 * TILE, 1.1 * TILE),
		Vector2(12.5 * TILE, 1.1 * TILE),
		Vector2(17.0 * TILE, 1.1 * TILE),
		Vector2(22.0 * TILE, 1.1 * TILE),
		Vector2(2.0 * TILE, 14.4 * TILE),
		Vector2(17.0 * TILE, 14.4 * TILE),
		Vector2(22.0 * TILE, 14.4 * TILE),
	]
	for i in _torch_pos.size():
		var light := PointLight2D.new()
		light.texture = Art.make_light()
		light.color = Color("#ffcf8a")
		light.energy = 1.05
		light.texture_scale = 0.85
		light.position = _torch_pos[i] + Vector2(0, 4)
		add_child(light)
		_torches.append(light)

func _spawn_veins() -> void:
	var spots := [
		{"kind": "veta_hierro", "pos": Vector2(3.2 * TILE, 4.4 * TILE)},
		{"kind": "veta_hierro", "pos": Vector2(5.6 * TILE, 9.2 * TILE)},
		{"kind": "veta_hierro", "pos": Vector2(11.2 * TILE, 12.4 * TILE)},
		{"kind": "veta_hierro", "pos": Vector2(9.6 * TILE, 3.2 * TILE)},
		{"kind": "veta_hierro", "pos": Vector2(16.2 * TILE, 3.4 * TILE)},
		{"kind": "veta_cristal", "pos": Vector2(18.8 * TILE, 7.6 * TILE)},
		{"kind": "veta_cristal", "pos": Vector2(22.0 * TILE, 11.2 * TILE)},
		{"kind": "veta_hierro", "pos": Vector2(16.4 * TILE, 12.6 * TILE)},
	]
	for i in spots.size():
		var id := "mine_veta_%d" % i
		if GameState.removed.has(id):
			continue
		var spot: Dictionary = spots[i]
		var node := ResourceNode.new()
		node.setup(id, String(spot["kind"]), 1.0)
		world.entity_layer.add_child(node)
		node.position = global_position + spot["pos"]
		veins.append(node)

func _spawn_mole() -> void:
	mole = Enemy.new()
	mole.setup("topo_minero", player)
	world.entity_layer.add_child(mole)
	mole.position = global_position + Vector2(7.5 * TILE, 8.0 * TILE)
	# Lámpara del casco: delata al topo entre las sombras.
	var lamp := PointLight2D.new()
	lamp.texture = Art.make_light()
	lamp.color = Color("#ffd9a0")
	lamp.energy = 0.85
	lamp.texture_scale = 0.55
	lamp.position = Vector2(0, -30)
	mole.add_child(lamp)
	mole.died.connect(_on_mole_died)

func _on_mole_died(_e: Enemy) -> void:
	GameState.set_progress("topo_minero")
	GameState.add_item("mineral", 4)
	GameState.add_item("nucleo", 1)
	message.emit("El topo minero cayó. El derrumbe se abrió.")
	open_barrier()

func open_barrier() -> void:
	if open:
		return
	open = true
	if is_instance_valid(_barrier_body):
		_barrier_body.queue_free()
		_barrier_body = null
	barrier_opened.emit()
	queue_redraw()

func _process(delta: float) -> void:
	_t += delta
	for i in _torches.size():
		var light: PointLight2D = _torches[i]
		if is_instance_valid(light):
			light.energy = 1.0 + sin(_t * 3.1 + float(i) * 1.7) * 0.12

func _draw() -> void:
	_draw_floor()
	_draw_walls()
	_draw_pillars()
	_draw_stairs()
	if not open:
		_draw_barrier()
	_draw_torches()

func _draw_floor() -> void:
	for ty in ROWS:
		for tx in COLS:
			var v := _hash01(tx, ty)
			var base := Color("#3a352e").lerp(Color("#474139"), v)
			var rect := Rect2(tx * TILE, ty * TILE, TILE, TILE)
			draw_rect(rect, base)
			# Junta sutil entre losas.
			draw_rect(Rect2(rect.position, Vector2(TILE, 1)), base.lightened(0.06))
			draw_rect(Rect2(rect.position + Vector2(0, TILE - 1), Vector2(TILE, 1)), base.darkened(0.18))
			# Grietas y piedritas.
			if _hash01(tx + 9, ty + 4) > 0.80:
				var cx := rect.position.x + 3.0 + _hash01(tx, ty + 2) * 8.0
				var cy := rect.position.y + 4.0 + _hash01(ty, tx + 2) * 7.0
				draw_line(Vector2(cx, cy), Vector2(cx + 3.0, cy + 2.0), Color(0.1, 0.09, 0.08, 0.5), 1.0)
			elif _hash01(tx + 3, ty + 7) > 0.88:
				draw_circle(rect.position + Vector2(6, 8), 1.2, base.darkened(0.3))

func _draw_walls() -> void:
	var rock := Color("#24211d")
	var mid := Color("#3b362f")
	var rim := Color("#5a5347")
	# Bloques del borde superior con algo de grosor.
	draw_rect(Rect2(0, 0, W, WALL), rock)
	draw_rect(Rect2(0, WALL - 2, W, 2), rim)
	for x in range(0, W, 24):
		draw_rect(Rect2(x, 0, 1, WALL - 2), mid)
	# Bordes laterales e inferior.
	draw_rect(Rect2(0, 0, WALL, H), rock)
	draw_rect(Rect2(WALL - 2, 0, 2, H), rim)
	draw_rect(Rect2(W - WALL, 0, WALL, H), rock)
	draw_rect(Rect2(W - WALL, 0, 2, H), rim)
	draw_rect(Rect2(0, H - WALL, W, WALL), rock)
	draw_rect(Rect2(0, H - WALL, W, 2), rim)
	for x in range(0, W, 26):
		draw_rect(Rect2(x, H - WALL + 2, 1, WALL - 2), mid)

func _draw_pillars() -> void:
	for p in _pillars:
		var c: Vector2 = p["center"]
		var s: Vector2 = p["size"]
		var r := Rect2(c - s * 0.5, s)
		draw_rect(r, Color("#2b2722"))
		draw_rect(Rect2(r.position, Vector2(s.x, 2)), Color("#4d473d"))
		draw_rect(Rect2(r.position + Vector2(0, s.y - 2), Vector2(s.x, 2)), Color("#171512"))
		draw_rect(Rect2(r.position + Vector2(2, 4), Vector2(3, 3)), Color("#5f584c"))
		draw_rect(Rect2(r.position + Vector2(s.x - 6, s.y - 8), Vector2(3, 3)), Color("#3f3a32"))

func _draw_stairs() -> void:
	var cx := entry.x
	var top := H - 52.0
	# Escalera de madera hacia la superficie.
	for i in 4:
		var y := top + float(i) * 8.0
		var w := 40.0 - float(i) * 4.0
		draw_rect(Rect2(cx - w * 0.5, y, w, 4), Color("#6b4a2a"))
		draw_rect(Rect2(cx - w * 0.5, y, w, 1), Color("#8a6338"))
	# Marco de entrada.
	draw_rect(Rect2(cx - 24, top - 6, 4, 40), Color("#4a3420"))
	draw_rect(Rect2(cx + 20, top - 6, 4, 40), Color("#4a3420"))
	draw_rect(Rect2(cx - 26, top - 8, 52, 4), Color("#5a3f26"))
	# Luz de superficie que entra por la escalera.
	draw_circle(Vector2(cx, top + 2), 16.0, Color(1.0, 0.9, 0.66, 0.05))

func _draw_barrier() -> void:
	var x := float(BARRIER_X)
	var y0 := 3.0 * TILE
	var y1 := 13.0 * TILE
	# Vigas quebradas.
	draw_line(Vector2(x - 10, y0 + 6), Vector2(x + 8, y0 + 40), Color("#5a3f26"), 3.0)
	draw_line(Vector2(x + 8, y1 - 10), Vector2(x - 8, y1 - 46), Color("#4a3420"), 3.0)
	# Pila de rocas.
	var yy := y0
	var row := 0
	while yy < y1:
		var offset := 6.0 if row % 2 == 0 else -6.0
		for k in 3:
			var px := x + offset + float(k - 1) * 9.0 + (_hash01(row, k) - 0.5) * 4.0
			var py := yy + (_hash01(k, row) - 0.5) * 4.0
			var rr := 5.0 + _hash01(row + 3, k + 7) * 3.0
			draw_circle(Vector2(px, py), rr, Color("#4c463c"))
			draw_circle(Vector2(px - 1, py - 1), rr * 0.62, Color("#655e50"))
			if _hash01(row + 2, k + 5) > 0.75:
				draw_circle(Vector2(px + 1, py), 1.2, Color("#8fa6b8"))
		yy += 11.0
		row += 1

func _draw_torches() -> void:
	for p in _torch_pos:
		var pos: Vector2 = p
		draw_rect(Rect2(pos.x - 1.5, pos.y - 2, 3, 10), Color("#4a3420"))
		draw_circle(pos + Vector2(0, -4), 3.4, Color(1.0, 0.72, 0.36, 0.22))
		draw_circle(pos + Vector2(0, -4), 1.8, Color("#ffcf6a"))
		draw_circle(pos + Vector2(0, -5), 0.9, Color("#fff3c0"))

func _hash01(x: int, y: int) -> float:
	var h := (x * 374761393 + y * 668265263) & 0x7FFFFFFF
	h = (h ^ (h >> 13)) * 1274126177
	h = h & 0x7FFFFFFF
	h = h ^ (h >> 16)
	return float(h & 0xFFFF) / 65535.0
