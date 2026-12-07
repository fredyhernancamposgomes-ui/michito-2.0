extends Node
## Test de humo: recolección, crafteo, guardado y carga.
## Se ejecuta con: godot --headless --path . -- --test

var main

func _ready() -> void:
	main = get_parent()
	await get_tree().process_frame
	await get_tree().process_frame

	var world: GameWorld = main.world
	var player: Player = main.player

	var res := world.nearest_resource(player.global_position, 100000.0)
	_assert(res != null, "hay al menos un recurso cargado")
	if res == null:
		_finish()

	player.global_position = res.global_position + Vector2(0, 14)
	await get_tree().process_frame

	var loot_id := String(res.data.get("loot", {}).get("item", ""))
	var before := int(GameState.inventory.get(loot_id, 0))
	for i in 14:
		main._try_harvest()
		await get_tree().process_frame
	var after := int(GameState.inventory.get(loot_id, 0))
	_assert(after > before, "recolectar suma %s (%d -> %d)" % [loot_id, before, after])

	GameState.add_item("madera", 10)
	GameState.add_item("piedra", 10)
	GameState.add_item("fibra", 10)
	main._on_craft_requested("hacha_piedra")
	_assert(int(GameState.inventory.get("hacha_piedra", 0)) >= 1, "craftear hacha")

	var saved_pos := player.global_position
	main.save_game()
	GameState.inventory.clear()
	GameState.removed.clear()
	var loaded: bool = GameState.load_game()
	_assert(loaded, "cargar partida")
	_assert(int(GameState.inventory.get("hacha_piedra", 0)) >= 1, "el inventario sobrevive al guardado")
	_assert(GameState.player_pos.distance_to(saved_pos) < 1.0, "la posición sobrevive al guardado")

	player.global_position = GameState.player_pos
	world.reset()
	await get_tree().process_frame
	_assert(world.chunks.size() > 0, "el mundo se regenera tras cargar")

	# --- Mundo: biomas, agua y vegetación ---
	var gen: WorldGen = world.gen
	var seen: Dictionary = {}
	var water_tiles := 0
	for i in 100:
		var gx := float((i % 10) * 45 - 200)
		var gy := float((i / 10) * 45 - 200)
		var b := gen.biome_at(gx, gy)
		seen[b] = true
		if gen.is_water_at(gx, gy):
			water_tiles += 1
	_assert(seen.size() >= 4, "el mundo mezcla varios biomas (%d)" % seen.size())
	_assert(water_tiles > 0, "hay agua en el mundo (%d de 100 muestras)" % water_tiles)

	# --- Relieve: montañas, acantilados y rampas ---
	_assert(gen.height_at(0.0, 0.0) == 0, "la zona de aparición es plana")
	var mountain_pos := Vector2.INF
	for r in range(9, 49):
		for i in 48:
			var ang := TAU * float(i) / 48.0
			var gx := cos(ang) * float(r)
			var gy := sin(ang) * float(r)
			if gen.height_at(gx, gy) >= 2 and not gen.is_water_at(gx, gy):
				mountain_pos = Vector2(gx, gy) * float(GameWorld.TILE)
				break
		if mountain_pos.is_finite():
			break
	_assert(mountain_pos.is_finite(), "hay montañas de altura 2+ cerca del spawn")
	_assert(not gen.is_ramp_at(0.0, 0.0), "el spawn no es una rampa")

	# --- Estructuras: mina garantizada y muros sólidos ---
	_assert(GameData.structures.size() >= 2, "hay plantillas de estructuras")
	var mine_entry := world.structure_gen.forced_entrance("mina_abandonada")
	_assert(mine_entry.is_finite(), "la mina abandonada tiene entrada cerca")
	if mine_entry.is_finite():
		player.global_position = mine_entry + Vector2(0, 20)
		world.refresh_chunks()
		await get_tree().process_frame
		await get_tree().process_frame
		var structure: StructureNode = world.structure_at(mine_entry)
		_assert(structure != null, "la mina se genera como estructura del mundo")
		if structure != null:
			_assert(structure.display_name() == "Mina abandonada", "la estructura conserva su nombre")
			_assert(structure.get_node_or_null("Walls") != null, "los muros de la estructura son sólidos")

		# --- Interior de la mina: vetas, topo y derrumbe ---
		world.enter_mine(mine_entry + Vector2(0, 42))
		_assert(world.is_interior(), "el jugador puede entrar a la mina")
		var inside: MineInterior = world.interior
		_assert(inside != null, "el interior de la mina existe")
		if inside != null:
			_assert(inside.veins.size() >= 4, "la mina tiene vetas que picar (%d)" % inside.veins.size())
			_assert(inside.mole_alive(), "el topo minero espera dentro")
			_assert(not inside.open, "el derrumbe bloquea el paso")
			var near_vein := world.nearest_resource(inside.global_position + Vector2(4 * 16, 6 * 16), 70.0)
			_assert(near_vein != null, "hay vetas al alcance dentro de la mina")
			if inside.mole != null:
				inside.mole.die()
			await get_tree().process_frame
			_assert(inside.open, "derrotar al topo abre el derrumbe")
			_assert(GameState.has_progress("topo_minero"), "el topo queda registrado como derrotado")
		world.leave_mine()
		await get_tree().process_frame
		_assert(not world.is_interior(), "se puede salir de la mina")

	if mountain_pos.is_finite():
		player.global_position = mountain_pos
		world.refresh_chunks()
		await get_tree().process_frame
		var cliffs := get_tree().get_nodes_in_group("cliffs")
		_assert(cliffs.size() > 0, "las montañas generan acantilados con colisión")

	# --- Física: agua, árboles y pato ---
	var water_pos := Vector2.ZERO
	var found_water := false
	for i in 100:
		var gx := float((i % 10) * 45 - 200)
		var gy := float((i / 10) * 45 - 200)
		if gen.is_water_at(gx, gy):
			water_pos = Vector2(gx, gy) * float(GameWorld.TILE)
			found_water = true
			break
	if found_water:
		player.global_position = water_pos
		player._update_water()
		_assert(player.in_water, "el pato detecta que está nadando")
		player.global_position = Vector2.ZERO
		player._update_water()
		_assert(not player.in_water, "el pato vuelve a caminar en tierra")

	var tree_test := ResourceNode.new()
	tree_test.setup("test_tree", "tree")
	add_child(tree_test)
	_assert(tree_test.get_node_or_null("Blocker") != null, "los árboles bloquean el paso")
	tree_test.queue_free()
	_assert(Art.texture_for("duck_0") != null, "el pato tiene sprite propio")

	var spawn_kinds: Dictionary = {}
	for b in gen.palette:
		for entry in gen.info(b).get("spawns", []):
			spawn_kinds[String(entry[0])] = true
	_assert(spawn_kinds.size() >= 8, "la vegetación cambia por bioma (%d especies)" % spawn_kinds.size())
	var missing: Array[String] = []
	for kind in spawn_kinds:
		if GameData.resource(kind).is_empty():
			missing.append(kind)
	_assert(missing.is_empty(), "todas las especies tienen datos (%s)" % ", ".join(missing))

	# --- Clima ---
	var weather: Weather = main.weather
	for mode in ["rain", "storm", "snow", "fog", "petals", "leaves", "fireflies", "dust", "ash", "sparkles"]:
		weather.set_mode(mode)
		await get_tree().process_frame
		_assert(weather.mode == mode and weather.intensity > 0.0, "clima activo: %s" % mode)
	weather.set_mode("clear")
	await get_tree().process_frame
	_assert(weather.mode == "clear", "clima despejado")

	# --- Día y noche ---
	var daynight: DayNight = main.daynight
	daynight.set_time(0.5)
	var noon: Color = daynight.canvas.color
	var noon_clock := daynight.clock_text()
	daynight.set_time(0.0)
	var midnight: Color = daynight.canvas.color
	_assert(noon != midnight, "el tinte cambia entre día y noche")
	_assert(noon_clock == "12:00", "el reloj marca el mediodía (%s)" % noon_clock)
	_assert(daynight.is_night(), "la medianoche cuenta como noche")

	# --- Taller: construcción, producción y cadena ---
	player.global_position = Vector2.ZERO
	world.refresh_chunks()
	await get_tree().process_frame
	main.machine_manager.clear()
	await get_tree().process_frame
	GameState.add_item("madera", 30)
	GameState.add_item("piedra", 30)

	var manager: MachineManager = main.machine_manager
	var before_wood := int(GameState.inventory.get("madera", 0))
	var drill := manager.place("taladro", Vector2(-24, -24))
	_assert(drill != null, "se puede construir un taladro")
	_assert(int(GameState.inventory.get("madera", 0)) == before_wood - 4, "construir descuenta madera")

	var furnace := manager.place("horno", Vector2(8, -24))
	var chest := manager.place("cofre", Vector2(40, -24))
	_assert(furnace != null and chest != null, "se construyen horno y cofre")

	manager.advance(30.0)
	var lingotes := 0
	for m in manager.machines:
		lingotes += int(m.buffer_out.get("lingote", 0))
	_assert(lingotes >= 1, "el taladro alimenta al horno y produce lingote")
	_assert(GameState.has_progress("lingote"), "fundir marca el objetivo")

	player.global_position = chest.global_position + Vector2(0, 14)
	main._try_harvest()
	_assert(int(GameState.inventory.get("lingote", 0)) >= 1, "el cofre entrega el lingote")

	main.save_game()
	var saved_count := manager.machines.size()
	manager.clear()
	await get_tree().process_frame
	main.load_game(true)
	await get_tree().process_frame
	_assert(manager.machines.size() == saved_count, "las máquinas sobreviven al guardado")

	# --- Combate y oleadas ---
	var hp_before := player.health
	player.take_damage(10)
	_assert(player.health < hp_before, "el jugador recibe daño")

	var brute: Enemy = main.waves.spawn_enemy("bruto", player.global_position + Vector2(24, 0))
	_assert(brute != null and brute.is_in_group("enemies"), "se genera un enemigo")
	brute.hp = 1
	player._attack_cd = 0.0
	player.attack()
	await get_tree().process_frame
	await get_tree().process_frame
	_assert(not is_instance_valid(brute) or brute.is_queued_for_deletion(), "el ataque elimina al bruto")

	var boss: Enemy = main.waves.spawn_enemy("jefe", player.global_position + Vector2(20, 0))
	boss.hp = 1
	player._attack_cd = 0.0
	player.attack()
	await get_tree().process_frame
	await get_tree().process_frame
	_assert(GameState.has_progress("jefe"), "matar al jefe completa el objetivo")

	main.waves._on_day(2)
	_assert(GameState.has_progress("noche"), "amanecer marca la noche sobrevivida")

	main._toggle_build()
	_assert(main.build_mode and main.build_ghost != null, "el modo construcción se activa")
	main._exit_build()
	_assert(not main.build_mode, "el modo construcción se cierra")

	# --- Datos ---
	var data_ok := true
	for id in GameData.machine_order:
		var md := GameData.machine(String(id))
		if md.is_empty() or not md.has("cost"):
			data_ok = false
	for id in GameData.enemies:
		if int(GameData.enemy(String(id)).get("hp", 0)) <= 0:
			data_ok = false
	_assert(data_ok, "máquinas y enemigos tienen datos válidos")
	_assert(GameData.objectives.size() >= 4, "hay una cadena de objetivos")
	_assert(GameData.recipes.size() >= 8, "hay recetas suficientes para el banco")

	main.hud.toggle_inventory()
	_assert(main.hud.is_inventory_open and main.hud.inventory_panel.visible, "la mochila se abre desde el icono")
	main.hud.toggle_inventory()
	main.hud.toggle_craft()
	_assert(main.hud.is_craft_open and main.hud.craft_panel.visible, "el banco de fabricación se abre")
	main.hud.toggle_craft()
	main.hud.toggle_help()
	_assert(main.hud.is_help_open and main.hud.help_panel.visible, "la ayuda se abre y se cierra")
	main.hud.toggle_help()

	_finish()

func _assert(condition: bool, label: String) -> void:
	if condition:
		print("  OK  ", label)
	else:
		push_error("FALLO: " + label)

func _finish() -> void:
	var path := ProjectSettings.globalize_path(GameState.SAVE_PATH)
	if FileAccess.file_exists(GameState.SAVE_PATH):
		DirAccess.remove_absolute(path)
	print("SMOKE TEST FIN")
	get_tree().quit()
