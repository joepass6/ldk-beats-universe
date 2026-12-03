@tool
extends Node2D
# 盒体前层：近侧盒沿、盒沿内阴影、近侧外壁、底带、纸纤维、边角磨损、选中箭头
# 画在磁带节点之后，保证前排磁带下半截被盒沿挡住

const Shared := preload("res://shared.gd")

var _rng := RandomNumberGenerator.new()
var open_t := 1.0   # 由 main 每帧同步盖子开合进度（1=开，0=合）

func _draw() -> void:
	_rng.seed = 20261201
	var bt := Shared.BT
	# 近侧盒沿（盖住磁带下缘）
	_quad(ip(0, 0, Shared.BH), ip(Shared.BW, 0, Shared.BH),
		ip(Shared.BW, bt, Shared.BH), ip(0, bt, Shared.BH), Shared.BOX_RIM, Shared.OUT)
	_quad(ip(0, 0, Shared.BH), ip(bt, 0, Shared.BH),
		ip(bt, Shared.BD, Shared.BH), ip(0, Shared.BD, Shared.BH), Shared.BOX_RIM, Shared.OUT)
	# 盒沿内侧阴影，把磁带压进盒内
	_quad(ip(bt, bt, Shared.BH), ip(Shared.BW - bt, bt, Shared.BH),
		ip(Shared.BW - bt, bt + 4, Shared.BH), ip(bt, bt + 4, Shared.BH), Color(0.10, 0.08, 0.05, 0.42))
	_quad(ip(bt, bt, Shared.BH), ip(bt + 4, bt, Shared.BH),
		ip(bt + 4, Shared.BD - bt, Shared.BH), ip(bt, Shared.BD - bt, Shared.BH), Color(0.10, 0.08, 0.05, 0.30))
	# 近侧外壁
	_quad(ip(0, 0, Shared.BH), ip(0, Shared.BD, Shared.BH),
		ip(0, Shared.BD, 0), ip(0, 0, 0), Shared.BOX_L, Shared.OUT)
	_quad(ip(0, 0, Shared.BH), ip(Shared.BW, 0, Shared.BH),
		ip(Shared.BW, 0, 0), ip(0, 0, 0), Shared.BOX_R, Shared.OUT)
	# 外壁底部暗带
	_quad(ip(0, 0, 5), ip(0, Shared.BD, 5), ip(0, Shared.BD, 0), ip(0, 0, 0), Shared.BOX_BAND, Shared.OUT)
	_quad(ip(0, 0, 5), ip(Shared.BW, 0, 5), ip(Shared.BW, 0, 0), ip(0, 0, 0), Shared.BOX_BAND, Shared.OUT)
	# 纸纤维、压折线
	_paper([ip(0, 0, Shared.BH), ip(0, Shared.BD, Shared.BH), ip(0, Shared.BD, 0), ip(0, 0, 0)], 80)
	_paper([ip(0, 0, Shared.BH), ip(Shared.BW, 0, Shared.BH), ip(Shared.BW, 0, 0), ip(0, 0, 0)], 120)
	_paper([ip(0, 0, Shared.BH), ip(Shared.BW, 0, Shared.BH), ip(Shared.BW, bt, Shared.BH), ip(0, bt, Shared.BH)], 40)
	_line(ip(0, 0, 5).x, ip(0, 0, 5).y, ip(Shared.BW, 0, 5).x, ip(Shared.BW, 0, 5).y, Color(0, 0, 0, 0.20))
	_line(ip(0, 0, 5).x, ip(0, 0, 5).y, ip(0, Shared.BD, 5).x, ip(0, Shared.BD, 5).y, Color(0, 0, 0, 0.16))
	# 边角磨损
	_wear_corner(ip(0, 0, Shared.BH))
	_wear_corner(ip(Shared.BW, 0, Shared.BH))
	_wear_corner(ip(0, 0, 0))
	# 合盖后：立体等距盒（顶面 + 盒沿厚度 + 侧壁），按钮嵌在顶面上
	if open_t <= 0.12:
		_draw_closed()
		_button_iso()

func _draw_closed() -> void:
	var zt := Shared.BH + Shared.LID_T
	# 右侧壁（远）与前壁（近）
	_quad(ip(Shared.BW, Shared.BD, 0), ip(Shared.BW, Shared.BD, Shared.BH),
		ip(Shared.BW, 0, Shared.BH), ip(Shared.BW, 0, 0), Shared.BOX_R, Shared.OUT)
	_quad(ip(0, 0, 0), ip(0, 0, Shared.BH), ip(Shared.BW, 0, Shared.BH),
		ip(Shared.BW, 0, 0), Shared.BOX_L, Shared.OUT)
	# 顶面
	_quad(ip(0, 0, zt), ip(Shared.BW, 0, zt), ip(Shared.BW, Shared.BD, zt),
		ip(0, Shared.BD, zt), Shared.BOX_RIM, Shared.OUT)
	# 盒沿厚度（右沿 + 前沿）
	_quad(ip(Shared.BW, 0, zt), ip(Shared.BW, Shared.BD, zt),
		ip(Shared.BW, Shared.BD, Shared.BH), ip(Shared.BW, 0, Shared.BH), Shared.BOX_RIM_D, Shared.OUT)
	_quad(ip(0, 0, zt), ip(Shared.BW, 0, zt), ip(Shared.BW, 0, Shared.BH),
		ip(0, 0, Shared.BH), Shared.BOX_RIM_D, Shared.OUT)

# ---------------- 工具 ----------------
func ip(x: float, y: float, z: float) -> Vector2:
	return Shared.proj(x, y, z)

# 盖面按钮：与盒盖顶面同一等距平面（斜四边形 + 等距字），不是贴在斜面上的正矩形
const BTN_U0 := 81.0
const BTN_V0 := 28.0
const BTN_U1 := 231.0
const BTN_V1 := 92.0
const BTN_H := 3.0

# 按钮顶面四角（屏幕坐标），main 用它做点击判定
func checkout_poly() -> PackedVector2Array:
	var z := Shared.BH + Shared.LID_T + BTN_H
	return PackedVector2Array([
		ip(BTN_U0, BTN_V0, z), ip(BTN_U1, BTN_V0, z),
		ip(BTN_U1, BTN_V1, z), ip(BTN_U0, BTN_V1, z),
	])

func _button_iso() -> void:
	var zt := Shared.BH + Shared.LID_T
	var ztop := zt + BTN_H
	var a := ip(BTN_U0, BTN_V0, ztop)
	var b := ip(BTN_U1, BTN_V0, ztop)
	var c := ip(BTN_U1, BTN_V1, ztop)
	var d := ip(BTN_U0, BTN_V1, ztop)
	# 投影阴影（向近侧偏 2px）
	var sh := Vector2(2, 2)
	_quad(a + sh, b + sh, c + sh, d + sh, Color(0, 0, 0, 0.22))
	# 近侧两个立面：按钮厚度
	_quad(a, b, ip(BTN_U1, BTN_V0, zt), ip(BTN_U0, BTN_V0, zt), Shared.PAPER_D, Shared.OUT)
	_quad(a, ip(BTN_U0, BTN_V0, zt), ip(BTN_U0, BTN_V1, zt), d, Shared.PAPER_D.darkened(0.14), Shared.OUT)
	# 顶面
	_quad(a, b, c, d, Shared.PAPER_L, Shared.OUT)
	# 远侧两条边高光、近侧两条边压暗（同一等距角度）
	_line(b.x, b.y, c.x, c.y, Color("ffffff"))
	_line(c.x, c.y, d.x, d.y, Color("ffffff"))
	_line(a.x, a.y, b.x, b.y, Color(0, 0, 0, 0.18))
	_line(a.x, a.y, d.x, d.y, Color(0, 0, 0, 0.18))
	# 等距中文：文字块跟随盖面倾斜，两行按按钮中心对齐
	var uc := (BTN_U0 + BTN_U1) * 0.5
	_iso_cjk("结账", uc - 24.0, 82.0, 24.0, Shared.C_INK, ztop)
	_iso_cjk("点击…", uc - 27.0, 52.0, 18.0, Color("8a7a52"), ztop)

# 中文像素字体：用仿射变换把文字压到盒盖的等距平面上
var _cjk_font: FontFile = preload("res://fonts/fusion12_zh_hans.woff2")

func _ready() -> void:
	_cjk_font.antialiasing = TextServer.FONT_ANTIALIASING_NONE
	_cjk_font.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED

func _iso_cjk(s: String, u0: float, v0: float, size: float, col: Color, z: float) -> void:
	var xf := Transform2D(
		Vector2(Shared.ISO_SX, -Shared.ISO_SY),
		Vector2(Shared.ISO_SX, Shared.ISO_SY),
		ip(u0, v0, z))
	draw_set_transform_matrix(xf)
	draw_string(_cjk_font, Vector2(0, size), s, HORIZONTAL_ALIGNMENT_LEFT, -1, int(round(size)), col)
	draw_set_transform_matrix(Transform2D.IDENTITY)

func _quad(a: Vector2, b: Vector2, c: Vector2, d: Vector2, fill: Color, line := Color(0, 0, 0, 0)) -> void:
	if absf((b - a).cross(c - a) + (c - a).cross(d - a)) < 1.0:
		return
	var pv := PackedVector2Array([a, b, c, d])
	draw_colored_polygon(pv, fill)
	if line.a > 0.0:
		var closed := pv.duplicate()
		closed.append(pv[0])
		draw_polyline(closed, line, 1.0, false)

func _poly(pts: Array, fill: Color) -> void:
	draw_colored_polygon(PackedVector2Array(pts), fill)

func _rect(x: float, y: float, w: float, h: float, col: Color) -> void:
	draw_rect(Rect2(x, y, w, h), col)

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

func _wear_corner(p: Vector2) -> void:
	_rect(p.x - 2, p.y - 1, 2, 1, Color(0.93, 0.90, 0.80, 0.55))
	_rect(p.x + 1, p.y - 1, 1, 2, Color(0.93, 0.90, 0.80, 0.40))
	_rect(p.x - 3, p.y, 1, 1, Color(0.08, 0.07, 0.05, 0.35))
