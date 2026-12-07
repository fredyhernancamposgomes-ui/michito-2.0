class_name Player
extends CharacterBody2D
## Personaje top-down 8 direcciones, con cámara, sombra, luz y combate básico.

signal died
signal health_changed(hp: float, max_hp: float)

const SPEED := 95.0
const SPRINT_SPEED := 138.0

var world: GameWorld
var sprite: Sprite2D
var camera: Camera2D
var light: PointLight2D
var facing := 1
var health := 100.0
var max_health := 100.0
var in_water := false

var _time := 0.0
var _walk_t := 0.0
var _frame := 0
var _invuln := 0.0
var _attack_cd := 0.0
var _swing := 0.0
var _dead := false

func _ready() -> void:
	collision_layer = 1
	collision_mask = 2 | 4
	add_to_group("player")

	sprite = Sprite2D.new()
	sprite.texture = Art.texture_for("duck_0")
	sprite.scale = Vector2(2, 2)
	sprite.position = Vector2(0, -16)
	add_child(sprite)

	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 5.0
	shape.shape = circle
	shape.position = Vector2(0, -4)
	add_child(shape)

	camera = Camera2D.new()
	camera.position = Vector2(0, -14)
	camera.zoom = Vector2(1.5, 1.5)
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 8.0
	add_child(camera)

	light = PointLight2D.new()
	light.texture = Art.make_light()
	light.color = Color("#ffd9a0")
	light.energy = 0.0
	light.texture_scale = 1.7
	light.position = Vector2(0, -12)
	add_child(light)

	queue_redraw()

func set_light(amount: float) -> void:
	if light != null:
		light.energy = clampf(amount, 0.0, 1.0) * 1.15

func _physics_process(delta: float) -> void:
	_invuln = maxf(0.0, _invuln - delta)
	_attack_cd = maxf(0.0, _attack_cd - delta)
	if _swing > 0.0:
		_swing = maxf(0.0, _swing - delta)
		queue_redraw()

	if _dead:
		velocity = Vector2.ZERO
		return

	_update_water()

	var dir := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	var speed := SPRINT_SPEED if Input.is_action_pressed("sprint") else SPEED
	if in_water:
		speed *= 0.55
	velocity = dir * speed
	move_and_slide()

	_time += delta
	if abs(dir.x) > 0.1:
		facing = 1 if dir.x > 0.0 else -1
	sprite.flip_h = facing < 0

	var moving := dir.length() > 0.01
	if moving:
		_walk_t += delta * (9.0 if in_water else 14.0)
		var next_frame := int(_walk_t) % 2
		if next_frame != _frame:
			_frame = next_frame
			sprite.texture = Art.texture_for("duck_%d" % _frame)
		sprite.rotation = sin(_walk_t * 1.5) * (0.035 if in_water else 0.06)
		var base_y := -12.0 if in_water else -16.0
		sprite.position.y = base_y + absf(sin(_walk_t * 1.5)) * 1.2
	else:
		if _frame != 0:
			_frame = 0
			sprite.texture = Art.texture_for("duck_0")
		sprite.rotation = lerpf(sprite.rotation, 0.0, minf(1.0, delta * 10.0))
		var idle_y := -12.0 if in_water else -16.0
		sprite.position.y = lerpf(sprite.position.y, idle_y + sin(_time * 2.2) * 0.5, minf(1.0, delta * 8.0))

	if in_water:
		queue_redraw()

func _update_water() -> void:
	var water := false
	if world != null and world.gen != null and not world.is_interior():
		water = world.gen.is_water_at(
			global_position.x / float(GameWorld.TILE),
			global_position.y / float(GameWorld.TILE)
		)
	if water != in_water:
		in_water = water
		queue_redraw()

func attack() -> bool:
	if _dead or _attack_cd > 0.0:
		return false
	_attack_cd = 0.42
	_swing = 0.22
	queue_redraw()

	var best: Enemy = null
	var best_dist := 48.0
	for node in get_tree().get_nodes_in_group("enemies"):
		var e := node as Enemy
		if e == null or e.is_queued_for_deletion():
			continue
		var d := e.global_position.distance_to(global_position)
		if d < best_dist:
			best = e
			best_dist = d
	if best != null:
		best.take_damage(GameState.attack_power(), global_position)
	return true

func take_damage(amount: int) -> void:
	if _dead or _invuln > 0.0:
		return
	health = maxf(0.0, health - float(amount))
	_invuln = 0.8
	health_changed.emit(health, max_health)
	GameState.set_health(health)
	var tw := create_tween()
	sprite.modulate = Color(2.2, 0.8, 0.8)
	tw.tween_property(sprite, "modulate", Color.WHITE, 0.25)
	if health <= 0.0:
		_die()

func heal(amount: float) -> void:
	if _dead:
		return
	health = minf(max_health, health + amount)
	health_changed.emit(health, max_health)
	GameState.set_health(health)

func _die() -> void:
	if _dead:
		return
	_dead = true
	sprite.visible = false
	collision_layer = 0
	collision_mask = 0
	died.emit()

func revive(at: Vector2) -> void:
	_dead = false
	health = max_health
	global_position = at
	collision_layer = 1
	collision_mask = 2 | 4
	sprite.visible = true
	sprite.modulate = Color.WHITE
	_invuln = 2.0
	health_changed.emit(health, max_health)
	GameState.set_health(health)

func is_dead() -> bool:
	return _dead

func _draw() -> void:
	# Sombra
	if not in_water:
		draw_set_transform(Vector2(0, -1), 0.0, Vector2(1.0, 0.42))
		draw_circle(Vector2.ZERO, 8.0, Color(0.0, 0.0, 0.0, 0.22))
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	else:
		# Ondas al nadar.
		var phase := fmod(_time * 2.2, 1.0)
		var a := 0.42 * (1.0 - phase)
		draw_arc(Vector2.ZERO, 8.0 + phase * 10.0, 0.0, TAU, 20, Color(0.72, 0.9, 1.0, a), 1.0)
		draw_arc(Vector2.ZERO, 4.0 + phase * 7.0, 0.0, TAU, 16, Color(0.82, 0.96, 1.0, a * 0.8), 1.0)
		draw_set_transform(Vector2(0, 1), 0.0, Vector2(1.0, 0.35))
		draw_circle(Vector2.ZERO, 10.0, Color(0.1, 0.25, 0.35, 0.18))
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# Arco del golpe
	if _swing > 0.0:
		var a := _swing / 0.22
		var ang := 0.0 if facing > 0 else PI
		draw_arc(Vector2(0, -12), 20.0, ang - 1.0, ang + 1.0, 14, Color(1.0, 0.95, 0.75, 0.7 * a), 2.0)
