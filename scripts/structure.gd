class_name StructureNode
extends Node2D
## Estructura viva en el mundo: dibuja la plantilla y crea los muros sólidos.
## La mina añade montículo, vigas de madera y riel para que se reconozca de lejos.
## La lógica de interiores/mazmorras llega en la siguiente fase.

const CELL := 16
const LABEL_NEAR := 110.0

var config: Dictionary = {}
var rows: Array = []
var entrance := Vector2i(-1, -1)
var _label: Label
var _label_alpha := 0.0
var _width := 0
var _height := 0
var _kind := ""

func setup(structure_config: Dictionary, template_rows: Array) -> void:
	config = structure_config
	rows = template_rows
	_kind = String(config.get("template", ""))
	_width = 0
	for row in rows:
		_width = maxi(_width, String(row).length())
	_height = rows.size()
	z_index = -5
	add_to_group("structures")
	_scan_entrance()
	_build_walls()
	_build_label()
	queue_redraw()

func display_name() -> String:
	return String(config.get("name", config.get("id", "Estructura")))

func structure_id() -> String:
	return String(config.get("id", ""))

func entrance_global() -> Vector2:
	return global_position + entrance_offset()

func entrance_offset() -> Vector2:
	if entrance.x < 0:
		return Vector2.ZERO
	return Vector2(entrance.x * CELL + CELL * 0.5, entrance.y * CELL + CELL * 0.5)

func _scan_entrance() -> void:
	for y in rows.size():
		var row := String(rows[y])
		var x := row.find("E")
		if x >= 0:
			entrance = Vector2i(x, y)
			return

func _build_walls() -> void:
	var body := StaticBody2D.new()
	body.name = "Walls"
	body.collision_layer = 2
	body.collision_mask = 0
	body.add_to_group("structure_walls")
	for y in rows.size():
		var row := String(rows[y])
		for x in row.length():
			if row[x] != "#":
				continue
			var shape := CollisionShape2D.new()
			var rect := RectangleShape2D.new()
			rect.size = Vector2(CELL - 2.0, CELL - 2.0)
			shape.shape = rect
			shape.position = Vector2(x * CELL + CELL * 0.5, y * CELL + CELL * 0.5)
			body.add_child(shape)
	if body.get_child_count() > 0:
		add_child(body)
	else:
		body.queue_free()

func _build_label() -> void:
	_label = Label.new()
	_label.text = display_name()
	_label.add_theme_font_size_override("font_size", 8)
	_label.add_theme_color_override("font_color", Color("#e8f0d8"))
	_label.add_theme_constant_override("outline_size", 3)
	_label.add_theme_color_override("font_outline_color", Color(0.03, 0.05, 0.04, 0.95))
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.custom_minimum_size = Vector2(140, 0)
	# Etiqueta junto a la entrada, nunca detrás del HUD superior.
	var lx := float(_width) * CELL * 0.5
	var ly := -20.0
	if entrance.x >= 0:
		lx = float(entrance.x) * CELL + CELL * 0.5
		ly = float(entrance.y) * CELL - 12.0
	_label.position = Vector2(lx - 70.0, ly)
	_label.visible = false
	_label.modulate.a = 0.0
	add_child(_label)

func _process(delta: float) -> void:
	if _label == null:
		return
	var player := get_tree().get_first_node_in_group("player") as Node2D
	if player == null:
		_label.visible = false
		return

	var anchor := global_position + entrance_offset()
	if entrance.x < 0:
		anchor = global_position + Vector2(_width * CELL * 0.5, _height * CELL * 0.5)
	var target := 1.0 if anchor.distance_to(player.global_position) < LABEL_NEAR else 0.0
	_label_alpha = move_toward(_label_alpha, target, delta * 4.0)
	_label.modulate.a = _label_alpha
	_label.visible = _label_alpha > 0.01

func _draw() -> void:
	if _kind == "mina":
		_draw_mound()
		_draw_rail()

	for y in rows.size():
		var row := String(rows[y])
		for x in row.length():
			var ch := row[x]
			var rect := Rect2(x * CELL, y * CELL, CELL, CELL)
			match ch:
				".":
					_draw_floor(rect, x, y)
				"#":
					_draw_wall(rect, x, y)
				"E":
					_draw_floor(rect, x, y)
					_draw_entrance(rect)
					if _kind == "mina":
						_draw_timber_frame(rect)

	if _kind == "mina":
		_draw_mine_deco()

## Montículo de tierra y roca detrás de toda la estructura.
func _draw_mound() -> void:
	var w := float(_width * CELL)
	var h := float(_height * CELL)
	var mound := Color("#5b4f3c")
	var mound_dark := Color("#463d2e")
	var moss := Color("#5f6b3c")

	# Base irregular: rectángulo redondeado con círculos en las esquinas.
	draw_rect(Rect2(Vector2(-18, 8), Vector2(w + 36, h + 10)), mound_dark)
	draw_circle(Vector2(-16, 14), 20.0, mound_dark)
	draw_circle(Vector2(w + 16, 14), 20.0, mound_dark)
	draw_circle(Vector2(-16, h + 4), 18.0, mound_dark)
	draw_circle(Vector2(w + 16, h + 4), 18.0, mound_dark)

	draw_rect(Rect2(Vector2(-12, 2), Vector2(w + 24, h + 6)), mound)
	draw_circle(Vector2(-10, 10), 17.0, mound)
	draw_circle(Vector2(w + 10, 10), 17.0, mound)
	draw_circle(Vector2(-10, h - 2), 15.0, mound)
	draw_circle(Vector2(w + 10, h - 2), 15.0, mound)

	# Musgo y piedras sueltas en el borde para romper la silueta.
	for i in 10:
		var t := float(i) / 9.0
		var px := -14.0 + t * (w + 28.0)
		var py := 4.0 + _hash01(i, 3) * 8.0
		draw_circle(Vector2(px, py), 2.0 + _hash01(i, 7) * 2.0, moss)
	for i in 8:
		var side := -1.0 if i % 2 == 0 else 1.0
		var px := -14.0 if side < 0.0 else w + 14.0
		var py := 18.0 + float(i) * (h - 20.0) / 8.0
		draw_circle(Vector2(px, py), 3.0 + _hash01(i, 11) * 3.0, mound_dark)

## Riel que sale de la boca de la mina hacia el exterior.
func _draw_rail() -> void:
	if entrance.x < 0:
		return
	var cx := float(entrance.x * CELL + CELL * 0.5)
	var y0 := float(entrance.y * CELL + CELL * 0.5)
	var rail := Color("#6f6a60")
	var sleeper := Color("#4a3a28")
	for i in 3:
		var y := y0 + 6.0 + float(i) * 6.0
		draw_rect(Rect2(cx - 8.0, y, 16.0, 2.0), sleeper)
	draw_line(Vector2(cx - 4.0, y0 + 4.0), Vector2(cx - 4.0, y0 + 22.0), rail, 1.0)
	draw_line(Vector2(cx + 4.0, y0 + 4.0), Vector2(cx + 4.0, y0 + 22.0), rail, 1.0)
	# Brillo sobre los rieles.
	draw_line(Vector2(cx - 4.0, y0 + 4.0), Vector2(cx - 4.0, y0 + 22.0), rail.lightened(0.4), 0.5)

## Marco de madera que refuerza la boca de la mina.
func _draw_timber_frame(rect: Rect2) -> void:
	var wood := Color("#6b4a2a")
	var wood_light := Color("#8a6338")
	var post_w := 3.0
	var left := rect.position.x - 2.0
	var right := rect.position.x + CELL + 2.0
	var top := rect.position.y - 6.0
	var bottom := rect.position.y + CELL

	# Postes verticales.
	draw_rect(Rect2(left, top, post_w, bottom - top), wood)
	draw_rect(Rect2(right - post_w, top, post_w, bottom - top), wood)
	draw_rect(Rect2(left, top, 1.0, bottom - top), wood_light)
	draw_rect(Rect2(right - post_w, top, 1.0, bottom - top), wood_light)

	# Viga superior y refuerzo diagonal.
	draw_rect(Rect2(left - 1.0, top, right - left + 2.0, 4.0), wood)
	draw_rect(Rect2(left - 1.0, top, right - left + 2.0, 1.0), wood_light)
	draw_line(Vector2(left, top + 4.0), Vector2(left + 6.0, top + 10.0), wood_light, 1.0)
	draw_line(Vector2(right, top + 4.0), Vector2(right - 6.0, top + 10.0), wood_light, 1.0)

## Detalles sueltos del exterior de la mina: vagoneta y farol.
func _draw_mine_deco() -> void:
	if entrance.x < 0:
		return
	var cx := float(entrance.x * CELL + CELL * 0.5)
	var ey := float(entrance.y * CELL)
	# Farol junto a la entrada.
	var lx := cx + 14.0
	var ly := ey + 6.0
	draw_rect(Rect2(lx, ly, 3.0, 6.0), Color("#3a3228"))
	draw_circle(Vector2(lx + 1.5, ly - 1.0), 3.0, Color(0.98, 0.78, 0.42, 0.35))
	draw_circle(Vector2(lx + 1.5, ly - 1.0), 1.6, Color(1.0, 0.9, 0.6, 0.9))
	# Vagoneta con mineral a un lado del riel.
	var vx := cx - 18.0
	var vy := ey + 16.0
	draw_rect(Rect2(vx, vy, 11.0, 6.0), Color("#5a4a38"))
	draw_rect(Rect2(vx, vy, 11.0, 1.0), Color("#7a6448"))
	draw_circle(Vector2(vx + 2.5, vy + 6.0), 1.6, Color("#2b2620"))
	draw_circle(Vector2(vx + 8.5, vy + 6.0), 1.6, Color("#2b2620"))
	draw_circle(Vector2(vx + 3.0, vy - 1.0), 1.4, Color("#8fa6b8"))
	draw_circle(Vector2(vx + 6.0, vy - 1.5), 1.2, Color("#c9d6e0"))

func _draw_floor(rect: Rect2, x: int, y: int) -> void:
	var v := 0.5 + _hash01(x, y) * 0.5
	var base := Color("#5f5a4e").lerp(Color("#6f695a"), v)
	draw_rect(rect, base)
	draw_rect(Rect2(rect.position, Vector2(CELL, 1)), base.lightened(0.18))
	draw_rect(Rect2(rect.position + Vector2(0, CELL - 1), Vector2(CELL, 1)), base.darkened(0.2))
	if _hash01(x + 7, y + 3) > 0.82:
		draw_rect(Rect2(rect.position + Vector2(3, 5), Vector2(3, 2)), base.darkened(0.18))

func _draw_wall(rect: Rect2, x: int, y: int) -> void:
	var v := 0.5 + _hash01(x * 3, y * 5) * 0.5
	var base := Color("#6d6658").lerp(Color("#7d7666"), v)
	draw_rect(rect, base)
	draw_rect(Rect2(rect.position, Vector2(CELL, 2)), base.lightened(0.25))
	draw_rect(Rect2(rect.position + Vector2(0, CELL - 2), Vector2(CELL, 2)), base.darkened(0.3))
	draw_rect(Rect2(rect.position, Vector2(2, CELL)), base.lightened(0.08))
	draw_rect(Rect2(rect.position + Vector2(CELL - 2, 0), Vector2(2, CELL)), base.darkened(0.2))

func _draw_entrance(rect: Rect2) -> void:
	var c := rect.position + Vector2(CELL * 0.5, CELL * 0.5)
	# Marco de piedra.
	draw_rect(Rect2(rect.position + Vector2(1, 1), Vector2(CELL - 2, CELL - 2)), Color("#4a443a"))
	# Pozo oscuro.
	draw_rect(Rect2(rect.position + Vector2(4, 3), Vector2(CELL - 8, CELL - 4)), Color("#0d1214"))
	draw_circle(c + Vector2(0, 2), 3.0, Color(0.95, 0.72, 0.35, 0.25))
	draw_circle(c + Vector2(0, 2), 1.4, Color(1.0, 0.85, 0.5, 0.55))
	# Dintel.
	draw_rect(Rect2(rect.position + Vector2(1, 0), Vector2(CELL - 2, 3)), Color("#8a8272"))

func _hash01(x: int, y: int) -> float:
	var h := (x * 374761393 + y * 668265263) & 0x7FFFFFFF
	h = (h ^ (h >> 13)) * 1274126177
	h = h & 0x7FFFFFFF
	h = h ^ (h >> 16)
	return float(h & 0xFFFF) / 65535.0
