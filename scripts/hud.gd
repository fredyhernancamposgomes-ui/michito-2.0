class_name HUD
extends CanvasLayer
## Interfaz con iconos: estado, mochila cerrable, hotbar, fabricación,
## construcción, objetivos y ayuda. El teclado queda como atajo secundario.

signal craft_requested(recipe_id: String)
signal build_selected(index: int)
signal build_requested

const COLOR_TEXT := Color("#e8f0d8")
const COLOR_SOFT := Color("#a9c4a0")
const COLOR_TITLE := Color("#cfe6b8")
const COLOR_WARN := Color("#f2c98a")
const COLOR_DANGER := Color("#e2857a")
const SLOT_COUNT := 20
const HOTBAR_SLOTS := 9

var root: Control
var status_panel: PanelContainer
var health_bar: ProgressBar
var info_label: Label
var inventory_panel: PanelContainer
var inventory_grid: GridContainer
var hotbar: HBoxContainer
var craft_panel: PanelContainer
var craft_list: VBoxContainer
var craft_scroll: ScrollContainer
var craft_status: Label
var prompt_label: Label
var toast_label: Label
var objective_title: Label
var objective_text: Label
var objective_hint: Label
var build_panel: PanelContainer
var build_row: HBoxContainer
var build_title: Label
var build_buttons: Array[Button] = []
var help_panel: PanelContainer
var toast_tween: Tween
var is_craft_open := false
var is_inventory_open := false
var is_help_open := false

func _ready() -> void:
	layer = 10
	root = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	_build_status()
	_build_world_info()
	_build_actions()
	_build_objectives()
	_build_bottom()
	_build_build_bar()
	_build_inventory_panel()
	_build_craft_panel()
	_build_help_panel()
	_build_toast()
	refresh()

func _build_status() -> void:
	status_panel = PanelContainer.new()
	status_panel.add_theme_stylebox_override("panel", _style(Color(0.05, 0.08, 0.07, 0.9)))
	status_panel.position = Vector2(8, 8)
	status_panel.custom_minimum_size = Vector2(220, 0)
	root.add_child(status_panel)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 7)
	status_panel.add_child(row)

	var bag := _icon_button(Art.ui_icon("bag"), 44, "Mochila (Tab / I)")
	bag.pressed.connect(toggle_inventory)
	row.add_child(bag)

	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 2)
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(col)
	col.add_child(_label("PATO EXPLORADOR", 8, COLOR_TITLE))

	var health_row := HBoxContainer.new()
	health_row.add_theme_constant_override("separation", 5)
	col.add_child(health_row)
	health_row.add_child(_label("VIDA", 8, COLOR_SOFT))

	health_bar = ProgressBar.new()
	health_bar.min_value = 0
	health_bar.max_value = 100
	health_bar.value = 100
	health_bar.show_percentage = false
	health_bar.custom_minimum_size = Vector2(126, 10)
	health_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.1, 0.06, 0.06, 0.9)
	bg.set_corner_radius_all(3)
	var fill := StyleBoxFlat.new()
	fill.bg_color = Color("#7fbf6a")
	fill.set_corner_radius_all(3)
	health_bar.add_theme_stylebox_override("background", bg)
	health_bar.add_theme_stylebox_override("fill", fill)
	health_row.add_child(health_bar)

	var hint := _label("E interactuar · clic atacar", 8, COLOR_SOFT)
	col.add_child(hint)

func _build_world_info() -> void:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _style(Color(0.05, 0.08, 0.07, 0.55)))
	panel.anchor_left = 0.5
	panel.anchor_right = 0.5
	panel.offset_left = -100.0
	panel.offset_right = 100.0
	panel.offset_top = 8.0
	root.add_child(panel)

	info_label = _label("", 9, COLOR_SOFT)
	info_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	panel.add_child(info_label)

func set_world_info(text: String) -> void:
	if info_label != null and info_label.text != text:
		info_label.text = text

func _build_actions() -> void:
	var actions := HBoxContainer.new()
	actions.add_theme_constant_override("separation", 4)
	actions.anchor_left = 1.0
	actions.anchor_right = 1.0
	actions.offset_left = -142.0
	actions.offset_right = -8.0
	actions.offset_top = 8.0
	actions.alignment = BoxContainer.ALIGNMENT_END
	root.add_child(actions)

	var craft := _icon_button(Art.ui_icon("craft"), 38, "Fabricar (C)")
	craft.pressed.connect(toggle_craft)
	actions.add_child(craft)

	var build := _icon_button(Art.ui_icon("build"), 38, "Construir (B)")
	build.pressed.connect(_on_build_button)
	actions.add_child(build)

	var help := Button.new()
	help.text = "?"
	help.tooltip_text = "Ayuda (F1)"
	help.custom_minimum_size = Vector2(38, 38)
	help.focus_mode = Control.FOCUS_NONE
	help.add_theme_font_size_override("font_size", 17)
	help.add_theme_stylebox_override("normal", _button_style(Color(0.05, 0.08, 0.07, 0.92), Color(0.32, 0.5, 0.4, 0.55)))
	help.add_theme_stylebox_override("hover", _button_style(Color(0.09, 0.14, 0.11, 0.95), Color(0.55, 0.78, 0.6, 0.95)))
	help.pressed.connect(toggle_help)
	actions.add_child(help)

func _build_objectives() -> void:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _style(Color(0.05, 0.08, 0.07, 0.72)))
	panel.anchor_top = 1.0
	panel.anchor_bottom = 1.0
	panel.offset_left = 8.0
	panel.offset_right = 244.0
	panel.offset_top = -150.0
	panel.offset_bottom = -78.0
	root.add_child(panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 1)
	panel.add_child(box)
	objective_title = _label("OBJETIVO", 8, COLOR_TITLE)
	box.add_child(objective_title)
	objective_text = _label("", 10, COLOR_TEXT)
	objective_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	objective_text.custom_minimum_size = Vector2(220, 0)
	box.add_child(objective_text)
	objective_hint = _label("", 8, COLOR_SOFT)
	objective_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	objective_hint.custom_minimum_size = Vector2(220, 0)
	box.add_child(objective_hint)

func set_objective(text: String, hint: String, index: int, total: int) -> void:
	objective_title.text = "OBJETIVO %d/%d" % [index, total]
	objective_text.text = text
	objective_hint.text = hint

func set_health(hp: float, max_hp: float) -> void:
	if health_bar == null:
		return
	health_bar.max_value = max_hp
	health_bar.value = hp
	var fill := health_bar.get_theme_stylebox("fill") as StyleBoxFlat
	if fill != null:
		if hp / maxf(1.0, max_hp) < 0.3:
			fill.bg_color = Color("#c95a5a")
		elif hp / maxf(1.0, max_hp) < 0.6:
			fill.bg_color = Color("#d9a85a")
		else:
			fill.bg_color = Color("#7fbf6a")

func _build_build_bar() -> void:
	build_panel = PanelContainer.new()
	build_panel.add_theme_stylebox_override("panel", _style(Color(0.05, 0.08, 0.07, 0.94)))
	build_panel.anchor_left = 0.5
	build_panel.anchor_right = 0.5
	build_panel.anchor_top = 1.0
	build_panel.anchor_bottom = 1.0
	build_panel.offset_left = -232.0
	build_panel.offset_right = 232.0
	build_panel.offset_top = -140.0
	build_panel.offset_bottom = -84.0
	build_panel.visible = false
	root.add_child(build_panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 3)
	build_panel.add_child(box)
	build_title = _label("CONSTRUIR · clic para colocar · Esc para salir", 8, COLOR_TITLE)
	build_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(build_title)

	build_row = HBoxContainer.new()
	build_row.add_theme_constant_override("separation", 4)
	build_row.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_child(build_row)

func set_build(active: bool, types: Array, selected: int, affordable: Dictionary) -> void:
	if build_panel == null:
		return
	build_panel.visible = active
	if not active:
		return

	for child in build_row.get_children():
		build_row.remove_child(child)
		child.queue_free()
	build_buttons.clear()

	for i in types.size():
		var type := String(types[i])
		var data := GameData.machine(type)
		var btn := Button.new()
		var ok := bool(affordable.get(type, false))
		btn.icon = Art.texture_for("m_" + type)
		btn.expand_icon = true
		btn.text = "%d  %s\n%s" % [i + 1, data.get("short", data.get("name", type)), _cost_text(data.get("cost", {}))]
		btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		btn.add_theme_font_size_override("font_size", 8)
		btn.toggle_mode = true
		btn.button_pressed = (i == selected)
		btn.disabled = not ok
		btn.focus_mode = Control.FOCUS_NONE
		btn.custom_minimum_size = Vector2(142, 48)
		btn.add_theme_stylebox_override("normal", _button_style(Color(0.05, 0.08, 0.07, 0.92), Color(0.32, 0.5, 0.4, 0.55)))
		btn.add_theme_stylebox_override("hover", _button_style(Color(0.09, 0.14, 0.11, 0.95), Color(0.55, 0.78, 0.6, 0.95)))
		btn.pressed.connect(_on_build_pressed.bind(i))
		build_row.add_child(btn)
		build_buttons.append(btn)

func _cost_text(cost: Dictionary) -> String:
	var parts: Array[String] = []
	for id in cost:
		parts.append("%d %s" % [int(cost[id]), String(GameData.item(String(id)).get("name", id)).to_lower()])
	return " · ".join(parts)

func _on_build_pressed(index: int) -> void:
	build_selected.emit(index)

func _build_bottom() -> void:
	var bottom := VBoxContainer.new()
	bottom.anchor_left = 0.0
	bottom.anchor_right = 1.0
	bottom.anchor_top = 1.0
	bottom.anchor_bottom = 1.0
	bottom.offset_top = -78.0
	bottom.offset_bottom = -6.0
	bottom.alignment = BoxContainer.ALIGNMENT_END
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bottom.add_theme_constant_override("separation", 3)
	root.add_child(bottom)

	prompt_label = _label("", 11, COLOR_TEXT)
	prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_label.add_theme_constant_override("outline_size", 4)
	prompt_label.add_theme_color_override("font_outline_color", Color(0.04, 0.07, 0.05, 0.95))
	bottom.add_child(prompt_label)

	var center := CenterContainer.new()
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bottom.add_child(center)

	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _style(Color(0.05, 0.08, 0.07, 0.88)))
	center.add_child(panel)

	hotbar = HBoxContainer.new()
	hotbar.add_theme_constant_override("separation", 2)
	panel.add_child(hotbar)

func _build_inventory_panel() -> void:
	inventory_panel = PanelContainer.new()
	inventory_panel.add_theme_stylebox_override("panel", _style(Color(0.04, 0.07, 0.06, 0.97)))
	inventory_panel.position = Vector2(8, 74)
	inventory_panel.custom_minimum_size = Vector2(286, 0)
	inventory_panel.visible = false
	root.add_child(inventory_panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	inventory_panel.add_child(box)

	var header := HBoxContainer.new()
	box.add_child(header)
	var title := _label("MOCHILA", 11, COLOR_TITLE)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	var close := _close_button()
	close.pressed.connect(toggle_inventory)
	header.add_child(close)

	box.add_child(_label("Materiales y herramientas. Tab / I para cerrar.", 8, COLOR_SOFT))

	inventory_grid = GridContainer.new()
	inventory_grid.columns = 5
	inventory_grid.add_theme_constant_override("h_separation", 4)
	inventory_grid.add_theme_constant_override("v_separation", 4)
	box.add_child(inventory_grid)

func _build_craft_panel() -> void:
	craft_panel = PanelContainer.new()
	craft_panel.add_theme_stylebox_override("panel", _style(Color(0.04, 0.07, 0.06, 0.97)))
	craft_panel.anchor_left = 1.0
	craft_panel.anchor_right = 1.0
	craft_panel.anchor_top = 0.0
	craft_panel.anchor_bottom = 1.0
	craft_panel.offset_left = -312.0
	craft_panel.offset_right = -8.0
	craft_panel.offset_top = 70.0
	craft_panel.offset_bottom = -8.0
	craft_panel.visible = false
	root.add_child(craft_panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	craft_panel.add_child(box)

	var header := HBoxContainer.new()
	box.add_child(header)
	var title := _label("BANCO DE TRABAJO", 11, COLOR_TITLE)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	var close := _close_button()
	close.pressed.connect(toggle_craft)
	header.add_child(close)

	box.add_child(_label("Elegí una receta y revisá los materiales.", 8, COLOR_SOFT))
	craft_status = _label("", 9, COLOR_WARN)
	craft_status.custom_minimum_size = Vector2(0, 14)
	box.add_child(craft_status)

	craft_scroll = ScrollContainer.new()
	craft_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	craft_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	craft_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	box.add_child(craft_scroll)

	craft_list = VBoxContainer.new()
	craft_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	craft_list.add_theme_constant_override("separation", 5)
	craft_scroll.add_child(craft_list)

func _build_help_panel() -> void:
	help_panel = PanelContainer.new()
	help_panel.add_theme_stylebox_override("panel", _style(Color(0.04, 0.07, 0.06, 0.98)))
	help_panel.anchor_left = 0.5
	help_panel.anchor_right = 0.5
	help_panel.anchor_top = 0.5
	help_panel.anchor_bottom = 0.5
	help_panel.offset_left = -240.0
	help_panel.offset_right = 240.0
	help_panel.offset_top = -162.0
	help_panel.offset_bottom = 162.0
	help_panel.visible = false
	root.add_child(help_panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	help_panel.add_child(box)

	var header := HBoxContainer.new()
	box.add_child(header)
	var title := _label("CÓMO JUGAR", 12, COLOR_TITLE)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	var close := _close_button()
	close.pressed.connect(toggle_help)
	header.add_child(close)

	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 5)
	box.add_child(grid)
	for row in [
		["WASD", "Mover"],
		["Shift", "Correr"],
		["E", "Recolectar o retirar de una máquina"],
		["Clic / F", "Atacar"],
		["B", "Construir (1–3 elige, clic coloca)"],
		["C", "Fabricar"],
		["Tab / I", "Abrir o cerrar la mochila"],
		["F5 / F9", "Guardar / cargar"],
		["Esc", "Cerrar paneles"],
	]:
		grid.add_child(_label(String(row[0]), 9, COLOR_WARN))
		grid.add_child(_label(String(row[1]), 9, COLOR_TEXT))

	box.add_child(_label("Los iconos de arriba a la derecha también abren estas ventanas.", 8, COLOR_SOFT))

func _build_toast() -> void:
	toast_label = _label("", 11, COLOR_WARN)
	toast_label.anchor_left = 0.5
	toast_label.anchor_right = 0.5
	toast_label.anchor_top = 1.0
	toast_label.anchor_bottom = 1.0
	toast_label.offset_left = -220.0
	toast_label.offset_right = 220.0
	toast_label.offset_top = -172.0
	toast_label.offset_bottom = -148.0
	toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_label.add_theme_constant_override("outline_size", 4)
	toast_label.add_theme_color_override("font_outline_color", Color(0.04, 0.07, 0.05, 0.95))
	toast_label.modulate.a = 0.0
	root.add_child(toast_label)

func refresh() -> void:
	_refresh_inventory()
	_rebuild_hotbar()
	_rebuild_recipes()

func _refresh_inventory() -> void:
	if inventory_grid == null:
		return
	for child in inventory_grid.get_children():
		inventory_grid.remove_child(child)
		child.queue_free()

	var ids: Array[String] = []
	for id in GameState.inventory:
		if int(GameState.inventory[id]) > 0:
			ids.append(String(id))
	ids.sort()

	for i in SLOT_COUNT:
		if i < ids.size():
			inventory_grid.add_child(_item_slot(ids[i]))
		else:
			inventory_grid.add_child(_empty_slot())

func _item_slot(id: String) -> PanelContainer:
	var slot := PanelContainer.new()
	slot.add_theme_stylebox_override("panel", _slot_style())
	slot.custom_minimum_size = Vector2(48, 48)
	slot.tooltip_text = "%s ×%d" % [GameData.item(id).get("name", id), int(GameState.inventory.get(id, 0))]

	var holder := Control.new()
	holder.custom_minimum_size = Vector2(42, 42)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	slot.add_child(holder)

	var icon := TextureRect.new()
	icon.texture = Art.item_icon(id)
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	icon.offset_left = 5
	icon.offset_top = 3
	icon.offset_right = -5
	icon.offset_bottom = -11
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_child(icon)

	var count := _label("×%d" % int(GameState.inventory.get(id, 0)), 9, COLOR_TEXT)
	count.anchor_left = 1.0
	count.anchor_top = 1.0
	count.anchor_right = 1.0
	count.anchor_bottom = 1.0
	count.offset_left = -32.0
	count.offset_top = -17.0
	count.offset_right = -3.0
	count.offset_bottom = -1.0
	count.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	count.add_theme_constant_override("outline_size", 3)
	count.add_theme_color_override("font_outline_color", Color(0.03, 0.05, 0.04, 0.95))
	count.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_child(count)
	return slot

func _empty_slot() -> PanelContainer:
	var slot := PanelContainer.new()
	slot.add_theme_stylebox_override("panel", _slot_style(Color(0.04, 0.06, 0.05, 0.55)))
	slot.custom_minimum_size = Vector2(48, 48)
	var dot := _label("·", 12, Color(0.55, 0.65, 0.58, 0.5))
	dot.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	dot.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	slot.add_child(dot)
	return slot

func _rebuild_hotbar() -> void:
	if hotbar == null:
		return
	for child in hotbar.get_children():
		hotbar.remove_child(child)
		child.queue_free()

	var ids := GameState.hotbar_items()
	for i in HOTBAR_SLOTS:
		var id := String(ids[i]) if i < ids.size() else ""
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(38, 38)
		btn.focus_mode = Control.FOCUS_NONE
		btn.toggle_mode = true
		btn.button_pressed = (id == GameState.selected and not id.is_empty()) or (id.is_empty() and i == 0 and GameState.selected.is_empty())
		btn.add_theme_stylebox_override("normal", _button_style(Color(0.04, 0.07, 0.05, 0.9), Color(0.24, 0.38, 0.3, 0.6)))
		btn.add_theme_stylebox_override("hover", _button_style(Color(0.09, 0.14, 0.11, 0.95), Color(0.55, 0.78, 0.6, 0.95)))
		btn.add_theme_stylebox_override("pressed", _button_style(Color(0.16, 0.25, 0.18, 0.95), Color(0.72, 0.9, 0.65, 0.95)))
		if id.is_empty():
			btn.text = "Manos" if i == 0 else str(i + 1)
			btn.add_theme_font_size_override("font_size", 7 if i == 0 else 10)
			btn.disabled = i != 0
			btn.tooltip_text = "Manos" if i == 0 else "Ranura vacía"
		else:
			btn.icon = Art.item_icon(id)
			btn.expand_icon = true
			btn.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
			btn.tooltip_text = "%d · %s" % [i + 1, GameData.item(id).get("name", id)]
		btn.pressed.connect(_on_slot_pressed.bind(i))
		hotbar.add_child(btn)

func _rebuild_recipes() -> void:
	if craft_list == null:
		return
	for child in craft_list.get_children():
		craft_list.remove_child(child)
		child.queue_free()

	for r in GameData.recipes:
		craft_list.add_child(_recipe_card(r))

func _recipe_card(r: Dictionary) -> PanelContainer:
	var out := String(r.get("out", ""))
	var amount := int(r.get("amount", 1))
	var cost: Dictionary = r.get("cost", {})
	var affordable := GameState.has_items(cost)

	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _slot_style(Color(0.06, 0.1, 0.08, 0.85) if affordable else Color(0.1, 0.06, 0.06, 0.7)))

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 7)
	card.add_child(row)

	var icon := TextureRect.new()
	icon.texture = Art.item_icon(out)
	icon.custom_minimum_size = Vector2(38, 38)
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(icon)

	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 1)
	row.add_child(col)
	var name := _label("%s%s" % [GameData.item(out).get("name", out), "" if amount <= 1 else " ×%d" % amount], 10, COLOR_TEXT)
	col.add_child(name)
	var cost_label := _label(_cost_text(cost), 8, COLOR_SOFT if affordable else COLOR_DANGER)
	cost_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	cost_label.custom_minimum_size = Vector2(190, 0)
	col.add_child(cost_label)

	var btn := Button.new()
	btn.text = "Crear"
	btn.add_theme_font_size_override("font_size", 9)
	btn.focus_mode = Control.FOCUS_NONE
	btn.disabled = not affordable
	btn.custom_minimum_size = Vector2(58, 30)
	btn.add_theme_stylebox_override("normal", _button_style(Color(0.1, 0.2, 0.13, 0.9), Color(0.4, 0.65, 0.45, 0.8)))
	btn.add_theme_stylebox_override("hover", _button_style(Color(0.16, 0.3, 0.19, 0.95), Color(0.6, 0.85, 0.6, 0.95)))
	btn.pressed.connect(_on_craft_pressed.bind(String(r.get("id", ""))))
	row.add_child(btn)
	return card

func _on_build_button() -> void:
	build_requested.emit()

func _on_slot_pressed(index: int) -> void:
	GameState.select_slot(index)

func _on_craft_pressed(id: String) -> void:
	craft_requested.emit(id)

func toggle_inventory() -> void:
	is_inventory_open = not is_inventory_open
	if is_inventory_open:
		_close_other_panels("inventory")
		refresh()
	inventory_panel.visible = is_inventory_open

func toggle_craft() -> void:
	is_craft_open = not is_craft_open
	if is_craft_open:
		_close_other_panels("craft")
		craft_status.text = ""
		_rebuild_recipes()
	craft_panel.visible = is_craft_open

func toggle_help() -> void:
	is_help_open = not is_help_open
	if is_help_open:
		_close_other_panels("help")
	help_panel.visible = is_help_open

func _close_other_panels(keep: String) -> void:
	_hide_toast()
	if keep != "inventory":
		is_inventory_open = false
		inventory_panel.visible = false
	if keep != "craft":
		is_craft_open = false
		craft_panel.visible = false
	if keep != "help":
		is_help_open = false
		help_panel.visible = false

func _hide_toast() -> void:
	if toast_tween != null and toast_tween.is_valid():
		toast_tween.kill()
	if toast_label != null:
		toast_label.modulate.a = 0.0

func close_panels() -> void:
	is_inventory_open = false
	is_craft_open = false
	is_help_open = false
	inventory_panel.visible = false
	craft_panel.visible = false
	help_panel.visible = false

func set_prompt(text: String) -> void:
	if prompt_label.text != text:
		prompt_label.text = text

func toast(message: String) -> void:
	if is_craft_open:
		craft_status.text = message
		return
	if is_inventory_open or is_help_open:
		return
	toast_label.text = message
	toast_label.modulate.a = 1.0
	if toast_tween != null and toast_tween.is_valid():
		toast_tween.kill()
	toast_tween = create_tween()
	toast_tween.tween_interval(1.0)
	toast_tween.tween_property(toast_label, "modulate:a", 0.0, 0.6)

func _icon_button(tex: Texture2D, size: int, tooltip: String) -> Button:
	var btn := Button.new()
	btn.icon = tex
	btn.expand_icon = true
	btn.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	btn.custom_minimum_size = Vector2(size, size)
	btn.focus_mode = Control.FOCUS_NONE
	btn.tooltip_text = tooltip
	btn.add_theme_stylebox_override("normal", _button_style(Color(0.05, 0.08, 0.07, 0.92), Color(0.32, 0.5, 0.4, 0.55)))
	btn.add_theme_stylebox_override("hover", _button_style(Color(0.09, 0.14, 0.11, 0.95), Color(0.55, 0.78, 0.6, 0.95)))
	btn.add_theme_stylebox_override("pressed", _button_style(Color(0.16, 0.25, 0.18, 0.95), Color(0.72, 0.9, 0.65, 0.95)))
	return btn

func _close_button() -> Button:
	var btn := Button.new()
	btn.text = "X"
	btn.tooltip_text = "Cerrar"
	btn.custom_minimum_size = Vector2(28, 26)
	btn.focus_mode = Control.FOCUS_NONE
	btn.add_theme_font_size_override("font_size", 10)
	btn.add_theme_stylebox_override("normal", _button_style(Color(0.1, 0.06, 0.06, 0.7), Color(0.5, 0.35, 0.35, 0.6)))
	btn.add_theme_stylebox_override("hover", _button_style(Color(0.22, 0.1, 0.1, 0.9), Color(0.85, 0.45, 0.45, 0.95)))
	return btn

func _label(text: String, size: int, color: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	return l

func _style(bg := Color(0.05, 0.08, 0.07, 0.88)) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = Color(0.32, 0.5, 0.4, 0.55)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(6)
	sb.set_content_margin_all(6)
	return sb

func _slot_style(bg := Color(0.07, 0.11, 0.09, 0.9)) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = Color(0.28, 0.44, 0.34, 0.55)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(5)
	sb.set_content_margin_all(2)
	return sb

func _button_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(5)
	sb.set_content_margin_all(3)
	return sb
