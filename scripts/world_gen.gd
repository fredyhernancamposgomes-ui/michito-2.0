class_name WorldGen
extends RefCounted
## Generador determinista del mundo: clima, biomas, agua y paletas.
## La misma semilla produce siempre el mismo mundo.
## Inspirado en la idea de biomas por capas de ruido de Core Keeper / Necesse,
## pero escrito desde cero para Taller Salvaje.

var seed_value: int = 0

var elevation := FastNoiseLite.new()
var temperature := FastNoiseLite.new()
var humidity := FastNoiseLite.new()
var detail := FastNoiseLite.new()
var magic := FastNoiseLite.new()
var river := FastNoiseLite.new()
var mountain := FastNoiseLite.new()
var slope := FastNoiseLite.new()

var palette: Dictionary = {}

func _init(world_seed: int = 0) -> void:
	palette = _build_palette()
	setup(world_seed)

func setup(world_seed: int) -> void:
	seed_value = world_seed
	_configure(elevation, world_seed + 11, 0.011, 4, 0.5, 0.5)
	_configure(temperature, world_seed + 23, 0.006, 3, 0.5, 0.5)
	_configure(humidity, world_seed + 37, 0.008, 3, 0.5, 0.5)
	_configure(detail, world_seed + 53, 0.085, 2, 0.5, 0.5)
	_configure(magic, world_seed + 71, 0.020, 2, 0.55, 0.55)
	_configure(river, world_seed + 97, 0.004, 2, 0.5, 0.5)
	_configure(mountain, world_seed + 131, 0.007, 3, 0.5, 0.5)
	_configure(slope, world_seed + 149, 0.020, 2, 0.5, 0.5)

func _configure(n: FastNoiseLite, s: int, freq: float, octaves: int, lacunarity: float, gain: float) -> void:
	n.seed = s
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = freq
	n.fractal_type = FastNoiseLite.FRACTAL_FBM
	n.fractal_octaves = octaves
	n.fractal_lacunarity = lacunarity
	n.fractal_gain = gain

## Devuelve toda la información de un tile: bioma, agua, elevación y climas.
func sample(gx: float, gy: float) -> Dictionary:
	var e := elevation.get_noise_2d(gx, gy)
	var t := temperature.get_noise_2d(gx, gy)
	var h := humidity.get_noise_2d(gx, gy)
	var d := detail.get_noise_2d(gx, gy)
	var m := magic.get_noise_2d(gx, gy)
	var r := absf(river.get_noise_2d(gx, gy))

	# Zona segura de aparición: siempre pradera transitable.
	if Vector2(gx, gy).length() < 7.0:
		return _result("meadow", false, 0.2, t, h, d, m, 0)

	# Océano, lagos y ríos.
	var is_water := e < -0.24 or (r < 0.028 and e < 0.24)
	if is_water:
		var deep := e < -0.42 or r < 0.010
		return _result("deep_water" if deep else "water", true, e, t, h, d, m, 0)

	# Playa: franja entre agua y tierra.
	if e < -0.16:
		return _result("beach", false, e, t, h, d, m, 0)

	var cold := t - e * 0.20
	var biome := "meadow"
	if cold < -0.36:
		biome = "snow"
	elif e > 0.42:
		biome = "highland"
	elif m > 0.55 and h > 0.02:
		biome = "crystal"
	elif cold > 0.30 and h < 0.05:
		biome = "desert"
	elif h > 0.40 and cold > -0.15:
		biome = "swamp"
	elif m > 0.44 and m < 0.54 and h > 0.10:
		biome = "cherry"
	elif cold > 0.10 and h > -0.05:
		biome = "autumn"
	elif h > 0.16:
		biome = "forest"
	if m < -0.60 and e > 0.0:
		biome = "ember"

	var height := 0
	var mnt := mountain.get_noise_2d(gx, gy)
	if mnt > 0.12:
		height = 1
	if mnt > 0.24:
		height = 2
	if mnt > 0.36:
		height = 3
	if biome == "highland":
		height = maxi(height, 1)
		if e > 0.55:
			height = maxi(height, 2)
		if e > 0.68:
			height = maxi(height, 3)
	elif biome == "snow":
		height = maxi(height, 1)

	return _result(biome, false, e, t, h, d, m, height)

func _result(biome: String, water: bool, e: float, t: float, h: float, d: float, m: float, height: int = 0) -> Dictionary:
	return {
		"biome": biome,
		"water": water,
		"elevation": e,
		"temperature": t,
		"humidity": h,
		"detail": d,
		"magic": m,
		"height": height,
	}

## Altura del terreno: 0 = suelo normal, 1–3 = montaña.
func height_at(gx: float, gy: float) -> int:
	return int(sample(gx, gy).get("height", 0))

## Una rampa es un tile alto que toca un tile más bajo y tiene paso suave.
## Sirve para subir montañas sin bloquear toda la ladera.
func is_ramp_at(gx: float, gy: float) -> bool:
	var h := height_at(gx, gy)
	if h <= 0:
		return false
	if slope.get_noise_2d(gx, gy) < 0.10:
		return false
	for d in [Vector2i(0, -1), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(1, 0)]:
		if height_at(float(gx + d.x), float(gy + d.y)) < h:
			return true
	return false

func biome_at(gx: float, gy: float) -> String:
	return String(sample(gx, gy).get("biome", "meadow"))

func is_water_at(gx: float, gy: float) -> bool:
	return bool(sample(gx, gy).get("water", false))

func info(biome: String) -> Dictionary:
	return palette.get(biome, palette["meadow"])

func display_name(biome: String) -> String:
	return String(info(biome).get("name", biome.capitalize()))

func _build_palette() -> Dictionary:
	return {
		"meadow": {
			"name": "Pradera",
			"base": Color("#4f7d46"), "alt": Color("#629456"), "dark": Color("#3b6037"),
			"accent": Color("#f0d98b"), "deco": "flowers",
			"attempts": 12,
			"spawns": [["oak", 46], ["bush", 34], ["rock", 12], ["mushroom", 8]],
		},
		"forest": {
			"name": "Bosque",
			"base": Color("#3a6b3f"), "alt": Color("#4f8550"), "dark": Color("#2b5232"),
			"accent": Color("#a7d06a"), "deco": "ferns",
			"attempts": 28,
			"spawns": [["oak", 34], ["pine", 34], ["bush", 18], ["mushroom", 10], ["rock", 4]],
		},
		"autumn": {
			"name": "Bosque otoñal",
			"base": Color("#6b6a3c"), "alt": Color("#8a7a45"), "dark": Color("#4f4a2c"),
			"accent": Color("#d97a3a"), "deco": "leaves",
			"attempts": 24,
			"spawns": [["autumn_tree", 62], ["bush", 28], ["rock", 10]],
		},
		"cherry": {
			"name": "Bosque de cerezos",
			"base": Color("#5f8a5a"), "alt": Color("#74a06a"), "dark": Color("#476b47"),
			"accent": Color("#f2a7c3"), "deco": "petals",
			"attempts": 22,
			"spawns": [["cherry_tree", 60], ["bush", 32], ["rock", 8]],
		},
		"swamp": {
			"name": "Pantano",
			"base": Color("#3d5a4a"), "alt": Color("#4a6b55"), "dark": Color("#2c4237"),
			"accent": Color("#8fbf7a"), "deco": "mushrooms",
			"attempts": 20,
			"spawns": [["dead_tree", 30], ["mushroom", 32], ["reed", 26], ["bush", 12]],
		},
		"desert": {
			"name": "Desierto",
			"base": Color("#c9a86a"), "alt": Color("#dcc188"), "dark": Color("#a8894f"),
			"accent": Color("#e8d9a0"), "deco": "ripples",
			"attempts": 7,
			"spawns": [["cactus", 56], ["rock", 34], ["bush", 10]],
		},
		"snow": {
			"name": "Tundra nevada",
			"base": Color("#d9e4e8"), "alt": Color("#eef4f2"), "dark": Color("#b8c8d0"),
			"accent": Color("#ffffff"), "deco": "snow",
			"attempts": 10,
			"spawns": [["snow_pine", 58], ["rock", 30], ["bush", 12]],
		},
		"highland": {
			"name": "Tierras altas",
			"base": Color("#6f726a"), "alt": Color("#83867a"), "dark": Color("#55584f"),
			"accent": Color("#a8ab98"), "deco": "stones",
			"attempts": 13,
			"spawns": [["pine", 38], ["rock", 48], ["bush", 14]],
		},
		"crystal": {
			"name": "Bosque de cristal",
			"base": Color("#4a3f6b"), "alt": Color("#5d5080"), "dark": Color("#372e52"),
			"accent": Color("#8fe3e8"), "deco": "crystals",
			"attempts": 10,
			"spawns": [["crystal", 52], ["rock", 28], ["mushroom", 20]],
		},
		"ember": {
			"name": "Tierras de brasas",
			"base": Color("#3a2b2b"), "alt": Color("#4a3530"), "dark": Color("#2a1e1e"),
			"accent": Color("#ff7a3a"), "deco": "embers",
			"attempts": 10,
			"spawns": [["dead_tree", 40], ["rock", 34], ["crystal", 26]],
		},
		"beach": {
			"name": "Playa",
			"base": Color("#d8c48f"), "alt": Color("#e4d5a8"), "dark": Color("#bda874"),
			"accent": Color("#f0e6c0"), "deco": "shells",
			"attempts": 3,
			"spawns": [["bush", 52], ["rock", 48]],
		},
		"water": {
			"name": "Agua",
			"base": Color("#2f6f8f"), "alt": Color("#3a83a3"), "dark": Color("#245a75"),
			"accent": Color("#7fd4e8"), "deco": "waves",
			"attempts": 0,
			"spawns": [],
		},
		"deep_water": {
			"name": "Aguas profundas",
			"base": Color("#1f4d66"), "alt": Color("#265d7a"), "dark": Color("#173b4f"),
			"accent": Color("#4fa8c4"), "deco": "waves",
			"attempts": 0,
			"spawns": [],
		},
	}
