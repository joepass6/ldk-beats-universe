@tool
extends Node2D
# 单盘磁带：本节点原点 = 磁带正面左下角，可在编辑器里直接选中拖动
# 绘制顺序由场景树顺序决定，越靠后的节点越在上层
# 外观沿用「磁带工坊」的设计：外壳 / 标签纸 / 面板 / 卷盘 / 色条 / 线条 六色可配，内置六套双色预设

const Shared := preload("res://shared.gd")

# 六套双色预设（与磁带工坊一致）：shell, label, face, reel, bar, ink
const PRESET_HEX := [
	["24242a", "f2d9a2", "8b8a56", "e8453c", "d93b2b", "121216"],  # AMBER 01
	["e6dcc6", "3b2a52", "a52a44", "efe5cf", "2a3f5e", "241a2e"],  # WINE 02
	["3f3a2a", "8a6fb0", "8c7338", "d9b678", "4d7fc4", "201a14"],  # VIOLET 03
	["2b5a58", "274a3d", "3c4aa4", "6fe3da", "3f6fdc", "0e1620"],  # TEAL 04
	["1c2b4d", "f2d84c", "2b8a86", "9fe8c9", "f06a46", "0d1424"],  # CITRUS 05
	["4c1b25", "3a1420", "f08a28", "f04a4a", "e83848", "1c0a10"],  # EMBER 06
]

@export_enum("Auto", "AMBER 01", "WINE 02", "VIOLET 03", "TEAL 04", "CITRUS 05", "EMBER 06", "Custom") var preset := 0
@export var col_shell := Color("24242a")
@export var col_label := Color("f2d9a2")
@export var col_face := Color("8b8a56")
@export var col_reel := Color("e8453c")
@export var col_bar := Color("d93b2b")
@export var col_ink := Color("121216")

# 旧字段：仅保留以兼容已保存的场景数据，不再参与绘制
@export var shell := 2
@export var selected := false
var highlight := false   # 鼠标悬停高亮（与选中同样式，运行时使用）
var draw_offset := Vector2.ZERO   # 运行时绘制偏移（拖动用），不写回节点 transform

func colors() -> Dictionary:
	if preset >= 1 and preset <= 6:
		return _preset(preset - 1)
	if preset == 7:
		return {
			"shell": col_shell, "label": col_label, "face": col_face,
			"reel": col_reel, "bar": col_bar, "ink": col_ink,
		}
	return _preset(get_index() % 6)

func _preset(i: int) -> Dictionary:
	var h: Array = PRESET_HEX[i]
	return {
		"shell": Color(h[0]), "label": Color(h[1]), "face": Color(h[2]),
		"reel": Color(h[3]), "bar": Color(h[4]), "ink": Color(h[5]),
	}

func _draw() -> void:
	draw_set_transform(draw_offset, 0.0, Vector2.ONE)

	var c := colors()
	var shell_c: Color = c.shell
	var ink: Color = c.ink
	var fw := Shared.FW
	var fh := Shared.FH
	var th := Shared.TH
	var lean := Shared.CASS_LEAN

	# 左侧厚度面
	_poly([
		lp(0, 0, 0), lp(0, th, 0),
		lp(0, lean + th, fh), lp(0, lean, fh)
	], shell_c.darkened(0.45), ink)
	# 顶面
	_poly([
		lp(0, lean, fh), lp(fw, lean, fh),
		lp(fw, lean + th, fh), lp(0, lean + th, fh)
	], shell_c.lightened(0.18), ink)
	# 正面
	_poly([cp(0, 0), cp(fw, 0), cp(fw, fh), cp(0, fh)], shell_c, ink)

	# 标签纸（含两条横线）
	_rect_iso(5.5, 30.7, 56.5, 37.0, c.label, ink)
	var line_col := Color(ink.r, ink.g, ink.b, 0.55) if _lum(c.label) > 0.5 else Color(0.94, 0.9, 0.81, 0.5)
	_rect_iso(7.3, 34.6, 54.7, 35.2, line_col)
	_rect_iso(7.3, 32.2, 54.7, 32.8, line_col)

	# 面板
	_rect_iso(5.5, 12.9, 56.5, 28.8, c.face, ink)
	_rect_iso(5.5, 28.1, 56.5, 28.8, c.face.lightened(0.16))

	# 两个卷盘凹槽 + 卷盘
	_reel(16.3, 20.4)
	_reel(45.6, 20.4)

	# 中央观察窗
	_rect_iso(23.7, 15.2, 38.3, 25.7, Color("c6c2b5"), ink)
	_rect_iso(24.2, 24.6, 37.8, 25.2, Color("a7a397"))

	# 底部色条（带斜纹）
	_rect_iso(5.5, 7.8, 56.5, 11.4, c.bar, ink)
	var hatch := Color(c.bar.r, c.bar.g, c.bar.b, 0.55)
	var u := 8.0
	while u < 55.0:
		draw_line(cp(u, 8.4), cp(u, 10.8), c.bar.darkened(0.35), 1.0, false)
		u += 3.0
	_rect_iso(5.5, 10.8, 56.5, 11.4, c.bar.lightened(0.2))

	# 四角螺丝
	_screw(2.8, 37.2)
	_screw(59.2, 37.2)
	_screw(2.8, 2.8)
	_screw(59.2, 2.8)

	# 高亮：整盘外轮廓一圈闭合白描边（含侧面厚度，不发光）
	if selected or highlight:
		draw_polyline(PackedVector2Array([
			cp(0, 0), cp(fw, 0), cp(fw, fh),
			lp(fw, lean + th, fh), lp(0, lean + th, fh),
			lp(0, th, 0), cp(0, 0),
		]), Shared.C_WHITE, 1.0, false)

	# 高亮箭头：跟着本节点一起动
	if selected or highlight:
		var a := lp(fw * 0.5, lean, fh + 4)
		_poly([Vector2(a.x - 6, a.y - 8), Vector2(a.x + 6, a.y - 8), Vector2(a.x, a.y + 1)], Shared.OUT)
		_poly([Vector2(a.x - 5, a.y - 8), Vector2(a.x + 5, a.y - 8), Vector2(a.x, a.y - 1)], Shared.C_WHITE)
		draw_rect(Rect2(a.x - 2, a.y - 14, 4, 7), Shared.C_WHITE)
		draw_rect(Rect2(a.x - 3, a.y - 15, 6, 1), Shared.OUT)
		draw_rect(Rect2(a.x - 3, a.y - 8, 1, 7), Shared.OUT)
		draw_rect(Rect2(a.x + 2, a.y - 8, 1, 7), Shared.OUT)

# 整盘可见轮廓（本地坐标，未叠加 draw_offset）：正面 + 顶面 + 左侧厚度
func hit_poly() -> PackedVector2Array:
	return PackedVector2Array([
		cp(0, 0), cp(Shared.FW, 0), cp(Shared.FW, Shared.FH),
		lp(Shared.FW, Shared.CASS_LEAN + Shared.TH, Shared.FH),
		lp(0, Shared.CASS_LEAN + Shared.TH, Shared.FH),
		lp(0, Shared.TH, 0),
	])

func _reel(cu: float, cv: float) -> void:
	var c := colors()
	_disc(cu, cv, 4.6, Color("101014"))
	_disc(cu, cv, 3.4, c.reel)
	_disc(cu, cv, 1.3, Color("191820"))

func _disc(cu: float, cv: float, r: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in range(16):
		var a := TAU * float(i) / 16.0
		pts.append(cp(cu + cos(a) * r, cv + sin(a) * r * 0.9))
	draw_colored_polygon(pts, col)

func _screw(cu: float, cv: float) -> void:
	var c := colors()
	_disc(cu, cv, 1.0, c.ink)
	_disc(cu, cv, 0.6, c.shell.lightened(0.16))

func _lum(c: Color) -> float:
	return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b

# ---------------- 局部等距 ----------------
func lp(u: float, yy: float, v: float) -> Vector2:
	return Vector2(round((u - yy) * Shared.ISO_SX), round(-(u + yy) * Shared.ISO_SY - v))

func cp(u: float, v: float) -> Vector2:
	return lp(u, Shared.CASS_LEAN * (v / Shared.FH), v)

func _poly(pts: Array, fill: Color, line := Color(0, 0, 0, 0)) -> void:
	var pv := PackedVector2Array(pts)
	draw_colored_polygon(pv, fill)
	if line.a > 0.0:
		var closed := pv.duplicate()
		closed.append(pv[0])
		draw_polyline(closed, line, 1.0, false)

func _rect_iso(u0: float, v0: float, u1: float, v1: float, col: Color, line := Color(0, 0, 0, 0)) -> void:
	_poly([cp(u0, v0), cp(u1, v0), cp(u1, v1), cp(u0, v1)], col, line)

func _cass_text(u0: float, v0: float, sc: float, col: Color, s: String) -> void:
	var cu := u0
	for i in s.length():
		var ch := s.substr(i, 1).to_upper()
		var g: Array = Shared.FONT.get(ch, Shared.FONT["?"])
		for r in range(7):
			var row: String = g[r]
			for c in range(5):
				if row[c] == "1":
					var u := cu + c * sc
					var v := v0 + float(6 - r) * sc
					_rect_iso(u, v, u + sc, v + sc, col)
		cu += 6.0 * sc
