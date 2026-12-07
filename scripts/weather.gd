class_name Weather
extends Node2D
## Clima y partículas ambientales: lluvia, nieve, niebla, pétalos, hojas,
## luciérnagas, polvo, brasas y destellos de cristal.
## Se dibuja en coordenadas de mundo alrededor de la cámara.

var world: GameWorld
var player: Player
var mode := "clear"
var intensity := 0.0
var _target := 0.0
var _timer := 8.0
var _t := 0.0
var _flash := 0.0

func setup(world_ref: GameWorld, player_ref: Player) -> void:
	world = world_ref
	player = player_ref
	z_index = 60
	_pick_weather(true)
	_timer = randf_range(30.0, 60.0)

func set_mode(new_mode: String) -> void:
	mode = new_mode
	_target = 0.0 if mode == "clear" else 1.0
	intensity = _target
	queue_redraw()

func _process(delta: float) -> void:
	_t += delta
	_timer -= delta
	if _timer <= 0.0:
		_pick_weather(false)
		_timer = randf_range(40.0, 90.0)

	_target = 0.0 if mode == "clear" else 1.0
	intensity = move_toward(intensity, _target, delta * 0.6)
	_flash = maxf(0.0, _flash - delta * 3.5)
	if mode == "storm" and randf() < delta * 0.45:
		_flash = 1.0
	queue_redraw()

func _pick_weather(initial: bool) -> void:
	if world != null and world.is_interior():
		mode = "clear"
		return
	var biome := "meadow"
	if world != null and player != null:
		biome = world.biome_at_world(player.global_position)

	var options: Array = ["clear", "clear", "rain"]
	match biome:
		"snow":
			options = ["snow", "snow", "fog", "clear"]
		"desert":
			options = ["dust", "clear", "clear"]
		"cherry":
			options = ["petals", "petals", "clear"]
		"autumn":
			options = ["leaves", "leaves", "clear", "rain"]
		"swamp":
			options = ["fog", "rain", "clear"]
		"crystal":
			options = ["sparkles", "fog", "clear"]
		"ember":
			options = ["ash", "clear", "fog"]
		"forest":
			options = ["rain", "clear", "fog", "fireflies"]
		"highland":
			options = ["clear", "fog", "snow"]
		"beach":
			options = ["clear", "dust", "clear"]
		_:
			options = ["clear", "clear", "rain", "petals", "fireflies"]

	var pick: String = options[randi() % options.size()]
	if initial and biome == "meadow" and pick == "fireflies":
		pick = "clear"
	mode = pick

func _center() -> Vector2:
	var cam := get_viewport().get_camera_2d()
	if cam != null:
		return cam.get_screen_center_position()
	if player != null:
		return player.global_position
	return Vector2.ZERO

func _draw() -> void:
	if world != null and world.is_interior():
		return
	var c := _center()
	var half := Vector2(520.0, 340.0)
	var a := clampf(intensity, 0.0, 1.0)
	if a <= 0.01 and _flash <= 0.0:
		return

	match mode:
		"rain", "storm":
			_draw_rain(c, half, a)
			if mode == "storm":
				_draw_flash(c)
		"snow":
			_draw_snow(c, half, a)
		"petals":
			_draw_petals(c, half, a, Color("#f2a7c3"))
		"leaves":
			_draw_petals(c, half, a, Color("#d9853c"))
		"fog":
			_draw_fog(c, half, a)
		"fireflies":
			_draw_fireflies(c, half, a)
		"dust":
			_draw_dust(c, half, a)
		"ash":
			_draw_ash(c, half, a)
		"sparkles":
			_draw_sparkles(c, half, a)

func _draw_rain(c: Vector2, half: Vector2, a: float) -> void:
	var col := Color(0.68, 0.82, 0.96, 0.55)
	var count := int(170.0 * a)
	for i in count:
		var speed := 480.0 + _rnd(i, 1.0) * 280.0
		var x := c.x - half.x + fposmod(_rnd(i, 2.0) * 2.0 * half.x + _t * 55.0, 2.0 * half.x)
		var y := c.y - half.y + fposmod(_rnd(i, 3.0) * 2.0 * half.y + _t * speed, 2.0 * half.y)
		draw_line(Vector2(x, y), Vector2(x - 4.0, y + 15.0), col, 1.0)

func _draw_flash(c: Vector2) -> void:
	if _flash <= 0.0:
		return
	var cam := get_viewport().get_camera_2d()
	var zoom := cam.zoom if cam != null else Vector2.ONE
	var size := get_viewport_rect().size / zoom
	var rect := Rect2(c - size * 0.5, size)
	draw_rect(rect, Color(1.0, 1.0, 1.0, _flash * 0.32))

func _draw_snow(c: Vector2, half: Vector2, a: float) -> void:
	var count := int(130.0 * a)
	for i in count:
		var speed := 24.0 + _rnd(i, 4.0) * 34.0
		var sway := sin(_t * 0.8 + float(i)) * 14.0
		var x := c.x - half.x + fposmod(_rnd(i, 5.0) * 2.0 * half.x + sway + _t * 12.0, 2.0 * half.x)
		var y := c.y - half.y + fposmod(_rnd(i, 6.0) * 2.0 * half.y + _t * speed, 2.0 * half.y)
		var r := 0.8 + _rnd(i, 7.0) * 1.4
		draw_circle(Vector2(x, y), r, Color(0.95, 0.98, 1.0, 0.85))

func _draw_petals(c: Vector2, half: Vector2, a: float, col: Color) -> void:
	var count := int(70.0 * a)
	for i in count:
		var speed := 18.0 + _rnd(i, 8.0) * 30.0
		var sway := sin(_t * 1.3 + float(i) * 0.7) * 26.0
		var x := c.x - half.x + fposmod(_rnd(i, 9.0) * 2.0 * half.x + sway + _t * 22.0, 2.0 * half.x)
		var y := c.y - half.y + fposmod(_rnd(i, 10.0) * 2.0 * half.y + _t * speed, 2.0 * half.y)
		var c2 := col
		c2.a = 0.85
		draw_rect(Rect2(x, y, 2.0, 1.0), c2)
		if i % 5 == 0:
			draw_rect(Rect2(x + 1.0, y + 1.0, 1.0, 1.0), c2.darkened(0.15))

func _draw_fog(c: Vector2, half: Vector2, a: float) -> void:
	var col := Color(0.82, 0.90, 0.92, 0.055 * a)
	for i in 9:
		var drift := _t * (5.0 + _rnd(i, 11.0) * 8.0)
		var x := c.x - half.x * 0.9 + fposmod(_rnd(i, 12.0) * 1.8 * half.x + drift, 1.8 * half.x)
		var y := c.y - half.y * 0.7 + _rnd(i, 13.0) * 1.4 * half.y
		var r := 80.0 + _rnd(i, 14.0) * 90.0
		draw_circle(Vector2(x, y), r, col)
	var veil := Color(0.80, 0.88, 0.9, 0.035 * a)
	var cam := get_viewport().get_camera_2d()
	var zoom := cam.zoom if cam != null else Vector2.ONE
	var size := get_viewport_rect().size / zoom
	draw_rect(Rect2(c - size * 0.5, size), veil)

func _draw_fireflies(c: Vector2, half: Vector2, a: float) -> void:
	var count := int(52.0 * a)
	for i in count:
		var x := c.x - half.x * 0.8 + fposmod(_rnd(i, 15.0) * 1.6 * half.x + sin(_t * 0.6 + float(i)) * 22.0, 1.6 * half.x)
		var y := c.y - half.y * 0.6 + fposmod(_rnd(i, 16.0) * 1.2 * half.y + cos(_t * 0.5 + float(i) * 1.7) * 18.0, 1.2 * half.y)
		var pulse := 0.35 + 0.65 * absf(sin(_t * 2.2 + float(i)))
		draw_circle(Vector2(x, y), 1.6, Color(0.85, 1.0, 0.55, 0.25 * pulse))
		draw_circle(Vector2(x, y), 0.8, Color(1.0, 1.0, 0.7, 0.9 * pulse))

func _draw_dust(c: Vector2, half: Vector2, a: float) -> void:
	var count := int(90.0 * a)
	for i in count:
		var x := c.x - half.x + fposmod(_rnd(i, 17.0) * 2.0 * half.x + _t * (60.0 + _rnd(i, 18.0) * 40.0), 2.0 * half.x)
		var y := c.y - half.y + fposmod(_rnd(i, 19.0) * 2.0 * half.y + sin(_t + float(i)) * 8.0, 2.0 * half.y)
		draw_circle(Vector2(x, y), 1.0, Color(0.85, 0.75, 0.55, 0.45))

func _draw_ash(c: Vector2, half: Vector2, a: float) -> void:
	var count := int(100.0 * a)
	for i in count:
		var speed := 20.0 + _rnd(i, 20.0) * 30.0
		var x := c.x - half.x + fposmod(_rnd(i, 21.0) * 2.0 * half.x + sin(_t * 0.7 + float(i)) * 18.0, 2.0 * half.x)
		var y := c.y - half.y + fposmod(_rnd(i, 22.0) * 2.0 * half.y + _t * speed, 2.0 * half.y)
		var col := Color(0.75, 0.72, 0.68, 0.55)
		if i % 7 == 0:
			col = Color(1.0, 0.48, 0.22, 0.7)
		draw_circle(Vector2(x, y), 1.1, col)

func _draw_sparkles(c: Vector2, half: Vector2, a: float) -> void:
	var count := int(60.0 * a)
	for i in count:
		var x := c.x - half.x * 0.8 + _rnd(i, 23.0) * 1.6 * half.x
		var y := c.y - half.y * 0.6 + _rnd(i, 24.0) * 1.2 * half.y
		var pulse := absf(sin(_t * 1.8 + float(i) * 1.3))
		var col := Color(0.56, 0.89, 0.91, 0.65 * pulse)
		draw_circle(Vector2(x, y), 1.2 + pulse, col)
		draw_circle(Vector2(x, y), 0.5, Color(1, 1, 1, pulse))

func _rnd(i: int, salt: float) -> float:
	return fposmod(sin(float(i) * 12.9898 + salt * 78.233) * 43758.5453, 1.0)
