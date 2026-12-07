class_name WaveManager
extends Node2D
## Oleadas nocturnas y jefe cada tres noches. Los enemigos persiguen al jugador;
## al amanecer la oleada se retira. El botín entra directo al inventario.

var player: Player
var daynight: DayNight
var world: GameWorld
var hud: HUD
var alive: Array[Enemy] = []

func setup(p: Player, dn: DayNight, w: GameWorld, h: HUD) -> void:
	player = p
	daynight = dn
	world = w
	hud = h
	daynight.night_started.connect(_on_night)
	daynight.day_started.connect(_on_day)

func _on_night(day: int) -> void:
	if world != null and world.is_interior():
		return
	if hud != null:
		var msg := "Noche %d: llegan los brutos" % day
		if day % 3 == 0:
			msg = "Noche %d: el Devorador despertó" % day
		hud.toast(msg)
	await get_tree().create_timer(1.4).timeout
	if daynight != null and daynight.is_night():
		spawn_wave(day)

func _on_day(day: int) -> void:
	GameState.set_progress("noche")
	clear_enemies()
	if hud != null and day > 1:
		hud.toast("Amaneció. Día %d" % day)

func spawn_wave(day: int = -1) -> void:
	if player == null or (world != null and world.is_interior()):
		return
	var d := daynight.day if day < 0 else day
	var count := mini(9, 2 + d)
	for i in count:
		spawn_enemy("bruto", _spawn_point(i))

	if d % 3 == 0 and not GameState.has_progress("boss_spawned"):
		GameState.set_progress("boss_spawned")
		spawn_enemy("jefe", _spawn_point(count + 2))

func force_wave(with_boss: bool = false) -> void:
	if player == null:
		return
	for i in 3:
		spawn_enemy("bruto", _spawn_point(i, 80.0, 120.0))
	if with_boss:
		spawn_enemy("jefe", _spawn_point(6, 90.0, 120.0))

func spawn_enemy(type: String, pos: Vector2) -> Enemy:
	var e := Enemy.new()
	e.setup(type, player)
	e.position = pos
	add_child(e)
	e.died.connect(_on_enemy_died)
	alive.append(e)
	return e

func _spawn_point(i: int, min_dist: float = 210.0, max_dist: float = 290.0) -> Vector2:
	var base := player.global_position
	var angle := randf() * TAU
	var dist := randf_range(min_dist, max_dist)
	var p := base + Vector2(cos(angle), sin(angle)) * dist
	return p

func _on_enemy_died(e: Enemy) -> void:
	alive.erase(e)
	var drop: Dictionary = GameData.enemy(e.type).get("drop", {})
	var item := String(drop.get("item", ""))
	var amount := int(drop.get("amount", 0))
	if not item.is_empty() and amount > 0:
		GameState.add_item(item, amount)
		if hud != null:
			hud.toast("+%d %s" % [amount, GameData.item(item).get("name", item)])
	if e.is_boss:
		GameState.set_progress("jefe")

func clear_enemies() -> void:
	for e in alive:
		if is_instance_valid(e):
			e.queue_free()
	alive.clear()

func remaining() -> int:
	var n := 0
	for e in alive:
		if is_instance_valid(e):
			n += 1
	return n
