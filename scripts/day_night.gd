class_name DayNight
extends Node
## Ciclo día/noche: tiñe el mundo con CanvasModulate y enciende la luz del jugador.
## Un ciclo completo dura 8 minutos por defecto.

signal day_started(day: int)
signal night_started(day: int)

var time := 0.33
var cycle_seconds := 480.0
var day := 1
var player: Player
var canvas: CanvasModulate
var interior := false

func setup(p: Player) -> void:
	player = p
	canvas = CanvasModulate.new()
	canvas.name = "DayNightTint"
	add_child(canvas)
	_apply()

func set_time(value: float) -> void:
	time = fposmod(value, 1.0)
	_apply()

func set_day(value: int) -> void:
	day = maxi(1, value)

func _process(delta: float) -> void:
	var prev := time
	time = fposmod(time + delta / cycle_seconds, 1.0)
	_apply()

	var was_night := _night_at(prev)
	var now_night := _night_at(time)
	if not was_night and now_night:
		night_started.emit(day)
	elif was_night and not now_night:
		day += 1
		day_started.emit(day)

## Oscurece la escena para interiores (mina) y enciende siempre la luz del jugador.
func set_interior(active: bool) -> void:
	interior = active
	if interior:
		if canvas != null:
			canvas.color = Color("#2b2f3a")
		if player != null:
			player.set_light(1.0)
	else:
		_apply()

func _apply() -> void:
	if canvas == null:
		return
	if interior:
		canvas.color = Color("#2b2f3a")
		if player != null:
			player.set_light(1.0)
		return
	canvas.color = _color_at(time)
	var day := clampf(sin((time - 0.25) * TAU) * 0.5 + 0.5, 0.0, 1.0)
	if player != null:
		player.set_light(1.0 - day)

func _color_at(t: float) -> Color:
	var keys := [
		[0.00, Color("#2a3352")],
		[0.20, Color("#3d3a5c")],
		[0.28, Color("#8a6f74")],
		[0.34, Color("#e8dcc8")],
		[0.50, Color("#ffffff")],
		[0.68, Color("#fff0d0")],
		[0.78, Color("#f0a878")],
		[0.86, Color("#8a6a8a")],
		[0.94, Color("#3a3a60")],
		[1.00, Color("#2a3352")],
	]
	for i in range(keys.size() - 1):
		var a: Array = keys[i]
		var b: Array = keys[i + 1]
		if t >= float(a[0]) and t <= float(b[0]):
			var f := (t - float(a[0])) / (float(b[0]) - float(a[0]))
			var ca: Color = a[1]
			var cb: Color = b[1]
			return ca.lerp(cb, f)
	return Color.WHITE

func clock_text() -> String:
	var total := int(time * 24.0 * 60.0)
	var hh := (total / 60) % 24
	var mm := total % 60
	return "%02d:%02d" % [hh, mm]

func is_night() -> bool:
	return _night_at(time)

func _night_at(t: float) -> bool:
	return t < 0.27 or t >= 0.83
