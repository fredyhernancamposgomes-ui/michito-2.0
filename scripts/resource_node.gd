class_name ResourceNode
extends Node2D
## Árbol, roca, cactus, cristal o arbusto recolectable. Su origen está en la base.
## Cada bioma aporta su propia especie; el tamaño varía un poco por instancia.

const TREES := {
	"tree": true, "pine": true, "oak": true, "autumn_tree": true,
	"cherry_tree": true, "snow_pine": true, "dead_tree": true,
	"crystal": true, "cactus": true, "reed": true,
}

const SOLID := {
	"tree": 6.0, "pine": 6.0, "oak": 7.0, "autumn_tree": 6.0,
	"cherry_tree": 6.0, "snow_pine": 6.0, "dead_tree": 5.0,
	"crystal": 5.0, "cactus": 4.0, "rock": 6.0,
	"veta_hierro": 5.0, "veta_cristal": 5.0,
}

var resource_id := ""
var kind := ""
var hp := 0
var max_hp := 0
var data: Dictionary = {}
var sprite: Sprite2D
var _t := 0.0
var _sway := 0.0

func setup(id: String, resource_kind: String, size_scale: float = 1.0) -> void:
	resource_id = id
	kind = resource_kind
	data = GameData.resource(kind)
	hp = int(data.get("hp", 3))
	max_hp = hp
	_sway = randf() * TAU

	var tex := Art.texture_for(kind)
	sprite = Sprite2D.new()
	sprite.texture = tex
	sprite.scale = Vector2(2.0, 2.0) * size_scale
	sprite.position = Vector2(0, -float(tex.get_height()) * size_scale)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(id)
	var v := rng.randf_range(0.93, 1.05)
	sprite.modulate = Color(v, v * rng.randf_range(0.98, 1.02), v * rng.randf_range(0.97, 1.0))
	add_child(sprite)
	_add_blocker()
	queue_redraw()

func _add_blocker() -> void:
	if not SOLID.has(kind):
		return
	var body := StaticBody2D.new()
	body.name = "Blocker"
	body.collision_layer = 2
	body.collision_mask = 0
	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = float(SOLID[kind])
	shape.shape = circle
	shape.position = Vector2(0, -2)
	body.add_child(shape)
	add_child(body)

func _process(delta: float) -> void:
	if sprite == null:
		return
	_t += delta
	if TREES.has(kind):
		sprite.skew = sin(_t * 0.9 + _sway) * 0.012

func hit(power: int) -> void:
	hp -= power
	var flash := create_tween()
	sprite.modulate = Color(1.9, 1.9, 1.9)
	flash.tween_property(sprite, "modulate", Color.WHITE, 0.18)

	var base_x := sprite.position.x
	var shake := create_tween()
	shake.tween_property(sprite, "position:x", base_x + 1.5, 0.04)
	shake.tween_property(sprite, "position:x", base_x, 0.07)

func _draw() -> void:
	var radius := 9.0 if kind == "tree" else 7.0
	if kind in ["oak", "autumn_tree", "cherry_tree", "snow_pine", "pine", "dead_tree"]:
		radius = 10.0
	elif kind == "crystal":
		radius = 8.0
	draw_set_transform(Vector2(0, -1), 0.0, Vector2(1.0, 0.4))
	draw_circle(Vector2.ZERO, radius, Color(0.0, 0.0, 0.0, 0.2))
