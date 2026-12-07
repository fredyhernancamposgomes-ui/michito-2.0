extends Node2D
## Punto de entrada: arma el mundo, el jugador, el taller, el clima, el ciclo
## día/noche, las oleadas y la UI. Coordina construcción, combate y guardado.

var world: GameWorld
var player: Player
var hud: HUD
var weather: Weather
var daynight: DayNight
var machine_manager: MachineManager
var waves: WaveManager
var objectives: Objectives

var build_types: Array = []
var build_mode := false
var build_index := 0
var build_ghost: Machine

var _last_prompt := ""
var _shot_frames := -1
var _info_timer := 0.0
var _placing := false
var _show_fps := false
var _bench_left := -1.0
var _bench_total := 0.0
var _bench_frames := 0

func _ready() -> void:
	_setup_input()
	GameState.reset()
	var seed_arg := _arg_value("--seed=")
	if seed_arg.is_valid_int():
		GameState.seed_value = int(seed_arg)

	world = GameWorld.new()
	world.name = "World"
	add_child(world)

	player = Player.new()
	player.name = "Player"
	world.entity_layer.add_child(player)
	player.global_position = Vector2.ZERO
	player.health = GameState.health
	player.max_health = GameState.max_health

	hud = HUD.new()
	hud.name = "HUD"
	add_child(hud)
	hud.craft_requested.connect(_on_craft_requested)
	hud.build_selected.connect(_on_build_selected)
	hud.build_requested.connect(_toggle_build)

	_setup_vignette()

	world.setup(player)
	player.world = world

	machine_manager = MachineManager.new()
	machine_manager.name = "Machines"
	add_child(machine_manager)
	machine_manager.setup(world, player, world.entity_layer)

	weather = Weather.new()
	weather.name = "Weather"
	add_child(weather)
	weather.setup(world, player)

	daynight = DayNight.new()
	daynight.name = "DayNight"
	add_child(daynight)
	daynight.setup(player)

	waves = WaveManager.new()
	waves.name = "Waves"
	add_child(waves)
	waves.setup(player, daynight, world, hud)

	objectives = Objectives.new()
	objectives.name = "Objectives"
	add_child(objectives)
	objectives.setup(hud)

	GameState.inventory_changed.connect(_on_inventory_changed)
	GameState.selection_changed.connect(hud.refresh)
	GameState.health_changed.connect(_on_health_changed)
	player.died.connect(_on_player_died)

	build_types = GameData.machine_order.duplicate()
	hud.set_health(GameState.health, GameState.max_health)
	_refresh_build_ui()

	get_tree().auto_accept_quit = false

	var at_arg := _arg_value("--at=")
	if not at_arg.is_empty():
		var parts := at_arg.split(",")
		if parts.size() == 2:
			player.global_position = Vector2(float(parts[0]), float(parts[1])) * float(GameWorld.TILE)
			world.refresh_chunks()

	if _has_arg("--mine") or _has_arg("--ruin") or _has_arg("--mine-inside") or _has_arg("--mine-boss"):
		var target_id := "mina_abandonada" if (_has_arg("--mine") or _has_arg("--mine-inside") or _has_arg("--mine-boss")) else "ruina_antigua"
		if world.structure_gen != null:
			var entry := world.structure_gen.forced_entrance(target_id)
			if entry.is_finite():
				player.global_position = entry + Vector2(0, 20)
				world.refresh_chunks()

	if _has_arg("--mine-inside") or _has_arg("--mine-boss"):
		var mine := _near_mine_entrance()
		if mine != null:
			_enter_mine(mine)
	if _has_arg("--mine-boss") and world.interior != null:
		player.global_position = world.interior.global_position + Vector2(10.5 * 16, 9.5 * 16)

	if _has_arg("--mountain"):
		# Busca el acantilado más alto y coloca al jugador un par de tiles
		# hacia el lado bajo para que la pared quede centrada en pantalla.
		var best_score := 0
		var best_pos := Vector2.INF
		var dirs := [Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 0), Vector2i(-1, 0)]
		for r in range(9, 161):
			for i in 64:
				var ang := TAU * float(i) / 64.0
				var gx := cos(ang) * float(r)
				var gy := sin(ang) * float(r)
				var h := world.gen.height_at(gx, gy)
				if h < 2 or world.gen.is_water_at(gx, gy):
					continue
				for d in dirs:
					var nx := gx + float(d.x)
					var ny := gy + float(d.y)
					var nh := world.gen.height_at(nx, ny)
					if nh >= h or world.gen.is_water_at(nx, ny):
						continue
					var score := (h - nh) * 3 + h
					var biome := world.gen.biome_at(gx, gy)
					if biome == "highland":
						score += 20
					elif biome == "snow":
						score += 14
					if score > best_score:
						best_score = score
						# Dos tiles hacia el lado bajo, alejándose del acantilado.
						best_pos = Vector2(nx + float(d.x), ny + float(d.y)) * float(GameWorld.TILE)
		if best_pos.is_finite():
			player.global_position = best_pos
			world.refresh_chunks()

	var time_arg := _arg_value("--time=")
	if time_arg.is_valid_float():
		daynight.set_time(float(time_arg))
	var weather_arg := _arg_value("--weather=")
	if not weather_arg.is_empty():
		weather.set_mode(weather_arg)

	if GameState.save_exists() and not _has_arg("--fresh") and not _has_arg("--test"):
		load_game(true)
		if not _has_arg("--shot"):
			hud.toast("Partida cargada")
	elif not _has_arg("--shot"):
		hud.toast("Bienvenido a Taller Salvaje")

	if _has_arg("--demo"):
		_demo_taller()
	if _has_arg("--wave"):
		waves.force_wave(false)
	if _has_arg("--boss"):
		waves.force_wave(true)
	var sim_arg := _arg_value("--sim=")
	if sim_arg.is_valid_float():
		machine_manager.advance(float(sim_arg))

	_show_fps = _has_arg("--fps")
	var bench_arg := _arg_value("--bench=")
	if bench_arg.is_valid_float():
		_bench_left = float(bench_arg)
		_bench_total = maxf(0.001, float(bench_arg))

	if _has_arg("--shot"):
		_shot_frames = 50
	if _has_arg("--shot-craft"):
		GameState.add_item("madera", 12)
		GameState.add_item("piedra", 9)
		GameState.add_item("fibra", 6)
		GameState.add_item("cristal", 4)
		hud.refresh()
		hud.toggle_craft()
		_shot_frames = 50
	if _has_arg("--shot-inv"):
		GameState.add_item("madera", 12)
		GameState.add_item("piedra", 9)
		GameState.add_item("fibra", 6)
		GameState.add_item("cristal", 4)
		hud.refresh()
		hud.toggle_inventory()
		_shot_frames = 50
	if _has_arg("--test"):
		add_child(load("res://scripts/smoke_test.gd").new())

func _process(delta: float) -> void:
	if _bench_left >= 0.0:
		_bench_left -= delta
		_bench_frames += 1
		if _bench_left <= 0.0:
			var avg := float(_bench_frames) / _bench_total
			print("BENCH avg_fps=%.1f frames=%d seconds=%.2f" % [avg, _bench_frames, _bench_total])
			get_tree().quit()
			return

	if _shot_frames > 0:
		_shot_frames -= 1
		if _shot_frames == 0:
			var img := get_viewport().get_texture().get_image()
			img.save_png("user://shot.png")
			get_tree().quit()
			return

	if build_mode and build_ghost != null:
		var target := MachineManager.snap_position(get_global_mouse_position())
		build_ghost.position = target
		var reason := machine_manager.can_place(build_types[build_index], target, false)
		build_ghost.set_ghost_valid(reason == "")

	_info_timer -= delta
	if _info_timer <= 0.0:
		_info_timer = 0.18
		_update_world_info()
		_update_prompt()

func _update_prompt() -> void:
	var prompt := ""
	if world.is_interior():
		var inside := world.interior
		if inside != null and inside.entry_global().distance_to(player.global_position) < 34.0:
			prompt = "[E] Salir de la mina"
		else:
			var vein := world.nearest_resource(player.global_position, 46.0)
			if vein != null:
				prompt = "[E] %s %s" % [vein.data.get("verb", "Picar"), vein.data.get("name", "")]
		if prompt != _last_prompt:
			_last_prompt = prompt
			hud.set_prompt(prompt)
		return

	var m := machine_manager.nearest(player.global_position, 46.0)
	if m != null:
		prompt = m.status_text()
		if m.total_out() > 0:
			prompt += "  ·  [E] recoger"
	elif _near_mine_entrance() != null:
		prompt = "[E] Entrar a la mina abandonada"
	else:
		var near := world.nearest_resource(player.global_position, 46.0)
		if near != null:
			prompt = "[E] %s %s" % [near.data.get("verb", "Recolectar"), near.data.get("name", "")]
	if build_mode:
		var reason := machine_manager.can_place(build_types[build_index], get_global_mouse_position(), false)
		prompt = "Clic para construir · " + ("listo" if reason.is_empty() else reason)
	if prompt != _last_prompt:
		_last_prompt = prompt
		hud.set_prompt(prompt)

## Devuelve la mina si el jugador está junto a su boca.
func _near_mine_entrance() -> StructureNode:
	if world.is_interior():
		return null
	var st := world.entrance_structure(player.global_position, 32.0)
	if st == null or st.structure_id() != "mina_abandonada":
		return null
	return st

func _enter_mine(st: StructureNode) -> void:
	if st == null or world.is_interior():
		return
	world.enter_mine(st.entrance_global() + Vector2(0, 42))
	daynight.set_interior(true)
	weather.set_mode("clear")
	if world.interior != null:
		world.interior.message.connect(_on_mine_message)
	if not _has_arg("--shot"):
		hud.toast("Entraste a la mina abandonada")
	_last_prompt = ""
	_update_prompt()

func _exit_mine() -> void:
	if not world.is_interior():
		return
	world.leave_mine()
	daynight.set_interior(false)
	if not _has_arg("--shot"):
		hud.toast("Saliste a la superficie")
	_last_prompt = ""
	_update_prompt()

func _on_mine_message(text: String) -> void:
	if not _has_arg("--shot"):
		hud.toast(text)

func _update_world_info() -> void:
	if world == null or weather == null or daynight == null or player == null:
		return
	var info := ""
	if world.is_interior():
		info = "Mina abandonada  ·  bajo tierra  ·  Día %d  ·  %s" % [daynight.day, daynight.clock_text()]
	else:
		var biome := world.biome_at_world(player.global_position)
		var bname := world.gen.display_name(biome) if world.gen != null else biome
		info = "%s  ·  %s  ·  Día %d  ·  %s" % [bname, _weather_name(weather.mode), daynight.day, daynight.clock_text()]
	if _show_fps:
		info += "  ·  %d FPS" % Engine.get_frames_per_second()
	hud.set_world_info(info)

func _weather_name(mode: String) -> String:
	match mode:
		"rain": return "lluvia"
		"storm": return "tormenta"
		"snow": return "nieve"
		"fog": return "niebla"
		"petals": return "pétalos"
		"leaves": return "hojas"
		"fireflies": return "luciérnagas"
		"dust": return "polvo"
		"ash": return "ceniza"
		"sparkles": return "destellos"
		_: return "despejado"

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("build"):
		_toggle_build()
		return

	if build_mode:
		if event.is_action_pressed("ui_cancel"):
			_exit_build()
			return
		for i in range(9):
			if event.is_action_pressed("slot_%d" % (i + 1)):
				_on_build_selected(i)
				return
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
			_try_place()
			return
		return

	if event.is_action_pressed("inventory"):
		hud.toggle_inventory()
		return
	if event.is_action_pressed("help"):
		hud.toggle_help()
		return
	if event.is_action_pressed("ui_cancel"):
		hud.close_panels()
		return
	if event.is_action_pressed("craft"):
		hud.toggle_craft()
		return

	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		if hud.is_inventory_open or hud.is_craft_open or hud.is_help_open:
			hud.close_panels()
			return
		player.attack()
		return
	if event.is_action_pressed("attack"):
		player.attack()
		return
	if event.is_action_pressed("save"):
		save_game()
		return
	if event.is_action_pressed("load"):
		load_game(false)
		return
	if event.is_action_pressed("interact"):
		_try_harvest()
		return
	for i in range(9):
		if event.is_action_pressed("slot_%d" % (i + 1)):
			GameState.select_slot(i)
			return

func _toggle_build() -> void:
	if build_types.is_empty():
		return
	if build_mode:
		_exit_build()
		return
	build_mode = true
	build_index = clampi(build_index, 0, build_types.size() - 1)
	_spawn_ghost()
	_refresh_build_ui()
	_update_prompt()

func _exit_build() -> void:
	build_mode = false
	if build_ghost != null and is_instance_valid(build_ghost):
		build_ghost.queue_free()
	build_ghost = null
	_refresh_build_ui()
	_last_prompt = ""
	_update_prompt()

func _spawn_ghost() -> void:
	if build_ghost != null and is_instance_valid(build_ghost):
		build_ghost.queue_free()
	build_ghost = Machine.new()
	build_ghost.setup(build_types[build_index], true)
	build_ghost.position = MachineManager.snap_position(get_global_mouse_position())
	world.entity_layer.add_child(build_ghost)

func _on_build_selected(index: int) -> void:
	if index < 0 or index >= build_types.size():
		return
	build_index = index
	if build_mode:
		_spawn_ghost()
	_refresh_build_ui()

func _try_place() -> void:
	if _placing:
		return
	var type := String(build_types[build_index])
	var pos := get_global_mouse_position()
	var reason := machine_manager.can_place(type, pos)
	if not reason.is_empty():
		hud.toast(reason)
		return
	_placing = true
	var m := machine_manager.place(type, pos)
	_placing = false
	if m != null:
		hud.toast("%s construido" % GameData.machine(type).get("name", type))
	_refresh_build_ui()

func _refresh_build_ui() -> void:
	if hud == null:
		return
	var affordable: Dictionary = {}
	for t in build_types:
		affordable[t] = GameState.has_items(GameData.machine(String(t)).get("cost", {}))
	hud.set_build(build_mode, build_types, build_index, affordable)

func _on_inventory_changed() -> void:
	hud.refresh()
	_refresh_build_ui()

func _on_health_changed(hp: float, max_hp: float) -> void:
	hud.set_health(hp, max_hp)

func _on_player_died() -> void:
	hud.toast("Caíste. Te rescatan en el taller…")
	await get_tree().create_timer(2.0).timeout
	waves.clear_enemies()
	if world.is_interior():
		var back := world.overworld_pos
		world.leave_mine()
		daynight.set_interior(false)
		player.revive(back)
	else:
		player.revive(Vector2.ZERO)
	hud.toast("De vuelta en el taller")

func _try_harvest() -> void:
	if world.is_interior():
		var inside := world.interior
		if inside != null and inside.entry_global().distance_to(player.global_position) < 34.0:
			_exit_mine()
			return
	else:
		var mine := _near_mine_entrance()
		if mine != null:
			_enter_mine(mine)
			return

	var m := machine_manager.nearest(player.global_position, 46.0)
	if m != null and m.total_out() > 0:
		var items := m.take_all()
		for id in items:
			var amount := int(items[id])
			GameState.add_item(String(id), amount)
			hud.toast("+%d %s" % [amount, GameData.item(String(id)).get("name", id)])
		return

	var node := world.nearest_resource(player.global_position, 46.0)
	if node == null:
		return
	var power := GameState.tool_power_for(node.kind)
	node.hit(power)
	if node.hp > 0:
		return

	GameState.removed[node.resource_id] = true
	var loot: Dictionary = node.data.get("loot", {})
	var item_id := String(loot.get("item", ""))
	var amount := int(loot.get("amount", 1))
	if not item_id.is_empty():
		GameState.add_item(item_id, amount)
		hud.toast("+%d %s" % [amount, GameData.item(item_id).get("name", item_id)])
	world.remove_resource(node)
	_last_prompt = ""

func _on_craft_requested(recipe_id: String) -> void:
	var r := GameData.recipe(recipe_id)
	if r.is_empty():
		return
	var cost: Dictionary = r.get("cost", {})
	if not GameState.has_items(cost):
		hud.toast("Faltan materiales")
		return
	GameState.spend_items(cost)
	var out := String(r.get("out", ""))
	GameState.add_item(out, int(r.get("amount", 1)))

	if String(GameData.item(out).get("type", "")) == "tool" and GameState.selected.is_empty():
		GameState.select(out)

	hud.toast("Fabricado: %s" % GameData.item(out).get("name", out))

func _demo_taller() -> void:
	for id in ["madera", "piedra", "fibra", "mineral", "cristal"]:
		GameState.add_item(id, 12)
	var base := player.global_position + Vector2(-48, -24)
	machine_manager.place("taladro", base, true)
	machine_manager.place("horno", base + Vector2(32, 0), true)
	machine_manager.place("cofre", base + Vector2(64, 0), true)
	machine_manager.advance(24.0)
	hud.toast("Taller de demostración en marcha")

func save_game() -> void:
	GameState.player_pos = world.overworld_pos if world.is_interior() else player.global_position
	GameState.machines_data = machine_manager.serialize()
	GameState.day = daynight.day
	GameState.time_of_day = daynight.time
	GameState.health = player.health
	GameState.save_game()
	hud.toast("Partida guardada")

func load_game(silent: bool) -> void:
	if not GameState.load_game():
		if not silent:
			hud.toast("No hay partida guardada")
		return
	world.reset()
	daynight.set_interior(false)
	player.global_position = GameState.player_pos
	world.refresh_chunks()
	machine_manager.load_entries(GameState.machines_data)
	daynight.set_day(GameState.day)
	daynight.set_time(GameState.time_of_day)
	player.max_health = GameState.max_health
	player.health = GameState.health
	if player.is_dead() or GameState.health <= 0.0:
		player.revive(GameState.player_pos)
	waves.clear_enemies()
	weather.set_mode(weather.mode)
	hud.set_health(GameState.health, GameState.max_health)
	hud.refresh()
	_refresh_build_ui()
	if not silent:
		hud.toast("Partida cargada")

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		if player != null:
			GameState.player_pos = world.overworld_pos if world != null and world.is_interior() else player.global_position
			GameState.machines_data = machine_manager.serialize()
			GameState.day = daynight.day
			GameState.time_of_day = daynight.time
			GameState.health = player.health
			GameState.save_game()
		get_tree().quit()

func _setup_input() -> void:
	_add_action("move_up", [KEY_W, KEY_UP])
	_add_action("move_down", [KEY_S, KEY_DOWN])
	_add_action("move_left", [KEY_A, KEY_LEFT])
	_add_action("move_right", [KEY_D, KEY_RIGHT])
	_add_action("sprint", [KEY_SHIFT])
	_add_action("interact", [KEY_E, KEY_SPACE])
	_add_action("craft", [KEY_C])
	_add_action("build", [KEY_B])
	_add_action("inventory", [KEY_TAB, KEY_I])
	_add_action("help", [KEY_F1])
	_add_action("attack", [KEY_F])
	_add_action("save", [KEY_F5])
	_add_action("load", [KEY_F9])
	for i in range(1, 10):
		_add_action("slot_%d" % i, [KEY_0 + i])

func _add_action(action: String, keys: Array) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	for key in keys:
		var ev := InputEventKey.new()
		ev.physical_keycode = key
		InputMap.action_add_event(action, ev)

func _arg_value(prefix: String) -> String:
	for a in OS.get_cmdline_user_args():
		if String(a).begins_with(prefix):
			return String(a).substr(prefix.length())
	return ""

func _has_arg(name: String) -> bool:
	return name in OS.get_cmdline_user_args()

func _setup_vignette() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)

	var shader := Shader.new()
	shader.code = """
shader_type canvas_item;
void fragment() {
	vec2 uv = UV - vec2(0.5, 0.5);
	float d = length(uv * vec2(1.0, 1.15));
	float a = smoothstep(0.34, 0.74, d) * 0.42;
	COLOR = vec4(0.02, 0.05, 0.03, a);
}
"""

	var mat := ShaderMaterial.new()
	mat.shader = shader
	var rect := ColorRect.new()
	rect.material = mat
	rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(rect)
