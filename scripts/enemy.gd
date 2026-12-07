class_name Enemy
extends CharacterBody2D
## Enemigo simple: persigue al jugador, ataca cuerpo a cuerpo y suelta botín.
## El jefe es la misma lógica con más vida, daño y tamaño.

signal died(enemy: Enemy)

var type := ""
var data: Dictionary = {}
var target: Node2D
var hp := 1
var max_hp := 1
var is_boss := false

var _sprite: Sprite2D
var _attack_cd := 0.0
var _flash := 0.0
var _t := 0.0
var _dead := false

func setup(enemy_type: String, target_ref: Node2D) -> void:
	type = enemy_type
	data = GameData.enemy(type)
	target = target_ref
	max_hp = int(data.get("hp", 18))
	hp = max_hp
	is_boss = bool(data.get("boss", false))

	add_to_group("enemies")
	collision_layer = 4
	collision_mask = 1 | 2

	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = float(data.get("radius", 6))
	shape.shape = circle
	shape.position = Vector2(0, -4)
	add_child(shape)

	_sprite = Sprite2D.new()
	_sprite.texture = Art.texture_for("e_" + type)
	var s := 2.2 if is_boss else 2.0
	_sprite.scale = Vector2(s, s)
	_sprite.position = Vector2(0, -float(_sprite.texture.get_height()) * s)
	add_child(_sprite)
	_attack_cd = randf_range(0.2, 0.8)
	queue_redraw()

func _physics_process(delta: float) -> void:
	if _dead or not is_instance_valid(target):
		velocity = Vector2.ZERO
		return
	_t += delta
	if _flash > 0.0:
		_flash = maxf(0.0, _flash - delta * 6.0)
		_sprite.modulate = Color(1.0 + _flash, 1.0 - _flash * 0.5, 1.0 - _flash * 0.5)
	else:
		_sprite.modulate = Color.WHITE

	var to_target := target.global_position - global_position
	var dist := to_target.length()
	var speed := float(data.get("speed", 44.0))
	if dist > 22.0:
		velocity = to_target.normalized() * speed
		move_and_slide()
	else:
		velocity = Vector2.ZERO

	if dist < 28.0:
		_attack_cd -= delta
		if _attack_cd <= 0.0:
			_attack_cd = float(data.get("rate", 1.1))
			if target.has_method("take_damage"):
				target.take_damage(int(data.get("damage", 8)))
			_lunge()

	if absf(velocity.x) > 1.0:
		_sprite.flip_h = velocity.x < 0.0
	queue_redraw()

func _lunge() -> void:
	var base := _sprite.position
	var tw := create_tween()
	tw.tween_property(_sprite, "position", base + Vector2(0, -3), 0.07)
	tw.tween_property(_sprite, "position", base, 0.12)

func take_damage(amount: int, from: Vector2 = Vector2.ZERO) -> void:
	if _dead:
		return
	hp -= maxi(1, amount)
	_flash = 1.0
	var push := global_position - from
	if push.length() > 0.1:
		position += push.normalized() * 3.0
	if hp <= 0:
		die()

func die() -> void:
	if _dead:
		return
	_dead = true
	died.emit(self)
	queue_free()

func _draw() -> void:
	if _dead:
		return
	# Sombra
	draw_set_transform(Vector2(0, -1), 0.0, Vector2(1.0, 0.4))
	var r := 11.0 if is_boss else 7.0
	draw_circle(Vector2.ZERO, r, Color(0.0, 0.0, 0.0, 0.22))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# Barra de vida
	var w := 30.0 if is_boss else 18.0
	var y := -54.0 if is_boss else -36.0
	var x := -w * 0.5
	draw_rect(Rect2(x - 1, y - 1, w + 2, 4), Color(0.05, 0.05, 0.05, 0.8))
	draw_rect(Rect2(x, y, w * clampf(float(hp) / float(max_hp), 0.0, 1.0), 2), Color(0.85, 0.3, 0.35))

	if is_boss:
		var pulse := 0.5 + 0.5 * sin(_t * 2.0)
		draw_circle(Vector2(0, -28), 22.0 + pulse * 3.0, Color(0.9, 0.2, 0.3, 0.06))
