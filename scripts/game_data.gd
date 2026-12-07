extends Node
## Carga los datos del juego desde JSON: items, recursos, recetas, máquinas,
## enemigos y objetivos. Así se agrega contenido sin tocar código.

var items: Dictionary = {}
var resources: Dictionary = {}
var recipes: Array = []
var machines: Dictionary = {}
var machine_order: Array = []
var enemies: Dictionary = {}
var objectives: Array = []
var structures: Array = []
var structure_templates: Dictionary = {}
var structure_guaranteed: Array = []

func _ready() -> void:
	var raw: Dictionary = _read_json("res://data/items.json")
	items = raw.get("items", {})
	resources = raw.get("resources", {})
	recipes = _read_json("res://data/recipes.json")

	var machine_raw: Dictionary = _read_json("res://data/machines.json")
	machines = machine_raw.get("machines", {})
	machine_order = machine_raw.get("order", machines.keys())

	enemies = _read_json("res://data/enemies.json")
	objectives = _read_json("res://data/objectives.json")

	var structure_raw: Dictionary = _read_json("res://data/structures.json")
	structures = structure_raw.get("structures", [])
	structure_templates = structure_raw.get("templates", {})
	structure_guaranteed = structure_raw.get("guaranteed", [])

func item(id: String) -> Dictionary:
	return items.get(id, {})

func resource(kind: String) -> Dictionary:
	return resources.get(kind, {})

func recipe(id: String) -> Dictionary:
	for r in recipes:
		if String(r.get("id", "")) == id:
			return r
	return {}

func machine(id: String) -> Dictionary:
	return machines.get(id, {})

func enemy(id: String) -> Dictionary:
	return enemies.get(id, {})

func _read_json(path: String) -> Variant:
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		push_error("No se pudo leer %s" % path)
		return {}
	var parsed: Variant = JSON.parse_string(text)
	if parsed == null:
		push_error("JSON inválido en %s" % path)
		return {}
	return parsed
