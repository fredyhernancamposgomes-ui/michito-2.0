class_name Objectives
extends Node
## Cadena de objetivos leída de data/objectives.json. El progreso real lo
## marcan los sistemas (construir, fundir, sobrevivir, matar al jefe).

var hud: HUD
var _last := -1

func setup(hud_ref: HUD) -> void:
	hud = hud_ref
	GameState.progress_changed.connect(check)
	check()

func check() -> void:
	var idx := -1
	for i in GameData.objectives.size():
		var obj: Dictionary = GameData.objectives[i]
		if not GameState.has_progress(String(obj.get("id", ""))):
			idx = i
			break

	if idx < 0:
		if _last != GameData.objectives.size():
			hud.set_objective("Taller completo", "Todo funciona solo. Ahora expandí el mundo.", GameData.objectives.size(), GameData.objectives.size())
			hud.toast("¡El taller funciona!")
			_last = GameData.objectives.size()
		return

	var obj: Dictionary = GameData.objectives[idx]
	hud.set_objective(String(obj.get("text", "")), String(obj.get("hint", "")), idx + 1, GameData.objectives.size())
	if _last >= 0 and idx != _last:
		hud.toast("Objetivo: %s" % obj.get("text", ""))
	_last = idx
