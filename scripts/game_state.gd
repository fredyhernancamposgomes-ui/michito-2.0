extends Node
## Estado global de la partida: inventario, mundo modificado, progreso,
## máquinas y jugador. Todo lo que se guarda pasa por acá.

signal inventory_changed
signal selection_changed
signal progress_changed
signal health_changed(hp: float, max_hp: float)

const SAVE_PATH := "user://savegame.json"
const SAVE_VERSION := 2

var inventory: Dictionary = {}
var removed: Dictionary = {}
var progress: Dictionary = {}
var machines_data: Array = []
var selected: String = ""
var player_pos := Vector2.ZERO
var seed_value: int = 0
var health := 100.0
var max_health := 100.0
var day := 1
var time_of_day := 0.33

func _ready() -> void:
	reset()

func reset() -> void:
	inventory.clear()
	removed.clear()
	progress.clear()
	machines_data.clear()
	selected = ""
	player_pos = Vector2.ZERO
	seed_value = randi()
	health = 100.0
	max_health = 100.0
	day = 1
	time_of_day = 0.33
	inventory_changed.emit()
	selection_changed.emit()
	progress_changed.emit()
	health_changed.emit(health, max_health)

func add_item(id: String, amount: int) -> void:
	if id.is_empty() or amount <= 0:
		return
	inventory[id] = int(inventory.get(id, 0)) + amount
	inventory_changed.emit()

func has_items(cost: Dictionary) -> bool:
	for id in cost:
		if int(inventory.get(id, 0)) < int(cost[id]):
			return false
	return true

func spend_items(cost: Dictionary) -> bool:
	if not has_items(cost):
		return false
	for id in cost:
		inventory[id] = int(inventory[id]) - int(cost[id])
		if int(inventory[id]) <= 0:
			inventory.erase(id)
	inventory_changed.emit()
	return true

func select(id: String) -> void:
	if selected == id:
		return
	selected = id
	selection_changed.emit()

func select_slot(index: int) -> void:
	var ids := hotbar_items()
	if index < 0 or index >= ids.size():
		return
	select(ids[index])

func hotbar_items() -> Array[String]:
	var out: Array[String] = [""]
	for id in inventory:
		if int(inventory[id]) <= 0:
			continue
		var kind := String(GameData.item(id).get("type", ""))
		if kind == "tool" or kind == "weapon":
			out.append(id)
	return out

func tool_power_for(kind: String) -> int:
	var required := String(GameData.resource(kind).get("tool", ""))
	if selected.is_empty():
		return 1
	var it := GameData.item(selected)
	if String(it.get("type", "")) == "tool" and String(it.get("tool", "")) == required:
		return int(it.get("power", 1))
	return 1

func attack_power() -> int:
	var it := GameData.item(selected)
	var kind := String(it.get("type", ""))
	if kind == "tool" or kind == "weapon":
		return 2 + int(it.get("power", 1))
	return 2

func set_progress(id: String) -> void:
	if id.is_empty() or bool(progress.get(id, false)):
		return
	progress[id] = true
	progress_changed.emit()

func has_progress(id: String) -> bool:
	return bool(progress.get(id, false))

func set_health(value: float) -> void:
	health = clampf(value, 0.0, max_health)
	health_changed.emit(health, max_health)

func save_game() -> void:
	var data := {
		"version": SAVE_VERSION,
		"seed": seed_value,
		"player_pos": [player_pos.x, player_pos.y],
		"inventory": inventory,
		"removed": removed,
		"progress": progress,
		"machines": machines_data,
		"selected": selected,
		"health": health,
		"max_health": max_health,
		"day": day,
		"time": time_of_day,
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f == null:
		push_error("No se pudo guardar la partida")
		return
	f.store_string(JSON.stringify(data, "\t"))
	f.close()

func load_game() -> bool:
	if not FileAccess.file_exists(SAVE_PATH):
		return false
	var text := FileAccess.get_file_as_string(SAVE_PATH)
	var data: Variant = JSON.parse_string(text)
	if not (data is Dictionary):
		return false
	var version := int(data.get("version", 0))
	if version < 1 or version > SAVE_VERSION:
		return false

	seed_value = int(data.get("seed", 0))
	var pos: Array = data.get("player_pos", [0.0, 0.0])
	player_pos = Vector2(float(pos[0]), float(pos[1]))
	inventory.clear()
	var inv: Dictionary = data.get("inventory", {})
	for id in inv:
		inventory[String(id)] = int(inv[id])
	removed.clear()
	var rem: Dictionary = data.get("removed", {})
	for id in rem:
		removed[String(id)] = true
	progress.clear()
	var prog: Dictionary = data.get("progress", {})
	for id in prog:
		progress[String(id)] = bool(prog[id])
	machines_data = data.get("machines", [])
	selected = String(data.get("selected", ""))
	max_health = float(data.get("max_health", 100.0))
	health = clampf(float(data.get("health", max_health)), 0.0, max_health)
	day = int(data.get("day", 1))
	time_of_day = float(data.get("time", 0.33))

	inventory_changed.emit()
	selection_changed.emit()
	progress_changed.emit()
	health_changed.emit(health, max_health)
	return true

func save_exists() -> bool:
	return FileAccess.file_exists(SAVE_PATH)
