extends SceneTree
## Utilidad de depuración: busca coordenadas representativas de cada bioma.
## Uso: godot --headless --path . --script res://scripts/scan_biomes.gd -- --seed=12345

const RANGE := 900
const STEP := 12

func _init() -> void:
	var seed_value := 12345
	for a in OS.get_cmdline_user_args():
		if String(a).begins_with("--seed="):
			seed_value = int(String(a).substr(7))

	var gen := WorldGen.new(seed_value)
	var counts: Dictionary = {}
	var first: Dictionary = {}
	var water := 0
	var samples := 0

	var g := -RANGE
	while g <= RANGE:
		var h := -RANGE
		while h <= RANGE:
			var s := gen.sample(float(g), float(h))
			var b := String(s.get("biome", "meadow"))
			counts[b] = int(counts.get(b, 0)) + 1
			if not first.has(b):
				first[b] = Vector2i(g, h)
			if bool(s.get("water", false)):
				water += 1
			samples += 1
			h += STEP
		g += STEP

	print("semilla ", seed_value, " · ", samples, " muestras")
	for b in counts:
		var p: Vector2i = first[b]
		var pct := 100.0 * float(counts[b]) / float(samples)
		print("%-12s %5.1f%%  primera en (%d,%d)" % [b, pct, p.x, p.y])
	print("agua: %.1f%%" % (100.0 * float(water) / float(samples)))

	# Lugares pintorescos: muchos biomas distintos en un radio de ~48 tiles.
	var offsets: Array[Vector2i] = []
	for i in range(-48, 49, 24):
		for j in range(-48, 49, 24):
			offsets.append(Vector2i(i, j))
	var spots: Array = []
	var sg := -RANGE
	while sg <= RANGE:
		var sh := -RANGE
		while sh <= RANGE:
			var kinds: Dictionary = {}
			var has_water := false
			for o in offsets:
				var b2 := gen.biome_at(float(sg + o.x), float(sh + o.y))
				kinds[b2] = true
				if gen.is_water_at(float(sg + o.x), float(sh + o.y)):
					has_water = true
			var score := float(kinds.size()) + (1.5 if has_water else 0.0)
			spots.append([score, Vector2i(sg, sh), kinds.keys(), has_water])
			sh += 24
		sg += 24
	spots.sort_custom(func(a, b): return a[0] > b[0])

	print("\nmejores vistas:")
	for i in mini(6, spots.size()):
		var s: Array = spots[i]
		print("  (%d,%d)  %.1f pts  %s%s" % [s[1].x, s[1].y, s[0], ", ".join(s[2]), "  +agua" if s[3] else ""])
	quit()
