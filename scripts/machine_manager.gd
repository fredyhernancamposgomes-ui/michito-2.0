class_name MachineManager
extends Node2D
## Dueño de la simulación del taller. Corre a ticks fijos de 10 Hz:
## producción, consumo y transferencia entre máquinas adyacentes.
## Las máquinas se colocan en la grilla de 16 px y se guardan como datos.

const TICK := 0.1
const ADJACENT := 34.0
const SNAP := 16.0

var world: GameWorld
var player: Player
var layer: Node2D
var machines: Array[Machine] = []

var _acc := 0.0
var _transfer_acc := 0.0

func setup(world_ref: GameWorld, player_ref: Player, layer_ref: Node2D) -> void:
	world = world_ref
	player = player_ref
	layer = layer_ref

func _process(delta: float) -> void:
	advance(delta)

func advance(seconds: float) -> void:
	var remaining := seconds
	var guard := 0
	while remaining > 0.0001 and guard < 100000:
		var dt := minf(TICK, remaining)
		_tick(dt)
		remaining -= dt
		guard += 1

func _tick(dt: float) -> void:
	for m in machines:
		if not is_instance_valid(m):
			continue
		_tick_production(m, dt)

	_transfer_acc += dt
	if _transfer_acc >= 1.0:
		_transfer_acc = 0.0
		# Primero los hornos toman insumos; después los cofres juntan el resto.
		for m in machines:
			if is_instance_valid(m) and m.type == "horno":
				_pull_inputs(m)
		for m in machines:
			if is_instance_valid(m) and m.type == "cofre":
				_pull_outputs(m)

func _tick_production(m: Machine, dt: float) -> void:
	match m.type:
		"taladro":
			if m.total_out() >= m.cap():
				m.set_working(false)
				return
			m.set_working(true)
			m.progress += dt / maxf(0.1, float(m.data.get("rate", 2.0)))
			if m.progress >= 1.0:
				m.progress = 0.0
				var out: Dictionary = m.data.get("output", {})
				m.add_out(String(out.get("item", "")), int(out.get("amount", 1)))
		"horno":
			if m.working:
				m.progress += dt / maxf(0.1, float(m.data.get("rate", 3.0)))
				if m.progress >= 1.0:
					var out: Dictionary = m.data.get("output", {})
					var item := String(out.get("item", ""))
					if m.add_out(item, int(out.get("amount", 1))) > 0:
						m.progress = 0.0
						m.set_working(false)
						GameState.set_progress("lingote")
					else:
						m.progress = 1.0
				return
			if _consume_inputs(m):
				m.progress = 0.0
				m.set_working(true)

func _consume_inputs(m: Machine) -> bool:
	var inputs: Dictionary = m.data.get("input", {})
	if inputs.is_empty():
		return false
	for id in inputs:
		if int(m.buffer_in.get(id, 0)) < int(inputs[id]):
			return false
	for id in inputs:
		m.buffer_in[id] = int(m.buffer_in[id]) - int(inputs[id])
		if int(m.buffer_in[id]) <= 0:
			m.buffer_in.erase(id)
	return true

func _pull_inputs(m: Machine) -> void:
	var inputs: Dictionary = m.data.get("input", {})
	for id in inputs:
		var need := int(inputs[id]) - int(m.buffer_in.get(id, 0))
		if need <= 0:
			continue
		for other in _neighbors(m):
			if need <= 0:
				break
			var taken: int = other.remove_out(id, need)
			if taken > 0:
				m.add_in(id, taken)
				need -= taken

func _pull_outputs(chest: Machine) -> void:
	for other in _neighbors(chest):
		if other == chest or other.type == "cofre":
			continue
		for id in other.buffer_out.keys().duplicate():
			var space := chest.cap() - chest.total_out()
			if space <= 0:
				return
			var taken: int = other.remove_out(String(id), space)
			if taken > 0:
				chest.add_out(String(id), taken)

func _neighbors(m: Machine) -> Array[Machine]:
	var out: Array[Machine] = []
	for other in machines:
		if other == m or not is_instance_valid(other):
			continue
		if other.global_position.distance_to(m.global_position) <= ADJACENT:
			out.append(other)
	return out

static func snap_position(pos: Vector2) -> Vector2:
	return Vector2(
		floor(pos.x / SNAP) * SNAP + SNAP * 0.5,
		floor(pos.y / SNAP) * SNAP + SNAP * 0.5
	)

func can_place(type: String, pos: Vector2, free: bool = false) -> String:
	if not GameData.machines.has(type):
		return "Máquina desconocida"
	var snapped := snap_position(pos)
	var gx := int(floor(snapped.x / float(GameWorld.TILE)))
	var gy := int(floor(snapped.y / float(GameWorld.TILE)))
	if world != null and world.gen != null and world.gen.is_water_at(float(gx), float(gy)):
		return "No se puede construir sobre agua"
	if world != null and world.nearest_resource(snapped, 20.0) != null:
		return "Hay un recurso en el camino"
	for m in machines:
		if is_instance_valid(m) and m.global_position.distance_to(snapped) < 22.0:
			return "Ya hay una máquina acá"
	if player != null and snapped.distance_to(player.global_position) > 160.0:
		return "Muy lejos del jugador"
	if player != null and snapped.distance_to(player.global_position) < 18.0:
		return "Muy cerca del jugador"
	if not free:
		var cost: Dictionary = GameData.machine(type).get("cost", {})
		if not GameState.has_items(cost):
			return "Faltan materiales"
	return ""

func place(type: String, pos: Vector2, free: bool = false) -> Machine:
	if can_place(type, pos, free) != "":
		return null
	var cost: Dictionary = GameData.machine(type).get("cost", {})
	if not free:
		GameState.spend_items(cost)

	var m := Machine.new()
	m.setup(type)
	m.position = snap_position(pos)
	if layer != null:
		layer.add_child(m)
	else:
		add_child(m)
	machines.append(m)

	if type == "taladro":
		GameState.set_progress("taladro")
	queue_redraw()
	return m

func clear() -> void:
	for m in machines:
		if is_instance_valid(m):
			m.queue_free()
	machines.clear()

func serialize() -> Array:
	var out: Array = []
	for m in machines:
		if is_instance_valid(m):
			out.append(m.serialize())
	return out

func load_entries(entries: Array) -> void:
	clear()
	for entry in entries:
		if not (entry is Dictionary):
			continue
		var type := String(entry.get("type", ""))
		if not GameData.machines.has(type):
			continue
		var m := Machine.new()
		m.setup(type)
		if layer != null:
			layer.add_child(m)
		else:
			add_child(m)
		m.restore(entry)
		machines.append(m)

func nearest(pos: Vector2, radius: float = 40.0) -> Machine:
	var best: Machine = null
	var best_dist := radius
	for m in machines:
		if not is_instance_valid(m):
			continue
		var d := m.global_position.distance_to(pos)
		if d < best_dist:
			best = m
			best_dist = d
	return best
