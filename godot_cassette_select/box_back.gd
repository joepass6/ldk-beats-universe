@tool
extends Node2D
# 盒体后层：盒盖（可绕铰链开合）、盒口顶面、内腔、远侧内壁、盒底、闭合时的盒盖板
# 与盒体前层保持同一坐标空间（抵消本节点的位移/缩放），避免两层错位产生接缝

const Shared := preload("res://shared.gd")

const LID_ANGLE := 103.4   # 全开时相对闭合位置绕铰链旋转的角度

var open_t := 1.0          # 1 = 全开，0 = 闭合（由 main.gd 驱动动画）
var _rng := RandomNumberGenerator.new()

func _draw() -> void:
	var inv := transform.affine_inverse()
	draw_set_transform(inv.origin, inv.get_rotation(), inv.get_scale())
	_rng.seed = 20261201

	var L := sqrt(Shared.LID_LEAN * Shared.LID_LEAN + Shared.LID_H * Shared.LID_H)
	var th: float = deg_to_rad(LID_ANGLE) * open_t
	var dy := -cos(th) * L
	var dz := sin(th) * L
	var ny := sin(th)
	var nz := cos(th)

	# 盒盖（绕铰链旋转）
	var h0 := ip(0, Shared.BD, Shared.BH)
	var h1 := ip(Shared.BW, Shared.BD, Shared.BH)
	var t0 := ip(0, Shared.BD + dy, Shared.BH + dz)
	var t1 := ip(Shared.BW, Shared.BD + dy, Shared.BH + dz)
	var t0b := ip(0, Shared.BD + dy + ny * Shared.LID_T, Shared.BH + dz + nz * Shared.LID_T)
	var t1b := ip(Shared.BW, Shared.BD + dy + ny * Shared.LID_T, Shared.BH + dz + nz * Shared.LID_T)
	var h0b := ip(0, Shared.BD + ny * Shared.LID_T, Shared.BH + nz * Shared.LID_T)

	# 盖子内壁
	_quad(h0, h1, t1, t0, Shared.LID_IN, Shared.OUT)
	# 铰链折痕阴影
	var k := 6.0 / L
	_quad(h0, h1, ip(Shared.BW, Shared.BD + dy * k, Shared.BH + dz * k),
		ip(0, Shared.BD + dy * k, Shared.BH + dz * k), Color("8d846d"))
	# 盖子内壁纸纤维与压折线
	_paper([h0, h1, t1, t0], 170)
	_lid_crease(h0, h1, t1, t0, 5.0 / L)
	# 盖顶与左侧厚度
	_quad(t0, t1, t1b, t0b, Shared.LID_TOP, Shared.OUT)
	_quad(h0, t0, t0b, h0b, Shared.LID_EDGE, Shared.OUT)

	# 盒口顶面
	_quad(ip(0, 0, Shared.BH), ip(Shared.BW, 0, Shared.BH),
		ip(Shared.BW, Shared.BD, Shared.BH), ip(0, Shared.BD, Shared.BH), Shared.BOX_RIM, Shared.OUT)
	# 内腔开口
	var bt := Shared.BT
	_quad(ip(bt, bt, Shared.BH), ip(Shared.BW - bt, bt, Shared.BH),
		ip(Shared.BW - bt, Shared.BD - bt, Shared.BH), ip(bt, Shared.BD - bt, Shared.BH), Shared.CAVITY, Shared.OUT)
	# 内壁（远侧两面）
	_quad(ip(Shared.BW - bt, bt, Shared.BH), ip(Shared.BW - bt, Shared.BD - bt, Shared.BH),
		ip(Shared.BW - bt, Shared.BD - bt, 0), ip(Shared.BW - bt, bt, 0), Shared.INNER_L, Shared.OUT)
	_quad(ip(bt, Shared.BD - bt, Shared.BH), ip(Shared.BW - bt, Shared.BD - bt, Shared.BH),
		ip(Shared.BW - bt, Shared.BD - bt, 0), ip(bt, Shared.BD - bt, 0), Shared.INNER_R, Shared.OUT)
	# 盒底
	_quad(ip(bt, bt, 0), ip(Shared.BW - bt, bt, 0),
		ip(Shared.BW - bt, Shared.BD - bt, 0), ip(bt, Shared.BD - bt, 0), Color("131109"))

	# 闭合时的盖板：从铰链向盒口前沿推进，盖住内腔
	var p: float = clampf((0.45 - open_t) / 0.45, 0.0, 1.0)
	if p > 0.06:
		var yf: float = Shared.BD * (1.0 - p)
		var zt := Shared.BH + Shared.LID_T
		_quad(ip(0, yf, zt), ip(Shared.BW, yf, zt),
			ip(Shared.BW, Shared.BD, zt), ip(0, Shared.BD, zt), Shared.LID_TOP, Shared.OUT)
		# 前沿与左沿厚度，避免与盒沿之间出现透空
		_quad(ip(0, yf, zt), ip(Shared.BW, yf, zt),
			ip(Shared.BW, yf, Shared.BH), ip(0, yf, Shared.BH), Shared.LID_EDGE, Shared.OUT)
		_quad(ip(0, yf, zt), ip(0, Shared.BD, zt),
			ip(0, Shared.BD, Shared.BH), ip(0, yf, Shared.BH), Shared.LID_EDGE, Shared.OUT)

# 盒盖可点击区域（父节点坐标，与绘制一致）
func lid_poly() -> PackedVector2Array:
	var L := sqrt(Shared.LID_LEAN * Shared.LID_LEAN + Shared.LID_H * Shared.LID_H)
	var th: float = deg_to_rad(LID_ANGLE) * open_t
	var dy := -cos(th) * L
	var dz := sin(th) * L
	return PackedVector2Array([
		ip(0, Shared.BD, Shared.BH), ip(Shared.BW, Shared.BD, Shared.BH),
		ip(Shared.BW, Shared.BD + dy, Shared.BH + dz), ip(0, Shared.BD + dy, Shared.BH + dz),
	])

# 闭合后的盒口盖板可点击区域
func top_poly() -> PackedVector2Array:
	var z := Shared.BH + Shared.LID_T
	return PackedVector2Array([
		ip(0, 0, z), ip(Shared.BW, 0, z), ip(Shared.BW, Shared.BD, z), ip(0, Shared.BD, z),
	])

# ---------------- 工具 ----------------
func ip(x: float, y: float, z: float) -> Vector2:
	return Shared.proj(x, y, z)

func _quad(a: Vector2, b: Vector2, c: Vector2, d: Vector2, fill: Color, line := Color(0, 0, 0, 0)) -> void:
	if absf((b - a).cross(c - a) + (c - a).cross(d - a)) < 1.0:
		return
	var pv := PackedVector2Array([a, b, c, d])
	draw_colored_polygon(pv, fill)
	if line.a > 0.0:
		var closed := pv.duplicate()
		closed.append(pv[0])
		draw_polyline(closed, line, 1.0, false)

func _line(x0: float, y0: float, x1: float, y1: float, col: Color) -> void:
	draw_line(Vector2(x0, y0), Vector2(x1, y1), col, 1.0, false)

func _paper(quad: Array, n: int) -> void:
	var p0: Vector2 = quad[0]
	var p1: Vector2 = quad[1]
	var p2: Vector2 = quad[2]
	var p3: Vector2 = quad[3]
	for i in range(n):
		var u := _rng.randf()
		var v := _rng.randf()
		var pt: Vector2 = p0.lerp(p1, u).lerp(p3.lerp(p2, u), v)
		var a := _rng.randf()
		var col: Color
		if _rng.randf() < 0.62:
			col = Color(0.06, 0.05, 0.03, 0.10 + 0.12 * a)
		else:
			col = Color(1.0, 0.97, 0.88, 0.05 + 0.07 * a)
		draw_rect(Rect2(floor(pt.x), floor(pt.y), 1, 1), col)

func _lid_crease(h0: Vector2, h1: Vector2, t1: Vector2, t0: Vector2, fy: float) -> void:
	var fx := 6.0 / Shared.BW
	var p00 := h0 + (h1 - h0) * fx + (t0 - h0) * fy
	var p10 := h1 + (h0 - h1) * fx + (t1 - h1) * fy
	var p11 := t1 + (t0 - t1) * fx + (h1 - t1) * fy
	var p01 := t0 + (t1 - t0) * fx + (h0 - t0) * fy
	var c := Color(0.10, 0.09, 0.06, 0.18)
	_line(p00.x, p00.y, p10.x, p10.y, c)
	_line(p10.x, p10.y, p11.x, p11.y, c)
	_line(p11.x, p11.y, p01.x, p01.y, c)
	_line(p01.x, p01.y, p00.x, p00.y, c)

func _text(s: String, x: float, y: float, sc: int, col: Color, tr := 1) -> void:
	var cx := x
	for i in s.length():
		var ch := s.substr(i, 1).to_upper()
		var g: Array = Shared.FONT.get(ch, Shared.FONT["?"])
		for r in range(7):
			var row: String = g[r]
			for c in range(5):
				if row[c] == "1":
					draw_rect(Rect2(cx + c * sc, y + r * sc, sc, sc), col)
		cx += float((5 + tr) * sc)

func _text_c(s: String, cx: float, y: float, sc: int, col: Color, tr := 1) -> void:
	_text(s, round(cx - Shared.text_width(s, sc, tr) * 0.5), y, sc, col, tr)
