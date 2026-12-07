class_name WorldChunk
extends Node2D
## Dibuja el terreno de un chunk (16x16 tiles) según el bioma y el clima.
## No guarda entidades: solo pinta suelo y decoración pequeña.
## Cada tile se pinta en 2x2 subceldas para que las fronteras entre biomas
## no se vean como un damero cuadrado.

const TILE := 16
const TILES := 16
const SUB := 2
const CELL := TILE / SUB

var coord := Vector2i.ZERO
var gen: WorldGen

func setup(c: Vector2i, world_gen: WorldGen) -> void:
	coord = c
	gen = world_gen
	position = Vector2(c.x * TILE * TILES, c.y * TILE * TILES)
	_build_cliff_bodies()
	queue_redraw()

func _draw() -> void:
	if gen == null:
		return

	for ty in TILES:
		for tx in TILES:
			var gx := coord.x * TILES + tx
			var gy := coord.y * TILES + ty
			var s := gen.sample(float(gx), float(gy))
			var biome := String(s.get("biome", "meadow"))
			var info: Dictionary = gen.info(biome)
			var ox := tx * TILE
			var oy := ty * TILE
			var water := bool(s.get("water", false))
			var h := _hash01(gx, gy)

			# Suelo en subceldas: transiciones más suaves entre biomas.
			for sy in SUB:
				for sx in SUB:
					var fx := float(gx) + (float(sx) - 0.5) * 0.5
					var fy := float(gy) + (float(sy) - 0.5) * 0.5
					var sub := gen.sample(fx, fy)
					var col := _ground_color(sub, gx * SUB + sx, gy * SUB + sy)
					draw_rect(Rect2(ox + sx * CELL, oy + sy * CELL, CELL, CELL), col)

			# Borde suave con biomas vecinos: salpicaduras del color vecino.
			_draw_border(ox, oy, gx, gy, biome)

			if water:
				_draw_water(ox, oy, gx, gy, info, h)
			else:
				_draw_deco(ox, oy, gx, gy, biome, String(info.get("deco", "")), info, h)

			if not water:
				_draw_height(ox, oy, gx, gy, int(s.get("height", 0)))

func _ground_color(s: Dictionary, hx: int, hy: int) -> Color:
	var biome := String(s.get("biome", "meadow"))
	var info: Dictionary = gen.info(biome)
	var base: Color = info["base"]
	var alt: Color = info["alt"]
	var dark: Color = info["dark"]
	var shade := clampf(0.5 + float(s.get("detail", 0.0)) * 0.5, 0.0, 1.0)
	var col := base.lerp(alt, shade)

	var jitter := (_hash01(hx, hy) - 0.5) * 0.05
	col = col.lightened(jitter) if jitter > 0.0 else col.darkened(-jitter)

	if bool(s.get("water", false)):
		var depth := clampf((-float(s.get("elevation", 0.0)) - 0.20) / 0.5, 0.0, 1.0)
		col = col.lerp(dark, depth * 0.6)
	return col

func _draw_border(ox: int, oy: int, gx: int, gy: int, biome: String) -> void:
	# Solo en tierra firme; el agua tiene su propia orilla.
	if bool(gen.sample(float(gx), float(gy)).get("water", false)):
		return
	var dirs := [Vector2i(0, -1), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(1, 0)]
	for i in dirs.size():
		var d: Vector2i = dirs[i]
		var ns := gen.sample(float(gx + d.x), float(gy + d.y))
		if bool(ns.get("water", false)):
			# Franja húmeda en la tierra que toca el agua.
			var damp: Color = gen.info("water")["base"]
			damp.a = 0.3
			match i:
				0:
					draw_rect(Rect2(ox, oy, TILE, 2), damp)
				1:
					draw_rect(Rect2(ox, oy + TILE - 2, TILE, 2), damp)
				2:
					draw_rect(Rect2(ox, oy, 2, TILE), damp)
				3:
					draw_rect(Rect2(ox + TILE - 2, oy, 2, TILE), damp)
			continue
		var nb := String(ns.get("biome", "meadow"))
		if nb == biome:
			continue
		var ncol: Color = gen.info(nb)["base"]
		ncol.a = 0.32
		var h := _hash01(gx * 3 + i, gy * 5 - i)
		# Tres manchitas sobre el borde compartido, con posición variable.
		for k in 3:
			var t := (float(k) + 0.18 + h * 0.6) / 3.0
			var px := ox + int(t * float(TILE))
			var py := oy + int(t * float(TILE))
			match i:
				0:
					draw_rect(Rect2(px, oy, 3, 2), ncol)
				1:
					draw_rect(Rect2(px, oy + TILE - 2, 3, 2), ncol)
				2:
					draw_rect(Rect2(ox, py, 2, 3), ncol)
				3:
					draw_rect(Rect2(ox + TILE - 2, py, 2, 3), ncol)

func _draw_water(ox: int, oy: int, gx: int, gy: int, info: Dictionary, h: float) -> void:
	var accent: Color = info["accent"]
	var foam := accent.lightened(0.3)
	foam.a = 0.5
	var shallow := accent
	shallow.a = 0.16

	# Orilla irregular: banda de agua clara + espuma en tramos.
	if not gen.is_water_at(float(gx), float(gy - 1)):
		draw_rect(Rect2(ox, oy, TILE, 4), shallow)
		_foam_edge(ox, oy, true, h, foam)
	if not gen.is_water_at(float(gx), float(gy + 1)):
		draw_rect(Rect2(ox, oy + TILE - 4, TILE, 4), shallow)
		_foam_edge(ox, oy + TILE - 3, true, h + 0.31, foam)
	if not gen.is_water_at(float(gx - 1), float(gy)):
		draw_rect(Rect2(ox, oy, 4, TILE), shallow)
		_foam_edge(ox, oy, false, h + 0.63, foam)
	if not gen.is_water_at(float(gx + 1), float(gy)):
		draw_rect(Rect2(ox + TILE - 4, oy, 4, TILE), shallow)
		_foam_edge(ox + TILE - 3, oy, false, h + 0.17, foam)

	# Esquinas: pequeña mancha de espuma donde se juntan dos orillas.
	var north := not gen.is_water_at(float(gx), float(gy - 1))
	var south := not gen.is_water_at(float(gx), float(gy + 1))
	var west := not gen.is_water_at(float(gx - 1), float(gy))
	var east := not gen.is_water_at(float(gx + 1), float(gy))
	if north and west:
		draw_circle(Vector2(ox + 2, oy + 2), 2.0, foam)
	if north and east:
		draw_circle(Vector2(ox + TILE - 2, oy + 2), 2.0, foam)
	if south and west:
		draw_circle(Vector2(ox + 2, oy + TILE - 2), 2.0, foam)
	if south and east:
		draw_circle(Vector2(ox + TILE - 2, oy + TILE - 2), 2.0, foam)

	# Ondas suaves.
	if h > 0.82:
		var wave := accent
		wave.a = 0.4
		var wx := ox + 2 + int(h * 7.0)
		var wy := oy + 5 + int(h * 9.0) % 6
		draw_line(Vector2(wx, wy), Vector2(wx + 6, wy), wave, 1.0)
		draw_line(Vector2(wx + 1, wy + 3), Vector2(wx + 4, wy + 3), wave, 1.0)

func _foam_edge(x: int, y: int, horizontal: bool, h: float, color: Color) -> void:
	var a := int(h * 5.0)
	if horizontal:
		draw_rect(Rect2(x + a, y, 3, 1), color)
		draw_rect(Rect2(x + a + 6, y, 2, 1), Color(color, color.a * 0.6))
		draw_rect(Rect2(x + a + 11, y, 3, 1), color)
	else:
		draw_rect(Rect2(x, y + a, 1, 3), color)
		draw_rect(Rect2(x, y + a + 6, 1, 2), Color(color, color.a * 0.6))
		draw_rect(Rect2(x, y + a + 11, 1, 3), color)

func _draw_deco(ox: int, oy: int, gx: int, gy: int, biome: String, deco: String, info: Dictionary, h: float) -> void:
	var ground: Color = info["base"]
	var accent: Color = info["accent"]
	match deco:
		"flowers":
			if h > 0.52:
				var tuft := ground.lightened(0.28)
				var bx := ox + 3 + int(h * 9.0)
				var by := oy + 9 + int(h * 41.0) % 4
				draw_line(Vector2(bx, by + 4), Vector2(bx - 1, by - 1), tuft, 1.0)
				draw_line(Vector2(bx + 2, by + 4), Vector2(bx + 2, by), tuft, 1.0)
				if h > 0.78:
					draw_line(Vector2(bx + 4, by + 5), Vector2(bx + 5, by + 1), tuft.darkened(0.12), 1.0)
			if h > 0.90:
				var fx := ox + 4 + int(h * 8.0)
				var fy := oy + 4 + int(h * 29.0) % 7
				var petal := accent if h > 0.95 else accent.lerp(Color("#f2a7c3"), 0.5)
				draw_circle(Vector2(fx, fy), 1.6, petal)
				draw_circle(Vector2(fx, fy), 0.7, petal.lightened(0.5))
		"ferns":
			if h > 0.46:
				var fern := ground.lightened(0.22)
				var fx := ox + 3 + int(h * 9.0)
				var fy := oy + 7 + int(h * 37.0) % 6
				draw_line(Vector2(fx, fy + 5), Vector2(fx - 2, fy), fern, 1.0)
				draw_line(Vector2(fx + 1, fy + 5), Vector2(fx + 1, fy - 1), fern, 1.0)
				draw_line(Vector2(fx + 2, fy + 5), Vector2(fx + 4, fy + 1), fern, 1.0)
				if h > 0.8:
					draw_line(Vector2(fx + 4, fy + 6), Vector2(fx + 6, fy + 2), fern.darkened(0.15), 1.0)
			if h < 0.03:
				draw_circle(Vector2(ox + 5, oy + 10), 1.0, Color("#c9564f"))
		"leaves":
			if h > 0.54:
				var leaf := accent if h > 0.85 else accent.darkened(0.2)
				var lx := ox + 2 + int(h * 11.0)
				var ly := oy + 3 + int(h * 53.0) % 11
				draw_rect(Rect2(lx, ly, 2, 1), leaf)
				if h > 0.93:
					draw_rect(Rect2(lx + 2, ly + 1, 1, 1), leaf.darkened(0.2))
			if h < 0.02:
				draw_circle(Vector2(ox + 9, oy + 6), 1.2, accent.lightened(0.2))
		"petals":
			if h > 0.44:
				var p := accent if h > 0.8 else accent.darkened(0.1)
				var px := ox + 2 + int(h * 11.0)
				var py := oy + 2 + int(h * 47.0) % 12
				draw_rect(Rect2(px, py, 1, 1), p)
				if h > 0.9:
					draw_rect(Rect2(px + 2, py + 1, 1, 1), p.lightened(0.2))
			if h > 0.97:
				draw_circle(Vector2(ox + 6, oy + 8), 1.2, accent.lightened(0.3))
		"mushrooms":
			if h > 0.88:
				draw_circle(Vector2(ox + 6, oy + 9), 1.5, ground.darkened(0.2))
				draw_circle(Vector2(ox + 6, oy + 8), 1.0, accent)
			if h > 0.55 and h < 0.60:
				draw_line(Vector2(ox + 10, oy + 12), Vector2(ox + 10, oy + 5), ground.lightened(0.18), 1.0)
		"ripples":
			if h > 0.72:
				var sand := accent
				sand.a = 0.45
				var sy := oy + 4 + int(h * 9.0) % 9
				draw_line(Vector2(ox + 2, sy), Vector2(ox + 11, sy), sand, 1.0)
			if h < 0.03:
				draw_circle(Vector2(ox + 7, oy + 8), 1.0, accent.lightened(0.3))
		"snow":
			if h > 0.66:
				var cold := Color("#ffffff")
				cold.a = 0.7
				draw_circle(Vector2(ox + 3 + int(h * 9.0), oy + 4 + int(h * 31.0) % 9), 1.0, cold)
			if h < 0.04:
				var blue := Color("#9fd0e0")
				blue.a = 0.5
				draw_rect(Rect2(ox + 4, oy + 10, 5, 1), blue)
		"stones":
			if h > 0.74:
				draw_circle(Vector2(ox + 4 + int(h * 8.0), oy + 7 + int(h * 29.0) % 6), 1.3, ground.darkened(0.25))
			if h > 0.93:
				draw_rect(Rect2(ox + 9, oy + 4, 2, 1), accent)
		"crystals":
			if h > 0.55:
				var glow := accent
				glow.a = 0.55
				draw_circle(Vector2(ox + 3 + int(h * 9.0), oy + 4 + int(h * 37.0) % 9), 1.8, glow)
			if h > 0.90:
				var tip := ox + 8
				draw_line(Vector2(tip, oy + 12), Vector2(tip, oy + 5), accent, 1.0)
				draw_line(Vector2(tip, oy + 7), Vector2(tip - 2, oy + 4), accent.lightened(0.3), 1.0)
		"embers":
			if h > 0.62:
				var ember := accent
				ember.a = 0.75
				draw_circle(Vector2(ox + 3 + int(h * 9.0), oy + 4 + int(h * 41.0) % 9), 1.2, ember)
			if h > 0.55 and h < 0.58:
				draw_line(Vector2(ox + 2, oy + 11), Vector2(ox + 12, oy + 6), ground.darkened(0.3), 1.0)
		"shells":
			if h > 0.88:
				draw_circle(Vector2(ox + 4 + int(h * 8.0), oy + 8), 1.2, accent)
		"waves":
			pass
		_:
			if h > 0.86:
				var tuft := ground.lightened(0.25)
				draw_line(Vector2(ox + 6, oy + 12), Vector2(ox + 6, oy + 8), tuft, 1.0)

func _draw_height(ox: int, oy: int, gx: int, gy: int, height: int) -> void:
	if height <= 0:
		return
	# Tinte frío y piedra por altura: la montaña se separa de la pradera.
	draw_rect(Rect2(ox, oy, TILE, TILE), Color(0.60, 0.68, 0.76, 0.06))
	if height >= 2:
		# Las cotas altas se vuelven roca, aunque el bioma de base sea otro.
		var rock := Color(0.42, 0.42, 0.41, 0.20 + 0.09 * float(height - 2))
		draw_rect(Rect2(ox, oy, TILE, TILE), rock)
	if height >= 3 and _hash01(gx * 11, gy * 13) > 0.62:
		# Neveros sueltos en la cima.
		draw_circle(Vector2(ox + 4 + _hash01(gx, gy) * 8.0, oy + 4 + _hash01(gy, gx) * 8.0), 1.6, Color(0.93, 0.95, 0.97, 0.7))

	# Textura rocosa: motas grises que aumentan con la altura.
	if height >= 2 and _hash01(gx * 5, gy * 3) > 0.55:
		var speck := Color("#8d8f86")
		speck.a = 0.32 + 0.08 * float(height)
		var sx := ox + 2 + int(_hash01(gx, gy) * 11.0)
		var sy := oy + 2 + int(_hash01(gy, gx) * 11.0)
		draw_rect(Rect2(sx, sy, 2, 1), speck)
		if height >= 3 and _hash01(gx * 7, gy * 7) > 0.5:
			draw_circle(Vector2(ox + 4 + _hash01(gx, gy + 9) * 8.0, oy + 4 + _hash01(gy, gx + 9) * 8.0), 1.4, speck)

	var ramp := gen.is_ramp_at(float(gx), float(gy))
	var dirs := [
		[Vector2i(0, -1), Rect2(ox, oy, TILE, 4), Rect2(ox, oy, TILE, 1)],
		[Vector2i(0, 1), Rect2(ox, oy + TILE - 5, TILE, 5), Rect2(ox, oy + TILE - 1, TILE, 1)],
		[Vector2i(-1, 0), Rect2(ox, oy, 4, TILE), Rect2(ox, oy, 1, TILE)],
		[Vector2i(1, 0), Rect2(ox + TILE - 5, oy, 5, TILE), Rect2(ox + TILE - 1, oy, 1, TILE)],
	]
	for entry in dirs:
		var d: Vector2i = entry[0]
		var nh := gen.height_at(float(gx + d.x), float(gy + d.y))
		if nh >= height:
			continue
		if ramp:
			# Escalones de la rampa: líneas claras sobre la ladera.
			var step_col := Color(0.90, 0.86, 0.74, 0.6)
			if d.x == 0:
				for k in 3:
					var sy := oy + 4 + k * 4
					draw_line(Vector2(ox + 3, sy), Vector2(ox + TILE - 3, sy), step_col, 1.0)
				draw_rect(Rect2(ox + 2, oy + (0 if d.y > 0 else TILE - 2), TILE - 4, 2), Color(0.7, 0.62, 0.45, 0.5))
			else:
				for k in 3:
					var sx := ox + 4 + k * 4
					draw_line(Vector2(sx, oy + 3), Vector2(sx, oy + TILE - 3), step_col, 1.0)
				draw_rect(Rect2(ox + (0 if d.x > 0 else TILE - 2), oy + 2, 2, TILE - 4), Color(0.7, 0.62, 0.45, 0.5))
		else:
			# Acantilado: sombra profunda, roca y borde iluminado.
			var shadow: Rect2 = entry[1]
			var rim: Rect2 = entry[2]
			draw_rect(shadow, Color(0.05, 0.05, 0.06, 0.5))
			draw_rect(rim, Color(0.90, 0.88, 0.76, 0.5))
			# Grieta vertical en el frente del acantilado.
			if d.x == 0 and _hash01(gx * 3, gy * 3) > 0.4:
				var crack_x := ox + 4 + int(_hash01(gx, gy) * 8.0)
				draw_line(Vector2(crack_x, shadow.position.y + 1), Vector2(crack_x + 1, shadow.position.y + shadow.size.y - 1), Color(0.02, 0.02, 0.03, 0.55), 1.0)

func _build_cliff_bodies() -> void:
	if gen == null:
		return
	var body := StaticBody2D.new()
	body.name = "Cliffs"
	body.collision_layer = 2
	body.collision_mask = 0
	body.add_to_group("cliffs")

	for ty in TILES:
		for tx in TILES:
			var gx := coord.x * TILES + tx
			var gy := coord.y * TILES + ty
			var s := gen.sample(float(gx), float(gy))
			if bool(s.get("water", false)):
				continue
			var h := int(s.get("height", 0))
			if h <= 0 or gen.is_ramp_at(float(gx), float(gy)):
				continue
			var ox := tx * TILE
			var oy := ty * TILE
			var dirs := [
				[Vector2i(0, -1), Vector2(ox + TILE * 0.5, oy), Vector2(TILE, 2.0)],
				[Vector2i(0, 1), Vector2(ox + TILE * 0.5, oy + TILE), Vector2(TILE, 2.0)],
				[Vector2i(-1, 0), Vector2(ox, oy + TILE * 0.5), Vector2(2.0, TILE)],
				[Vector2i(1, 0), Vector2(ox + TILE, oy + TILE * 0.5), Vector2(2.0, TILE)],
			]
			for entry in dirs:
				var d: Vector2i = entry[0]
				if gen.height_at(float(gx + d.x), float(gy + d.y)) >= h:
					continue
				var shape := CollisionShape2D.new()
				var rect := RectangleShape2D.new()
				rect.size = entry[2]
				shape.shape = rect
				shape.position = entry[1]
				body.add_child(shape)

	if body.get_child_count() > 0:
		add_child(body)
	else:
		body.queue_free()

func _hash01(x: int, y: int) -> float:
	var s := seed_value_safe()
	var h := (x * 374761393 + y * 668265263 + s * 144269) & 0x7FFFFFFF
	h = (h ^ (h >> 13)) * 1274126177
	h = h & 0x7FFFFFFF
	h = h ^ (h >> 16)
	return float(h & 0xFFFF) / 65535.0

func seed_value_safe() -> int:
	return gen.seed_value if gen != null else 0
