class_name Machine
extends Node2D
## Máquina colocable: taladro, horno o cofre. La lógica de producción vive en
## MachineManager; este nodo guarda buffers, se dibuja y se serializa.

var type := ""
var data: Dictionary = {}
var buffer_in: Dictionary = {}
var buffer_out: Dictionary = {}
var progress := 0.0
var working := false
var ghost := false
var hp := 1

var _sprite: Sprite2D
var _t := 0.0

func setup(machine_type: String, is_ghost: bool = false) -> void:
	type = machine_type
	ghost = is_ghost
	data = GameData.machine(type)
	hp = int(data.get("hp", 40))

	_sprite = Sprite2D.new()
	_sprite.texture = Art.texture_for("m_" + type)
	_sprite.scale = Vector2(1.5, 1.5)
	_sprite.position = Vector2(0, -float(_sprite.texture.get_height()) * 1.5)
	if ghost:
		_sprite.modulate = Color(1, 1, 1, 0.6)
	add_child(_sprite)
	if not ghost:
		var body := StaticBody2D.new()
		body.name = "Blocker"
		body.collision_layer = 2
		body.collision_mask = 0
		var shape := CollisionShape2D.new()
		var circle := CircleShape2D.new()
		circle.radius = 9.0
		shape.shape = circle
		shape.position = Vector2(0, -4)
		body.add_child(shape)
		add_child(body)
	queue_redraw()

func _process(delta: float) -> void:
	_t += delta
	if ghost:
		return
	if type == "horno" and working:
		queue_redraw()
	elif type == "taladro" and working:
		queue_redraw()

func set_ghost_valid(valid: bool) -> void:
	if _sprite != null:
		_sprite.modulate = Color(0.55, 1.0, 0.6, 0.7) if valid else Color(1.0, 0.45, 0.45, 0.7)
	queue_redraw()

func set_working(value: bool) -> void:
	if working != value:
		working = value
		queue_redraw()

func total_out() -> int:
	var total := 0
	for id in buffer_out:
		total += int(buffer_out[id])
	return total

func total_in() -> int:
	var total := 0
	for id in buffer_in:
		total += int(buffer_in[id])
	return total

func cap() -> int:
	return int(data.get("cap", 12))

func add_out(item: String, amount: int) -> int:
	if item.is_empty() or amount <= 0:
		return 0
	var space := cap() - total_out()
	var moved := mini(amount, space)
	if moved <= 0:
		return 0
	buffer_out[item] = int(buffer_out.get(item, 0)) + moved
	queue_redraw()
	return moved

func remove_out(item: String, amount: int) -> int:
	var have := int(buffer_out.get(item, 0))
	var moved := mini(have, amount)
	if moved <= 0:
		return 0
	buffer_out[item] = have - moved
	if int(buffer_out[item]) <= 0:
		buffer_out.erase(item)
	queue_redraw()
	return moved

func add_in(item: String, amount: int) -> void:
	if item.is_empty() or amount <= 0:
		return
	buffer_in[item] = int(buffer_in.get(item, 0)) + amount
	queue_redraw()

func take_all() -> Dictionary:
	var out := buffer_out.duplicate()
	buffer_out.clear()
	queue_redraw()
	return out

func status_text() -> String:
	var dname := String(data.get("name", type))
	if ghost:
		return "Colocar %s" % dname
	match type:
		"taladro":
			var mineral := int(buffer_out.get("mineral", 0))
			return "%s  ·  mineral %d/%d" % [dname, mineral, cap()]
		"horno":
			var lingote := int(buffer_out.get("lingote", 0))
			var mineral := int(buffer_in.get("mineral", 0))
			if working:
				return "%s  ·  fundiendo %d%%  ·  lingote %d/%d" % [dname, int(progress * 100.0), lingote, cap()]
			return "%s  ·  mineral %d  ·  lingote %d/%d" % [dname, mineral, lingote, cap()]
		"cofre":
			return "%s  ·  %d/%d" % [dname, total_out(), cap()]
	return dname

func serialize() -> Dictionary:
	return {
		"type": type,
		"x": global_position.x,
		"y": global_position.y,
		"in": buffer_in.duplicate(),
		"out": buffer_out.duplicate(),
		"progress": progress,
	}

func restore(entry: Dictionary) -> void:
	var pos: Array = [entry.get("x", 0.0), entry.get("y", 0.0)]
	position = Vector2(float(pos[0]), float(pos[1]))
	buffer_in.clear()
	var bin: Dictionary = entry.get("in", {})
	for id in bin:
		buffer_in[String(id)] = int(bin[id])
	buffer_out.clear()
	var bout: Dictionary = entry.get("out", {})
	for id in bout:
		buffer_out[String(id)] = int(bout[id])
	progress = float(entry.get("progress", 0.0))
	working = progress > 0.0
	queue_redraw()

func _draw() -> void:
	if ghost:
		var col := Color(0.6, 1.0, 0.65, 0.35)
		draw_circle(Vector2(0, -4), 12.0, col)
		draw_arc(Vector2(0, -4), 12.0, 0.0, TAU, 24, Color(1, 1, 1, 0.5), 1.0)
		return

	# Sombra
	draw_set_transform(Vector2(0, -1), 0.0, Vector2(1.0, 0.4))
	draw_circle(Vector2.ZERO, 11.0, Color(0.0, 0.0, 0.0, 0.22))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# Brillo del horno
	if type == "horno":
		var pulse := 0.5 + 0.5 * sin(_t * 3.0)
		var glow := Color(1.0, 0.55, 0.2, 0.10 + 0.08 * pulse)
		draw_circle(Vector2(0, -20), 16.0 + pulse * 2.0, glow)

	# Barra de progreso
	if working:
		var w := 18.0
		var x := -w * 0.5
		var y := -40.0
		draw_rect(Rect2(x - 1, y - 1, w + 2, 4), Color(0.05, 0.06, 0.06, 0.8))
		draw_rect(Rect2(x, y, w * clampf(progress, 0.0, 1.0), 2), Color(1.0, 0.72, 0.28))
