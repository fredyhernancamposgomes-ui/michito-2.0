class_name Art
extends RefCounted
## Sprites placeholder generados por código (pixel art cozy).
## Cuando tengas arte real, reemplazá estas texturas por PNGs.

static var _cache: Dictionary = {}
static var _icon_cache: Dictionary = {}

## Pato protagonista. Dos frames de caminata; el resto de la animación
## (balanceo, salto y sombra) se hace por código en player.gd.
const DUCK_ROWS: Array[String] = [
	".......d........",
	"......dyd.......",
	".....dyyyd......",
	"....dyyyyyd.....",
	"....dyyeyyyd....",
	"....dyyyyyyood..",
	"...dyyyyyyyood..",
	"..dyyyyyyyyyd...",
	"..dyywwwwyyyd...",
	"..dyywwwwyyyd...",
	"..dyyyyyyyyyd...",
	"...dyyyyyyyd....",
	"....dyyyyyd.....",
	".....o...o......",
	"....oo...oo.....",
	"................",
]

static func make_duck(frame: int = 0) -> ImageTexture:
	var palette := {
		"d": Color("#2a2320"),
		"y": Color("#f2c94c"),
		"o": Color("#e8893a"),
		"e": Color("#2a2320"),
		"w": Color("#d9a53a"),
	}
	var rows: Array = DUCK_ROWS.duplicate()
	if frame == 1:
		rows[8] = "..dyyywwwwyyd..."
		rows[9] = "..dyywwwwyyyd..."
		rows[13] = ".....o.o........"
		rows[14] = "....oo..oo......"
	return _from_rows(rows, palette)

static func make_player() -> ImageTexture:
	return make_duck(0)

static func item_icon(id: String) -> Texture2D:
	if _icon_cache.has(id):
		return _icon_cache[id]
	var tex := _make_item_icon(id)
	_icon_cache[id] = tex
	return tex

static func ui_icon(kind: String) -> Texture2D:
	var key := "ui_" + kind
	if _icon_cache.has(key):
		return _icon_cache[key]
	var img := _img(20, 20)
	match kind:
		"bag":
			_fill(img, 4, 6, 12, 11, Color("#3a2a1c"))
			_fill(img, 5, 7, 10, 9, Color("#8a5a32"))
			_fill(img, 6, 7, 8, 3, Color("#a9713f"))
			_fill(img, 7, 4, 6, 3, Color("#6b452a"))
			_fill(img, 8, 10, 4, 3, Color("#c7a24a"))
			_fill(img, 9, 11, 2, 2, Color("#3a2a1c"))
		"craft":
			_fill(img, 4, 4, 10, 4, Color("#2a2320"))
			_fill(img, 5, 5, 8, 2, Color("#b8c4cc"))
			_fill(img, 9, 8, 3, 9, Color("#3a2a1c"))
			_fill(img, 10, 8, 1, 9, Color("#8a5a32"))
			_fill(img, 4, 4, 2, 2, Color("#d9e2e8"))
		"build":
			_fill(img, 4, 9, 12, 8, Color("#5a3a22"))
			_fill(img, 5, 10, 10, 6, Color("#8a5a32"))
			_triangle(img, 10, 3, 10, 8, Color("#c9564f"))
			_triangle(img, 10, 4, 9, 6, Color("#e2857a"))
			_fill(img, 8, 12, 4, 5, Color("#3a2a1c"))
			_fill(img, 13, 6, 2, 5, Color("#6b452a"))
		"hand":
			_fill(img, 6, 9, 3, 7, Color("#d9a06a"))
			_fill(img, 9, 7, 3, 9, Color("#e8b07a"))
			_fill(img, 12, 9, 3, 7, Color("#d9a06a"))
			_fill(img, 5, 7, 3, 4, Color("#e8b07a"))
			_fill(img, 6, 11, 8, 4, Color("#c98a56"))
			_fill(img, 6, 9, 2, 2, Color("#f0c9a0"))
		_:
			_fill(img, 4, 4, 12, 12, Color("#2a3a32"))
			_fill(img, 6, 6, 8, 8, Color("#cfe6b8"))
	var out := _to_texture(img)
	_icon_cache[key] = out
	return out

static func _make_item_icon(id: String) -> ImageTexture:
	var img := _img(20, 20)
	_fill(img, 2, 2, 16, 16, Color("#14201b"))
	_fill(img, 3, 3, 14, 14, Color("#24352d"))
	_fill(img, 3, 3, 14, 1, Color("#3c5246"))
	if id.is_empty():
		# Manos: tres dedos y palma.
		_fill(img, 6, 9, 3, 7, Color("#d9a06a"))
		_fill(img, 9, 7, 3, 9, Color("#e8b07a"))
		_fill(img, 12, 9, 3, 7, Color("#d9a06a"))
		_fill(img, 5, 7, 3, 4, Color("#e8b07a"))
		_fill(img, 6, 11, 8, 4, Color("#c98a56"))
		return _to_texture(img)

	var data := GameData.item(id)
	var col := Color(String(data.get("color", "#cccccc")))
	var kind := String(data.get("type", "material"))
	match kind:
		"tool":
			_fill(img, 9, 5, 2, 11, Color("#3a2a1c"))
			_fill(img, 10, 5, 1, 11, Color("#8a5a32"))
			_fill(img, 5, 4, 10, 4, col.darkened(0.25))
			_fill(img, 6, 5, 8, 2, col)
			_fill(img, 6, 5, 3, 1, col.lightened(0.35))
		"light":
			_ellipse(img, 10, 10, 5, 6, col.darkened(0.35))
			_ellipse(img, 10, 11, 3, 4, col)
			_ellipse(img, 9, 10, 1, 2, col.lightened(0.5))
			_fill(img, 9, 4, 2, 2, col.lightened(0.25))
		_:
			_fill(img, 4, 8, 6, 6, col.darkened(0.25))
			_fill(img, 9, 5, 7, 7, col)
			_fill(img, 5, 9, 4, 3, col.lightened(0.2))
			_fill(img, 10, 6, 4, 2, col.lightened(0.35))
			_fill(img, 11, 12, 4, 3, col.darkened(0.25))
	return _to_texture(img)

static func texture_for(kind: String) -> Texture2D:
	if _cache.has(kind):
		return _cache[kind]
	var tex: Texture2D
	match kind:
		"tree", "pine":
			tex = make_tree()
		"oak":
			tex = make_oak()
		"autumn_tree":
			tex = make_autumn_tree()
		"cherry_tree":
			tex = make_cherry_tree()
		"snow_pine":
			tex = make_snow_pine()
		"cactus":
			tex = make_cactus()
		"dead_tree":
			tex = make_dead_tree()
		"crystal":
			tex = make_crystal()
		"mushroom":
			tex = make_mushroom()
		"reed":
			tex = make_reed()
		"rock":
			tex = make_rock()
		"bush":
			tex = make_bush()
		"m_taladro":
			tex = make_machine("taladro")
		"m_horno":
			tex = make_machine("horno")
		"m_cofre":
			tex = make_machine("cofre")
		"e_bruto":
			tex = make_enemy("bruto")
		"e_jefe":
			tex = make_enemy("jefe")
		"e_topo_minero":
			tex = make_mole()
		"veta_hierro":
			tex = make_vein("hierro")
		"veta_cristal":
			tex = make_vein("cristal")
		"duck_0":
			tex = make_duck(0)
		"duck_1":
			tex = make_duck(1)
		_:
			tex = make_rock()
	_cache[kind] = tex
	return tex

static func make_tree() -> ImageTexture:
	var img := _img(24, 32)
	# Tronco
	_fill(img, 10, 20, 4, 12, Color("#3c2618"))
	_fill(img, 11, 20, 2, 12, Color("#6b452a"))
	# Capas de pino (de abajo hacia arriba)
	_tier(img, 12, 25, 13, 10, Color("#13291c"), Color("#2a5336"), Color("#3d7044"))
	_tier(img, 12, 20, 8, 9, Color("#173122"), Color("#316040"), Color("#488354"))
	_tier(img, 12, 15, 2, 8, Color("#1b3926"), Color("#376c48"), Color("#4f9059"))
	return _to_texture(img)

static func make_rock() -> ImageTexture:
	var img := _img(16, 12)
	_ellipse(img, 8, 8, 7, 4, Color("#2f3338"))
	_ellipse(img, 8, 7, 6, 3, Color("#5d646e"))
	_ellipse(img, 6, 6, 3, 2, Color("#8b939c"))
	_ellipse(img, 5, 5, 2, 1, Color("#aab1b9"))
	# musgo
	_fill(img, 10, 9, 3, 1, Color("#4f7a45"))
	return _to_texture(img)

static func make_bush() -> ImageTexture:
	var img := _img(16, 12)
	_ellipse(img, 5, 7, 4, 4, Color("#1f3f27"))
	_ellipse(img, 11, 7, 4, 4, Color("#1f3f27"))
	_ellipse(img, 8, 5, 4, 4, Color("#1f3f27"))
	_ellipse(img, 5, 6, 3, 3, Color("#3d7444"))
	_ellipse(img, 10, 6, 3, 3, Color("#356b3e"))
	_ellipse(img, 8, 4, 3, 3, Color("#4a8a4e"))
	_ellipse(img, 7, 4, 1, 1, Color("#6aa85f"))
	# frutos
	_ellipse(img, 4, 7, 1, 1, Color("#c9564f"))
	_ellipse(img, 11, 6, 1, 1, Color("#c9564f"))
	_ellipse(img, 8, 9, 1, 1, Color("#d16a5e"))
	return _to_texture(img)

static func make_round_tree(dark: Color, mid: Color, light: Color, fruit: Color) -> ImageTexture:
	var img := _img(28, 34)
	# Tronco
	_fill(img, 12, 22, 4, 12, Color("#3c2618"))
	_fill(img, 13, 22, 2, 12, Color("#6b452a"))
	_fill(img, 11, 31, 6, 2, Color("#2e1c12"))
	# Copa en capas
	_ellipse(img, 14, 18, 12, 9, dark)
	_ellipse(img, 8, 16, 6, 6, dark)
	_ellipse(img, 20, 16, 6, 6, dark)
	_ellipse(img, 14, 14, 11, 8, mid)
	_ellipse(img, 9, 13, 5, 5, mid)
	_ellipse(img, 19, 13, 5, 5, mid)
	_ellipse(img, 12, 10, 7, 5, light)
	_ellipse(img, 17, 11, 5, 4, light)
	_ellipse(img, 10, 9, 3, 2, light.lightened(0.14))
	if fruit.a > 0.0:
		var spots := [Vector2i(8, 14), Vector2i(18, 12), Vector2i(13, 17), Vector2i(21, 16), Vector2i(6, 18), Vector2i(16, 8)]
		for p in spots:
			_ellipse(img, p.x, p.y, 1, 1, fruit)
	return _to_texture(img)

static func make_oak() -> ImageTexture:
	return make_round_tree(Color("#1f3f27"), Color("#356b3e"), Color("#4f9059"), Color.TRANSPARENT)

static func make_autumn_tree() -> ImageTexture:
	return make_round_tree(Color("#5a2a1c"), Color("#a8542a"), Color("#d9853c"), Color("#f0b45a"))

static func make_cherry_tree() -> ImageTexture:
	return make_round_tree(Color("#7a3a5a"), Color("#c76a92"), Color("#f2a7c3"), Color("#ffe0ea"))

static func make_snow_pine() -> ImageTexture:
	var img := _img(24, 34)
	_fill(img, 10, 21, 4, 13, Color("#3c2618"))
	_fill(img, 11, 21, 2, 13, Color("#6b452a"))
	_tier(img, 12, 26, 14, 10, Color("#13291c"), Color("#2a5336"), Color("#3d7044"))
	_tier(img, 12, 21, 9, 9, Color("#173122"), Color("#316040"), Color("#488354"))
	_tier(img, 12, 16, 3, 8, Color("#1b3926"), Color("#376c48"), Color("#4f9059"))
	# Nieve en las puntas
	var snow := Color("#eef4f2")
	_triangle(img, 12, 2, 6, 3, snow)
	_triangle(img, 12, 8, 10, 2, snow)
	_triangle(img, 12, 14, 16, 2, snow)
	var soft := Color("#cfe0e8")
	_triangle(img, 12, 6, 8, 1, soft)
	_triangle(img, 12, 12, 14, 1, soft)
	return _to_texture(img)

static func make_cactus() -> ImageTexture:
	var img := _img(20, 32)
	var dark := Color("#1f4a2a")
	var mid := Color("#2f6b3a")
	var light := Color("#4f9452")
	# Cuerpo
	_fill(img, 8, 6, 5, 24, dark)
	_fill(img, 9, 6, 3, 24, mid)
	_fill(img, 9, 8, 1, 20, light)
	# Brazos
	_fill(img, 4, 13, 4, 3, dark)
	_fill(img, 4, 9, 3, 5, dark)
	_fill(img, 5, 13, 2, 1, mid)
	_fill(img, 5, 9, 1, 4, mid)
	_fill(img, 13, 17, 4, 3, dark)
	_fill(img, 14, 13, 3, 5, dark)
	_fill(img, 14, 17, 2, 1, mid)
	_fill(img, 15, 13, 1, 4, mid)
	# Espinas
	for y in range(8, 29, 4):
		_fill(img, 7, y, 1, 1, Color("#c9d26a"))
		_fill(img, 13, y + 2, 1, 1, Color("#c9d26a"))
	# Flor
	_ellipse(img, 10, 5, 2, 2, Color("#e86a8a"))
	_ellipse(img, 10, 5, 1, 1, Color("#ffd36a"))
	return _to_texture(img)

static func make_dead_tree() -> ImageTexture:
	var img := _img(26, 32)
	var dark := Color("#2a1c14")
	var mid := Color("#4a3222")
	var light := Color("#6b4a30")
	_fill(img, 11, 12, 4, 20, dark)
	_fill(img, 12, 12, 2, 20, mid)
	# Ramas
	draw_branch(img, 13, 15, 5, 8, dark, 2)
	draw_branch(img, 13, 18, 21, 10, dark, 2)
	draw_branch(img, 13, 12, 8, 4, mid, 1)
	draw_branch(img, 13, 13, 19, 5, mid, 1)
	_fill(img, 9, 10, 9, 2, light)
	return _to_texture(img)

static func draw_branch(img: Image, x0: int, y0: int, x1: int, y1: int, color: Color, width: int) -> void:
	var steps := maxi(absi(x1 - x0), absi(y1 - y0))
	if steps <= 0:
		return
	for i in range(steps + 1):
		var t := float(i) / float(steps)
		var x := int(round(lerpf(float(x0), float(x1), t)))
		var y := int(round(lerpf(float(y0), float(y1), t)))
		_fill(img, x, y, width, width, color)

static func make_crystal() -> ImageTexture:
	var img := _img(24, 30)
	var dark := Color("#2a2148")
	var mid := Color("#5d4f9c")
	var light := Color("#8fe3e8")
	var glow := Color("#b48cf2")
	# Halo
	_ellipse(img, 12, 18, 10, 7, Color(0.55, 0.89, 0.91, 0.12))
	_ellipse(img, 12, 17, 7, 5, Color(0.71, 0.55, 0.95, 0.12))
	# Base rocosa
	_ellipse(img, 12, 27, 8, 3, dark)
	# Cristales
	_triangle(img, 8, 8, 24, 4, dark)
	_triangle(img, 8, 10, 24, 3, mid)
	_triangle(img, 8, 12, 23, 1, light)
	_triangle(img, 15, 5, 25, 5, dark)
	_triangle(img, 15, 7, 25, 4, mid)
	_triangle(img, 15, 9, 24, 2, light)
	_triangle(img, 11, 2, 22, 3, glow)
	_triangle(img, 11, 4, 22, 2, light)
	# Brillos
	_fill(img, 7, 13, 1, 3, Color(1, 1, 1, 0.75))
	_fill(img, 16, 9, 1, 4, Color(1, 1, 1, 0.65))
	return _to_texture(img)

static func make_mushroom() -> ImageTexture:
	var img := _img(16, 16)
	_fill(img, 7, 9, 2, 5, Color("#e8dcc0"))
	_fill(img, 6, 8, 4, 1, Color("#c9b890"))
	_ellipse(img, 8, 6, 6, 4, Color("#8f2f3f"))
	_ellipse(img, 8, 5, 5, 3, Color("#c9455a"))
	_ellipse(img, 5, 5, 1, 1, Color("#f5e6d0"))
	_ellipse(img, 10, 4, 1, 1, Color("#f5e6d0"))
	_ellipse(img, 8, 7, 1, 1, Color("#f5e6d0"))
	return _to_texture(img)

static func make_reed() -> ImageTexture:
	var img := _img(16, 22)
	var dark := Color("#3d6b45")
	var light := Color("#6da05c")
	for x: int in [4, 7, 10, 12]:
		var top: int = 4 + (x % 5)
		_fill(img, x, top, 1, 18 - top + 4, dark)
		_fill(img, x + 1, top + 2, 1, 18 - top + 2, light)
	_fill(img, 3, 4, 2, 2, Color("#a8c97a"))
	_fill(img, 11, 7, 2, 2, Color("#a8c97a"))
	return _to_texture(img)

static func make_machine(kind: String) -> ImageTexture:
	var img := _img(20, 20)
	match kind:
		"taladro":
			# Base de madera y marco
			_fill(img, 3, 16, 14, 3, Color("#3c2618"))
			_fill(img, 4, 15, 12, 2, Color("#6b452a"))
			_fill(img, 5, 6, 2, 10, Color("#5a3a22"))
			_fill(img, 13, 6, 2, 10, Color("#5a3a22"))
			_fill(img, 5, 6, 10, 2, Color("#7a5230"))
			# Polea y taladro
			_ellipse(img, 10, 7, 3, 2, Color("#8b939c"))
			_ellipse(img, 10, 7, 1, 1, Color("#40484f"))
			_fill(img, 9, 8, 2, 6, Color("#9aa4ad"))
			_triangle(img, 10, 14, 18, 2, Color("#c7d0d8"))
			_fill(img, 7, 10, 6, 1, Color("#40484f"))
			# Detalle cálido
			_fill(img, 15, 12, 2, 2, Color("#e0a94a"))
		"horno":
			# Cuerpo de piedra
			_ellipse(img, 10, 13, 8, 6, Color("#55584f"))
			_ellipse(img, 10, 12, 7, 5, Color("#7d8a7a"))
			_ellipse(img, 10, 11, 5, 3, Color("#98a394"))
			# Boca y fuego
			_fill(img, 6, 13, 8, 4, Color("#2a1e1e"))
			_ellipse(img, 10, 15, 3, 2, Color("#ff7a3a"))
			_ellipse(img, 10, 15, 1, 1, Color("#ffd36a"))
			# Chimenea
			_fill(img, 13, 3, 3, 6, Color("#55584f"))
			_fill(img, 12, 3, 5, 1, Color("#7d8a7a"))
			# Ladrillos
			_fill(img, 4, 10, 2, 1, Color("#3f4a44"))
			_fill(img, 14, 9, 2, 1, Color("#3f4a44"))
		"cofre":
			# Caja
			_fill(img, 3, 9, 14, 8, Color("#5a3a22"))
			_fill(img, 4, 10, 12, 6, Color("#8a5a32"))
			# Tapa
			_fill(img, 3, 6, 14, 4, Color("#6b452a"))
			_fill(img, 4, 6, 12, 2, Color("#a9713f"))
			# Herrajes
			_fill(img, 3, 11, 14, 1, Color("#3a3028"))
			_fill(img, 8, 8, 4, 6, Color("#c7a24a"))
			_fill(img, 9, 10, 2, 2, Color("#3a3028"))
			_fill(img, 3, 14, 14, 1, Color("#3a3028"))
	return _to_texture(img)

static func make_enemy(kind: String) -> ImageTexture:
	if kind == "jefe":
		var big := _img(24, 24)
		_ellipse(big, 12, 15, 9, 8, Color("#3a1a24"))
		_ellipse(big, 12, 13, 8, 6, Color("#6a2a3a"))
		_ellipse(big, 8, 9, 3, 3, Color("#8a3a4a"))
		_ellipse(big, 16, 9, 3, 3, Color("#8a3a4a"))
		# Cuernos
		_triangle(big, 5, 2, 8, 2, Color("#e8dcc0"))
		_triangle(big, 19, 2, 8, 2, Color("#e8dcc0"))
		# Ojos
		_ellipse(big, 9, 12, 2, 1, Color("#ffd36a"))
		_ellipse(big, 15, 12, 2, 1, Color("#ffd36a"))
		_ellipse(big, 9, 12, 1, 1, Color("#2a1018"))
		_ellipse(big, 15, 12, 1, 1, Color("#2a1018"))
		# Boca y colmillos
		_fill(big, 10, 16, 4, 2, Color("#2a1018"))
		_fill(big, 10, 16, 1, 3, Color("#f0e6d0"))
		_fill(big, 13, 16, 1, 3, Color("#f0e6d0"))
		# Patas
		_fill(big, 5, 21, 4, 2, Color("#3a1a24"))
		_fill(big, 15, 21, 4, 2, Color("#3a1a24"))
		return _to_texture(big)

	var img := _img(16, 16)
	# Cuerpo
	_ellipse(img, 8, 10, 6, 5, Color("#3a2a32"))
	_ellipse(img, 8, 9, 5, 4, Color("#7a4a5a"))
	# Cabeza y ojos
	_ellipse(img, 8, 6, 4, 3, Color("#8a5a6a"))
	_ellipse(img, 6, 6, 1, 1, Color("#ffd36a"))
	_ellipse(img, 10, 6, 1, 1, Color("#ffd36a"))
	_ellipse(img, 6, 6, 1, 1, Color("#2a1018"))
	_ellipse(img, 10, 6, 1, 1, Color("#2a1018"))
	# Colmillos
	_fill(img, 6, 8, 1, 2, Color("#f0e6d0"))
	_fill(img, 9, 8, 1, 2, Color("#f0e6d0"))
	# Patas y garra
	_fill(img, 4, 14, 3, 2, Color("#3a2a32"))
	_fill(img, 9, 14, 3, 2, Color("#3a2a32"))
	_fill(img, 12, 10, 2, 1, Color("#e8dcc0"))
	return _to_texture(img)

## Veta de mineral incrustada en roca. Cambia el color de las pepitas.
static func make_vein(kind: String) -> ImageTexture:
	var img := _img(16, 16)
	_ellipse(img, 8, 11, 7, 4, Color("#2c2822"))
	_ellipse(img, 8, 10, 7, 5, Color("#5b564c"))
	_ellipse(img, 6, 8, 4, 3, Color("#6f6a5e"))
	_ellipse(img, 10, 11, 3, 2, Color("#4a463d"))
	var ore := Color("#b9c2cc") if kind == "hierro" else Color("#7fe3e8")
	var deep := Color("#7f8894") if kind == "hierro" else Color("#3fa6ad")
	for p in [Vector2i(5, 8), Vector2i(9, 9), Vector2i(7, 12), Vector2i(11, 7), Vector2i(4, 11)]:
		_fill(img, p.x, p.y, 2, 1, deep)
		_fill(img, p.x, p.y, 1, 1, ore)
	_fill(img, 8, 6, 1, 1, ore.lightened(0.4))
	return _to_texture(img)

## Topo minero: cuerpo rechoncho, garras y casco con linterna.
static func make_mole() -> ImageTexture:
	var img := _img(24, 24)
	# Cuerpo y panza
	_ellipse(img, 12, 15, 10, 7, Color("#3a2a22"))
	_ellipse(img, 12, 14, 8, 5, Color("#6b4a34"))
	_ellipse(img, 12, 16, 5, 3, Color("#8a6646"))
	# Cabeza
	_ellipse(img, 12, 9, 6, 5, Color("#5a3f2c"))
	_ellipse(img, 12, 10, 4, 3, Color("#7a583e"))
	# Hocico y nariz
	_ellipse(img, 12, 11, 2, 1, Color("#2a1c14"))
	_ellipse(img, 12, 11, 1, 1, Color("#e8a0a0"))
	# Ojos
	_ellipse(img, 9, 9, 1, 1, Color("#ffd36a"))
	_ellipse(img, 15, 9, 1, 1, Color("#ffd36a"))
	# Garras
	_fill(img, 2, 17, 4, 2, Color("#d8cfc0"))
	_fill(img, 18, 17, 4, 2, Color("#d8cfc0"))
	_fill(img, 3, 16, 1, 2, Color("#efe8da"))
	_fill(img, 19, 16, 1, 2, Color("#efe8da"))
	# Casco de minero y linterna
	_ellipse(img, 12, 5, 7, 3, Color("#c7a24a"))
	_ellipse(img, 12, 6, 7, 2, Color("#8a6a2a"))
	_fill(img, 4, 6, 16, 1, Color("#e0c064"))
	_ellipse(img, 12, 4, 2, 2, Color("#f5e6a0"))
	_ellipse(img, 12, 4, 1, 1, Color("#fffbe0"))
	# Patas
	_fill(img, 6, 22, 4, 2, Color("#3a2a22"))
	_fill(img, 14, 22, 4, 2, Color("#3a2a22"))
	return _to_texture(img)

static func make_light() -> Texture2D:
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.set_color(1, Color(1, 1, 1, 0))
	var t := GradientTexture2D.new()
	t.gradient = g
	t.width = 128
	t.height = 128
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(1.0, 0.5)
	return t

static func _from_rows(rows: Array, palette: Dictionary) -> ImageTexture:
	var h := rows.size()
	var w := String(rows[0]).length()
	var img := _img(w, h)
	for y in h:
		var row: String = rows[y]
		for x in w:
			var ch := row[x]
			if palette.has(ch):
				img.set_pixel(x, y, palette[ch])
	return _to_texture(img)

static func _img(w: int, h: int) -> Image:
	return Image.create(w, h, false, Image.FORMAT_RGBA8)

static func _to_texture(img: Image) -> ImageTexture:
	return ImageTexture.create_from_image(img)

static func _fill(img: Image, x: int, y: int, w: int, h: int, color: Color) -> void:
	img.fill_rect(Rect2i(x, y, w, h), color)

static func _ellipse(img: Image, cx: int, cy: int, rx: int, ry: int, color: Color) -> void:
	if rx <= 0 or ry <= 0:
		return
	for y in range(cy - ry, cy + ry + 1):
		for x in range(cx - rx, cx + rx + 1):
			var dx := float(x - cx) / float(rx)
			var dy := float(y - cy) / float(ry)
			if dx * dx + dy * dy <= 1.0 and x >= 0 and y >= 0 and x < img.get_width() and y < img.get_height():
				img.set_pixel(x, y, color)

static func _triangle(img: Image, cx: int, y0: int, y1: int, half: int, color: Color) -> void:
	if y1 <= y0:
		return
	for y in range(y0, y1 + 1):
		var t := float(y - y0) / float(y1 - y0)
		var hw := int(round(float(half) * t))
		img.fill_rect(Rect2i(cx - hw, y, hw * 2 + 1, 1), color)

static func _tier(img: Image, cx: int, base_y: int, apex_y: int, half: int, dark: Color, mid: Color, light: Color) -> void:
	_triangle(img, cx, apex_y - 1, base_y + 1, half + 1, dark)
	_triangle(img, cx, apex_y, base_y, half, mid)
	_triangle(img, cx - 1, apex_y + 3, base_y - 2, int(half * 0.5), light)
