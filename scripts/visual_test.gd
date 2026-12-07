extends Node2D
## Prototipo visual aislado (no toca el juego principal).
## Bosque 2.5D: pasto y agua con shader, pinos con sombra 2D, niebla, rayos
## de luz, viñeta, un michi caminando y ciclo día/noche.
##
## Correr: godot --path . scenes/visual_test.tscn -- --shot --time=0.42 --out=res://docs/visual_day.png
## Controles: WASD/flechas para mover al michi. 1 = día, 2 = noche.

const SCREEN := Vector2(1280.0, 720.0)
const CYCLE := 70.0

var time_of_day := 0.42
var frozen := false
var shot := false
var shot_frames := 0
var out_path := "res://docs/visual_shot.png"

var tint: CanvasModulate
var sun: DirectionalLight2D
var moon: DirectionalLight2D
var player: Sprite2D
var player_light: PointLight2D
var clock_label: Label
var fog_nodes: Array[Sprite2D] = []
var ray_nodes: Array[Sprite2D] = []
var ray_alpha: Array[float] = []

func _ready() -> void:
	get_window().content_scale_size = Vector2i(int(SCREEN.x), int(SCREEN.y))
	_parse_args()
	_build_ground()
	_build_river()
	_build_scenery()
	_build_player()
	_build_lighting()
	_build_atmosphere()
	_build_hud()
	_apply_time()
	if shot:
		shot_frames = 50
	set_process(true)

# ---------------------------------------------------------------- args

func _parse_args() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--time="):
			time_of_day = fposmod(float(a.substr(7)), 1.0)
		elif a.begins_with("--out="):
			out_path = a.substr(6)
		elif a == "--shot":
			shot = true
			frozen = true

# ---------------------------------------------------------------- terreno

func _build_ground() -> void:
	var img := Image.create(1, 1, false, Image.FORMAT_RGBA8)
	img.fill(Color.WHITE)
	var g := Sprite2D.new()
	g.name = "Ground"
	g.texture = ImageTexture.create_from_image(img)
	g.centered = true
	g.position = SCREEN * 0.5
	g.scale = SCREEN
	g.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	g.z_index = -100
	g.material = _ground_material()
	add_child(g)

func _ground_material() -> ShaderMaterial:
	var m := ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = """
shader_type canvas_item;
render_mode blend_mix, unshaded;
uniform sampler2D n1 : repeat_enable, filter_linear;
uniform sampler2D n2 : repeat_enable, filter_linear;
uniform float world_scale = 5.0;

void fragment() {
	vec2 uv = UV;
	float a = texture(n1, uv * world_scale).r;
	float b = texture(n2, uv * world_scale * 2.7 + vec2(0.31, 0.67)).r;
	float fine = texture(n1, uv * world_scale * 9.0 + TIME * 0.0).r;
	vec3 dark = vec3(0.115, 0.190, 0.110);
	vec3 mid  = vec3(0.200, 0.330, 0.160);
	vec3 lite = vec3(0.340, 0.470, 0.220);
	float g = a * 0.62 + b * 0.38;
	vec3 col = mix(dark, mid, smoothstep(0.24, 0.54, g));
	col = mix(col, lite, smoothstep(0.56, 0.82, g));
	col += (fine - 0.5) * 0.045;
	// tierra cálida en parches
	float dirt = smoothstep(0.74, 0.9, b);
	col = mix(col, vec3(0.42, 0.31, 0.18), dirt * 0.25);
	COLOR = vec4(col, 1.0);
}
"""
	m.shader = sh
	m.set_shader_parameter("n1", _noise_tex(11, 0.020, 4))
	m.set_shader_parameter("n2", _noise_tex(27, 0.045, 3))
	return m

func _noise_tex(seed_value: int, freq: float, octaves: int) -> NoiseTexture2D:
	var n := FastNoiseLite.new()
	n.seed = seed_value
	n.frequency = freq
	n.fractal_octaves = octaves
	var t := NoiseTexture2D.new()
	t.width = 512
	t.height = 512
	t.seamless = true
	t.generate_mipmaps = true
	t.noise = n
	return t

# ---------------------------------------------------------------- río

func _river_center() -> Array[Vector2]:
	var center: Array[Vector2] = []
	var steps := 26
	for i in range(steps + 1):
		var t := float(i) / float(steps)
		var x := -60.0 + t * (SCREEN.x + 120.0)
		var y := 430.0 + sin(t * TAU * 1.05 + 0.6) * 60.0 + t * 90.0
		center.append(Vector2(x, y))
	return center

func _band_polygon(center: Array[Vector2], half_width: float) -> PackedVector2Array:
	var top: Array[Vector2] = []
	var bot: Array[Vector2] = []
	for i in range(center.size()):
		var prev := center[maxi(0, i - 1)]
		var next := center[mini(center.size() - 1, i + 1)]
		var tangent := (next - prev).normalized()
		var normal := Vector2(-tangent.y, tangent.x) * half_width
		top.append(center[i] + normal)
		bot.append(center[i] - normal)
	var poly := PackedVector2Array()
	for p in top:
		poly.append(p)
	for i in range(bot.size() - 1, -1, -1):
		poly.append(bot[i])
	return poly

func _build_river() -> void:
	var center := _river_center()

	# Orilla (banda más ancha y detrás del agua).
	var bank := Polygon2D.new()
	bank.name = "Bank"
	bank.polygon = _band_polygon(center, 78.0)
	bank.antialiased = true
	bank.z_index = -56
	bank.color = Color(0.30, 0.33, 0.20, 0.65)
	add_child(bank)

	var river := Polygon2D.new()
	river.name = "River"
	river.polygon = _band_polygon(center, 58.0)
	river.antialiased = true
	river.z_index = -50
	river.material = _water_material()
	add_child(river)

func _water_material() -> ShaderMaterial:
	var m := ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = """
shader_type canvas_item;
render_mode blend_mix, unshaded;
uniform sampler2D rip : repeat_enable, filter_linear;

void fragment() {
	vec2 p = FRAGCOORD.xy * 0.003;
	float a = texture(rip, p + vec2(TIME * 0.018, TIME * 0.025)).r;
	float b = texture(rip, p * 1.7 - vec2(TIME * 0.024, -TIME * 0.014)).r;
	float w = a * 0.6 + b * 0.4;
	vec3 deep = vec3(0.05, 0.17, 0.21);
	vec3 shal = vec3(0.13, 0.33, 0.35);
	vec3 col = mix(deep, shal, smoothstep(0.18, 0.78, w));
	float spark = smoothstep(0.90, 0.99, a * b * 1.7);
	col += spark * 0.20;
	COLOR = vec4(col, 0.94);
}
"""
	m.shader = sh
	var rip := _noise_tex(99, 0.02, 3)
	m.set_shader_parameter("rip", rip)
	return m

# ---------------------------------------------------------------- escenario

func _build_scenery() -> void:
	var world := Node2D.new()
	world.name = "Scenery"
	world.y_sort_enabled = true
	add_child(world)

	var pine := _make_pine()
	var rock := _make_rock()
	var mine := _make_mine()

	var trees := [
		Vector2(120, 250), Vector2(70, 560), Vector2(320, 160),
		Vector2(1170, 210), Vector2(1120, 520), Vector2(980, 150),
		Vector2(790, 120), Vector2(540, 120), Vector2(1210, 640),
	]
	for i in range(trees.size()):
		var t := _sprite(pine, trees[i], 1.55 + float(i % 3) * 0.18)
		t.name = "Pine%d" % i
		_add_occluder(t, PackedVector2Array([
			Vector2(-11, -8), Vector2(11, -8), Vector2(14, -70), Vector2(-14, -70)
		]))
		world.add_child(t)

	var rocks := [Vector2(240, 470), Vector2(1040, 420), Vector2(870, 300), Vector2(410, 600)]
	for i in range(rocks.size()):
		var r := _sprite(rock, rocks[i], 1.2 + float(i % 2) * 0.3)
		r.name = "Rock%d" % i
		world.add_child(r)

	var m := _sprite(mine, Vector2(150, 380), 1.3)
	m.name = "Mine"
	world.add_child(m)

	# Arbolitos de fondo (sin colisión, más oscuros).
	for i in range(6):
		var bg := _sprite(pine, Vector2(40.0 + i * 230.0, 90.0), 1.1)
		bg.modulate = Color(0.55, 0.62, 0.58)
		bg.z_index = -30
		add_child(bg)

func _sprite(tex: Texture2D, base: Vector2, scl: float) -> Sprite2D:
	var s := Sprite2D.new()
	s.texture = tex
	s.centered = false
	s.offset = Vector2(-tex.get_width() * 0.5, -tex.get_height())
	s.position = base
	s.scale = Vector2(scl, scl)
	s.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	return s

func _add_occluder(node: Sprite2D, points: PackedVector2Array) -> void:
	var occ := LightOccluder2D.new()
	var poly := OccluderPolygon2D.new()
	poly.polygon = points
	poly.closed = true
	occ.occluder = poly
	node.add_child(occ)

# ---------------------------------------------------------------- jugador

func _build_player() -> void:
	var world := get_node_or_null("Scenery") as Node2D
	if world == null:
		world = self
	var shadow := Sprite2D.new()
	shadow.texture = _make_soft_shadow(70, 26)
	shadow.centered = false
	shadow.offset = Vector2(-35, -13)
	shadow.position = Vector2(660, 585)
	shadow.modulate = Color(0, 0, 0, 0.35)
	shadow.name = "MichiShadow"
	world.add_child(shadow)

	player = Sprite2D.new()
	player.name = "Michi"
	player.texture = _make_michi()
	player.centered = false
	player.offset = Vector2(-45, -92)
	player.position = Vector2(660, 585)
	player.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	world.add_child(player)

func _process(delta: float) -> void:
	if shot:
		shot_frames -= 1
		if shot_frames <= 0:
			_take_shot()
			return

	if not frozen:
		time_of_day = fposmod(time_of_day + delta / CYCLE, 1.0)
	_apply_time()

	if player != null and not shot:
		var dir := Vector2.ZERO
		if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
			dir.x -= 1
		if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
			dir.x += 1
		if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
			dir.y -= 1
		if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
			dir.y += 1
		if dir != Vector2.ZERO:
			player.position += dir.normalized() * 190.0 * delta
			player.position.x = clampf(player.position.x, 60.0, SCREEN.x - 60.0)
			player.position.y = clampf(player.position.y, 120.0, SCREEN.y - 40.0)
		var sh := get_node_or_null("Scenery/MichiShadow") as Sprite2D
		if sh != null:
			sh.position = player.position
		if Input.is_key_pressed(KEY_1):
			time_of_day = 0.42
		if Input.is_key_pressed(KEY_2):
			time_of_day = 0.88

	# Niebla a la deriva.
	for i in range(fog_nodes.size()):
		var f := fog_nodes[i]
		f.position.x += (6.0 + float(i % 3) * 4.0) * delta
		if f.position.x > SCREEN.x + 300.0:
			f.position.x = -300.0

func _take_shot() -> void:
	var img := get_viewport().get_texture().get_image()
	var err := img.save_png(out_path)
	if err != OK:
		push_error("No se pudo guardar %s (err %d)" % [out_path, err])
	else:
		print("SHOT saved: ", out_path, " time=", time_of_day)
	get_tree().quit()

# ---------------------------------------------------------------- luz / día-noche

func _build_lighting() -> void:
	tint = CanvasModulate.new()
	tint.name = "Tint"
	add_child(tint)

	sun = DirectionalLight2D.new()
	sun.name = "Sun"
	sun.shadow_enabled = true
	sun.shadow_filter = Light2D.SHADOW_FILTER_PCF5
	sun.shadow_color = Color(0.05, 0.08, 0.12, 0.55)
	sun.rotation_degrees = -38.0
	sun.height = 200.0
	add_child(sun)

	moon = DirectionalLight2D.new()
	moon.name = "Moon"
	moon.shadow_enabled = true
	moon.shadow_color = Color(0.02, 0.03, 0.08, 0.5)
	moon.rotation_degrees = -150.0
	moon.height = 200.0
	add_child(moon)

	player_light = PointLight2D.new()
	player_light.name = "PlayerLight"
	player_light.texture = Art.make_light()
	player_light.texture_scale = 2.6
	player_light.color = Color(1.0, 0.82, 0.55)
	player_light.energy = 0.0
	player.add_child(player_light)
	player_light.position = Vector2(3, -48)

func _apply_time() -> void:
	var t := time_of_day
	var day := clampf(sin((t - 0.25) * TAU) * 0.5 + 0.5, 0.0, 1.0)

	var night := Color(0.10, 0.12, 0.26)
	var dawn := Color(0.55, 0.43, 0.47)
	var noon := Color(1.0, 0.99, 0.94)
	var dusk := Color(0.72, 0.45, 0.38)
	var col: Color
	if t < 0.22:
		col = night
	elif t < 0.32:
		col = night.lerp(dawn, (t - 0.22) / 0.10)
	elif t < 0.42:
		col = dawn.lerp(noon, (t - 0.32) / 0.10)
	elif t < 0.62:
		col = noon
	elif t < 0.74:
		col = noon.lerp(dusk, (t - 0.62) / 0.12)
	elif t < 0.84:
		col = dusk.lerp(night, (t - 0.74) / 0.10)
	else:
		col = night
	tint.color = col

	sun.energy = 0.06 + day * 1.05
	sun.color = Color(1.0, 0.95, 0.82).lerp(Color(0.7, 0.78, 1.0), 1.0 - day)
	moon.energy = (1.0 - day) * 0.22
	moon.color = Color(0.55, 0.65, 1.0)
	player_light.energy = (1.0 - day) * 1.7

	for i in range(ray_nodes.size()):
		ray_nodes[i].modulate.a = ray_alpha[i] * clampf(day * 1.5, 0.0, 1.0)

	if clock_label != null:
		var total := int(t * 24.0 * 60.0)
		var hh := (total / 60) % 24
		var mm := total % 60
		clock_label.text = "Bosque de prueba  ·  %02d:%02d  ·  %s" % [
			hh, mm, "noche" if (t < 0.27 or t >= 0.83) else "día"
		]

func _build_atmosphere() -> void:
	# Rayos de luz aditivos.
	var ray_tex := _make_ray_texture()
	var rays := [
		[Vector2(300, -40), -32.0, 1.4, 0.55],
		[Vector2(760, -60), -26.0, 1.7, 0.45],
		[Vector2(1040, -40), -34.0, 1.2, 0.40],
	]
	for r in rays:
		var s := Sprite2D.new()
		s.texture = ray_tex
		s.centered = false
		s.position = r[0]
		s.rotation_degrees = r[1]
		s.scale = Vector2(r[2], 1.0)
		s.modulate = Color(1.0, 0.94, 0.72, r[3])
		s.z_index = 40
		var mat := CanvasItemMaterial.new()
		mat.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
		s.material = mat
		s.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
		add_child(s)
		ray_nodes.append(s)
		ray_alpha.append(r[3])

	# Niebla: blobs suaves a la deriva.
	var fog_tex := _make_soft_shadow(360, 360)
	for i in range(7):
		var f := Sprite2D.new()
		f.texture = fog_tex
		f.centered = true
		f.position = Vector2(randf_range(0, SCREEN.x), randf_range(120, SCREEN.y))
		f.scale = Vector2(randf_range(1.6, 2.8), randf_range(0.8, 1.3))
		f.modulate = Color(0.75, 0.82, 0.80, 0.10)
		f.z_index = 45
		f.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
		add_child(f)
		fog_nodes.append(f)

	# Viñeta.
	var layer := CanvasLayer.new()
	layer.layer = 10
	add_child(layer)
	var vig := TextureRect.new()
	vig.texture = _make_vignette()
	vig.set_anchors_preset(Control.PRESET_FULL_RECT)
	vig.stretch_mode = TextureRect.STRETCH_SCALE
	vig.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(vig)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 20
	add_child(layer)
	clock_label = Label.new()
	clock_label.position = Vector2(24, 18)
	clock_label.add_theme_font_size_override("font_size", 20)
	clock_label.add_theme_color_override("font_color", Color(1, 1, 1, 0.9))
	clock_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	clock_label.add_theme_constant_override("outline_size", 4)
	layer.add_child(clock_label)

	var hint := Label.new()
	hint.text = "WASD mover  ·  1 día  ·  2 noche"
	hint.position = Vector2(24, 46)
	hint.add_theme_font_size_override("font_size", 14)
	hint.add_theme_color_override("font_color", Color(1, 1, 1, 0.6))
	hint.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	hint.add_theme_constant_override("outline_size", 3)
	layer.add_child(hint)

# ---------------------------------------------------------------- arte procedural

func _blend(img: Image, x: int, y: int, c: Color) -> void:
	if x < 0 or y < 0 or x >= img.get_width() or y >= img.get_height():
		return
	if c.a >= 0.999:
		img.set_pixel(x, y, c)
		return
	var d := img.get_pixel(x, y)
	var oa := c.a + d.a * (1.0 - c.a)
	if oa <= 0.0001:
		img.set_pixel(x, y, Color(0, 0, 0, 0))
		return
	var rgb := (Vector3(c.r, c.g, c.b) * c.a + Vector3(d.r, d.g, d.b) * d.a * (1.0 - c.a)) / oa
	img.set_pixel(x, y, Color(rgb.x, rgb.y, rgb.z, oa))

func _soft_ellipse(img: Image, cx: float, cy: float, rx: float, ry: float, color: Color, softness: float = 2.5) -> void:
	var minr := minf(rx, ry)
	var x0 := int(floor(cx - rx - softness))
	var x1 := int(ceil(cx + rx + softness))
	var y0 := int(floor(cy - ry - softness))
	var y1 := int(ceil(cy + ry + softness))
	for y in range(y0, y1 + 1):
		for x in range(x0, x1 + 1):
			var dx := (float(x) - cx) / rx
			var dy := (float(y) - cy) / ry
			var d := sqrt(dx * dx + dy * dy)
			var a := clampf((1.0 - d) * minr / softness, 0.0, 1.0)
			if a <= 0.001:
				continue
			_blend(img, x, y, Color(color.r, color.g, color.b, color.a * a))

func _soft_rect(img: Image, x0: int, y0: int, w: int, h: int, color: Color) -> void:
	for y in range(y0, y0 + h):
		for x in range(x0, x0 + w):
			_blend(img, x, y, color)

func _make_pine() -> ImageTexture:
	var w := 132
	var h := 176
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var base := Vector2(w * 0.5, h - 6)
	# Sombra de contacto.
	_soft_ellipse(img, base.x, base.y, 26, 8, Color(0.02, 0.05, 0.03, 0.35), 3.0)
	# Tronco.
	_soft_rect(img, int(base.x) - 5, int(base.y) - 46, 10, 48, Color(0.32, 0.20, 0.12, 1.0))
	_soft_rect(img, int(base.x) - 3, int(base.y) - 46, 4, 48, Color(0.45, 0.29, 0.17, 1.0))
	# Capas de follaje (de abajo hacia arriba).
	var layers := 7
	for i in range(layers):
		var t := float(i) / float(layers - 1)
		var cy := base.y - 40.0 - t * 108.0
		var rx := lerpf(56.0, 12.0, t)
		var ry := lerpf(26.0, 12.0, t)
		var dark := Color(0.06, 0.17, 0.10).lerp(Color(0.09, 0.24, 0.14), t)
		var mid := Color(0.10, 0.27, 0.16).lerp(Color(0.16, 0.38, 0.22), t)
		_soft_ellipse(img, base.x, cy, rx, ry, dark, 2.2)
		_soft_ellipse(img, base.x - rx * 0.10, cy - ry * 0.20, rx * 0.82, ry * 0.78, mid, 2.0)
		_soft_ellipse(img, base.x - rx * 0.28, cy - ry * 0.45, rx * 0.40, ry * 0.46,
			Color(0.24, 0.44, 0.26, 0.9), 2.0)
	# Reflejo de luz lateral.
	_soft_ellipse(img, base.x + 14, base.y - 84, 18, 40, Color(0.34, 0.50, 0.30, 0.28), 3.0)
	return ImageTexture.create_from_image(img)

func _make_rock() -> ImageTexture:
	var img := Image.create(96, 72, false, Image.FORMAT_RGBA8)
	_soft_ellipse(img, 48, 56, 34, 12, Color(0.02, 0.04, 0.03, 0.35), 3.0)
	_soft_ellipse(img, 48, 44, 34, 24, Color(0.16, 0.17, 0.18), 2.5)
	_soft_ellipse(img, 44, 38, 30, 20, Color(0.30, 0.32, 0.33), 2.5)
	_soft_ellipse(img, 36, 31, 17, 10, Color(0.42, 0.44, 0.44), 2.2)
	_soft_ellipse(img, 62, 50, 14, 7, Color(0.24, 0.30, 0.24, 0.85), 2.0)
	_soft_ellipse(img, 22, 48, 8, 5, Color(0.28, 0.36, 0.26, 0.7), 1.8)
	return ImageTexture.create_from_image(img)

func _make_mine() -> ImageTexture:
	var img := Image.create(170, 170, false, Image.FORMAT_RGBA8)
	# Sombra de contacto.
	_soft_ellipse(img, 85, 150, 72, 20, Color(0.02, 0.04, 0.03, 0.4), 3.0)
	# Montículo de roca (más oscuro y grande).
	_soft_ellipse(img, 85, 128, 72, 50, Color(0.14, 0.15, 0.14), 2.5)
	_soft_ellipse(img, 78, 116, 64, 42, Color(0.26, 0.26, 0.23), 2.5)
	_soft_ellipse(img, 66, 96, 34, 24, Color(0.35, 0.34, 0.29), 2.5)
	_soft_ellipse(img, 110, 108, 20, 14, Color(0.32, 0.35, 0.27, 0.8), 2.2)
	# Entrada: arco oscuro.
	_soft_rect(img, 56, 88, 58, 52, Color(0.04, 0.04, 0.05, 1.0))
	_soft_ellipse(img, 85, 88, 29, 22, Color(0.04, 0.04, 0.05, 1.0), 2.0)
	# Marco de madera.
	_soft_rect(img, 48, 80, 9, 62, Color(0.30, 0.18, 0.10, 1.0))
	_soft_rect(img, 113, 80, 9, 62, Color(0.30, 0.18, 0.10, 1.0))
	_soft_rect(img, 48, 76, 74, 10, Color(0.37, 0.23, 0.13, 1.0))
	_soft_rect(img, 55, 74, 60, 4, Color(0.46, 0.30, 0.17, 1.0))
	# Farolito cálido.
	_soft_ellipse(img, 124, 112, 9, 11, Color(1.0, 0.68, 0.28, 0.85), 2.0)
	_soft_ellipse(img, 124, 112, 4, 5, Color(1.0, 0.90, 0.55, 1.0), 1.5)
	return ImageTexture.create_from_image(img)

func _make_michi() -> ImageTexture:
	var img := Image.create(96, 100, false, Image.FORMAT_RGBA8)
	var orange := Color(0.92, 0.62, 0.25)
	var orange_d := Color(0.75, 0.46, 0.16)
	var cream := Color(0.97, 0.88, 0.70)
	# Cola.
	_soft_ellipse(img, 30, 70, 9, 14, orange, 2.0)
	_soft_ellipse(img, 24, 80, 7, 12, orange_d, 2.0)
	_soft_ellipse(img, 21, 88, 6, 9, orange, 2.0)
	# Cuerpo.
	_soft_ellipse(img, 52, 66, 22, 20, orange, 2.2)
	_soft_ellipse(img, 52, 72, 16, 14, cream, 2.2)
	# Rayas.
	_soft_ellipse(img, 44, 58, 3, 10, orange_d, 1.6)
	_soft_ellipse(img, 54, 56, 3, 11, orange_d, 1.6)
	_soft_ellipse(img, 64, 60, 3, 9, orange_d, 1.6)
	# Cabeza.
	_soft_ellipse(img, 52, 36, 20, 19, orange, 2.2)
	# Orejas.
	_soft_ellipse(img, 38, 20, 8, 11, orange, 2.0)
	_soft_ellipse(img, 66, 20, 8, 11, orange, 2.0)
	_soft_ellipse(img, 38, 22, 4, 6, Color(0.95, 0.70, 0.62), 1.5)
	_soft_ellipse(img, 66, 22, 4, 6, Color(0.95, 0.70, 0.62), 1.5)
	# Ojos.
	_soft_ellipse(img, 45, 34, 4, 5, Color(0.10, 0.09, 0.08), 1.4)
	_soft_ellipse(img, 59, 34, 4, 5, Color(0.10, 0.09, 0.08), 1.4)
	_soft_ellipse(img, 46, 33, 1.4, 1.8, Color(1, 1, 1, 0.95), 0.8)
	_soft_ellipse(img, 60, 33, 1.4, 1.8, Color(1, 1, 1, 0.95), 0.8)
	# Nariz y boca.
	_soft_ellipse(img, 52, 41, 2.2, 1.6, Color(0.92, 0.55, 0.55), 1.0)
	# Bigotes.
	_soft_rect(img, 30, 40, 12, 1, Color(1, 1, 1, 0.5))
	_soft_rect(img, 62, 40, 12, 1, Color(1, 1, 1, 0.5))
	return ImageTexture.create_from_image(img)

func _make_soft_shadow(w: int, h: int) -> ImageTexture:
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	_soft_ellipse(img, w * 0.5, h * 0.5, w * 0.46, h * 0.42, Color(1, 1, 1, 1), 4.0)
	return ImageTexture.create_from_image(img)

func _make_ray_texture() -> ImageTexture:
	var w := 220
	var h := 520
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	for y in range(h):
		var t := float(y) / float(h - 1)
		var alpha := sin(t * PI) * 0.9
		var half := int(lerpf(24.0, 90.0, t))
		for x in range(w / 2 - half, w / 2 + half):
			if x < 0 or x >= w:
				continue
			var edge := 1.0 - absf(float(x) - w * 0.5) / float(half)
			_blend(img, x, y, Color(1, 1, 1, alpha * edge * 0.6))
	return ImageTexture.create_from_image(img)

func _make_vignette() -> Texture2D:
	var g := Gradient.new()
	g.set_color(0, Color(0, 0, 0, 0))
	g.set_color(1, Color(0.02, 0.03, 0.06, 0.55))
	g.add_point(0.55, Color(0, 0, 0, 0))
	g.add_point(0.8, Color(0.01, 0.02, 0.04, 0.18))
	var t := GradientTexture2D.new()
	t.gradient = g
	t.width = 512
	t.height = 512
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(1.0, 0.5)
	return t
