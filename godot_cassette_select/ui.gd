@tool
extends Node2D
# 右侧预览窗 + 六行信息卡 + 底栏（显示内容由 main.gd 驱动）

const Shared := preload("res://shared.gd")

# 当前信息卡显示的数据（跟随鼠标悬停的磁带）
var cur := ["---", "--", "---", "---", "--- 首"]
# 机内磁带（只有真正装进磁带机的那盘才在这里，与信息卡无关）
var deck_loaded := false
var deck_name := "-"
var deck_index := "#00"
var deck_len := "90"
var deck_cols := {
	"shell": Color("3a3a44"), "label": Color("d9d3c2"),
	"ink": Color("1a1a20"), "bar": Color("6f7683"),
}
var status := "无磁带"
var load_bar := -1.0     # <0 表示不显示进度条
var bump_y := 0.0        # 换带时播放器的弹跳偏移
var slot_dy := 0.0       # 磁带仓内磁带的进出滑动
var door_t := 0.0        # 仓门开合进度：0 = 打开，1 = 合上
var bay_hi := false      # 拖拽悬停在磁带仓上时高亮
var playing := false
var box_count := 0       # 盒内磁带总数（由 main 写入）
var checkout_dialog := false    # 结账确认面板
var remove_dialog := false      # 删除磁带确认面板
var remove_name := "---"        # 待删除磁带名称（由 main 写入）
var flash_btn := -1             # 走带键按下反馈：-1 = 无
var flash_t := 0.0
var can_remove := false         # 当前是否有可删除的磁带（由 main 写入）
var _t := 0.0
var _lvl := [0.55, 0.45]

# 信息卡下方的「删除磁带」按钮（明确可见、可点击）
const REMOVE_BTN := Rect2(370, 310, 246, 24)

func _draw() -> void:
	_preview()
	_card()
	_remove_button()
	if checkout_dialog:
		_checkout_dialog()
	if remove_dialog:
		_remove_dialog()

func _ready() -> void:
	# 像素中文字体关掉抗锯齿与亚像素定位，保证点阵清晰
	_cjk.antialiasing = TextServer.FONT_ANTIALIASING_NONE
	_cjk.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED

func _process(delta: float) -> void:
	if Engine.is_editor_hint():
		return
	if flash_t > 0.0:
		flash_t -= delta
		if flash_t <= 0.0:
			flash_btn = -1
			queue_redraw()
	if playing:
		_t += delta
		_lvl[0] = clamp(0.45 + 0.30 * sin(_t * 9.0) + 0.20 * sin(_t * 23.0), 0.0, 1.0)
		_lvl[1] = clamp(0.35 + 0.30 * sin(_t * 7.0 + 1.7) + 0.20 * sin(_t * 19.0 + 0.5), 0.0, 1.0)
		queue_redraw()

func flash_transport(i: int) -> void:
	flash_btn = i
	flash_t = 0.16
	queue_redraw()

func set_bay_highlight(on: bool) -> void:
	if bay_hi == on:
		return
	bay_hi = on
	queue_redraw()

# 仓门开合（0 = 打开，1 = 合上），由 main 的装带/出仓动画驱动
func set_door(v: float) -> void:
	var nv := clampf(v, 0.0, 1.0)
	if is_equal_approx(door_t, nv):
		return
	door_t = nv
	queue_redraw()

func eject_anim() -> void:
	if Engine.is_editor_hint():
		return
	var tw := create_tween()
	tw.tween_method(_set_slot, 0.0, 12.0, 0.16)
	tw.tween_callback(Callable(self, "_slot_above"))

func _slot_above() -> void:
	_set_slot(-14.0)

func insert_anim() -> void:
	if Engine.is_editor_hint():
		return
	var tw := create_tween()
	tw.tween_method(_set_slot, -14.0, 0.0, 0.18).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_callback(Callable(self, "bump"))

func _set_slot(v: float) -> void:
	slot_dy = v
	queue_redraw()

# ---------------- 对外接口 ----------------
func set_track(d: Array, _cols: Dictionary) -> void:
	cur = d.duplicate()
	status = "就绪"
	load_bar = -1.0
	queue_redraw()

# 无选中时信息面板的空状态
func set_empty() -> void:
	cur = ["---", "--", "---", "---", "--- 首"]
	status = "无磁带"
	load_bar = -1.0
	queue_redraw()

# 机内磁带：只有装进磁带机时才显示在播放器里
func set_deck(d: Array, cols: Dictionary) -> void:
	deck_loaded = true
	deck_name = String(d[0])
	deck_index = String(d[1])
	deck_len = String(d[3]).substr(0, 2)
	deck_cols = cols.duplicate()
	queue_redraw()

func set_deck_empty() -> void:
	deck_loaded = false
	playing = false
	slot_dy = 0.0
	queue_redraw()

func set_status(s: String, t: float) -> void:
	status = s
	load_bar = t
	queue_redraw()

func bump() -> void:
	if Engine.is_editor_hint():
		return
	var tw := create_tween()
	tw.tween_method(_set_bump, 0.0, -3.0, 0.07)
	tw.tween_method(_set_bump, -3.0, 0.0, 0.12)

func _set_bump(v: float) -> void:
	bump_y = v
	queue_redraw()

func _lum(c: Color) -> float:
	return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b

# ---------------- 工具 ----------------
func _rect(x: float, y: float, w: float, h: float, col: Color) -> void:
	draw_rect(Rect2(x, y, w, h), col)

func _frame(x: float, y: float, w: float, h: float, col: Color) -> void:
	draw_rect(Rect2(x, y, w, 1), col)
	draw_rect(Rect2(x, y + h - 1, w, 1), col)
	draw_rect(Rect2(x, y, 1, h), col)
	draw_rect(Rect2(x + w - 1, y, 1, h), col)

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

# 中文标题用像素 CJK 字体；纯 ASCII 仍走 5x7 点阵，保持像素味
const CJK := preload("res://fonts/fusion12_zh_hans.woff2")
var _cjk: FontFile = CJK

func _has_wide(s: String) -> bool:
	for i in s.length():
		if s.unicode_at(i) > 127:
			return true
	return false

func _fit(s: String, max_w: float, size: int) -> String:
	if _cjk.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x <= max_w:
		return s
	var out := s
	while out.length() > 1 and _cjk.get_string_size(out + "…", HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > max_w:
		out = out.substr(0, out.length() - 1)
	return out + "…"

func _text_val(s: String, x: float, y: float, col: Color, max_w: float) -> void:
	if _has_wide(s):
		draw_string(_cjk, Vector2(x, y + 11), _fit(s, max_w, 12), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, col)
	else:
		_text(s, x, y, 1, col)

func _text_label(s: String, x: float, y: float, w: float, h: float, col: Color) -> void:
	if _has_wide(s):
		var t := _fit(s, w - 6.0, 10)
		var tw := _cjk.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 10).x
		draw_string(_cjk, Vector2(x + (w - tw) * 0.5, y + h - 1), t, HORIZONTAL_ALIGNMENT_LEFT, -1, 10, col)
	else:
		_text_c(s, x + w * 0.5, y + 1, 1, col)

# 中文像素字体的通用绘制：x 为左端，baseline 为基线
func _cjk_text(s: String, x: float, baseline: float, size: int, col: Color) -> void:
	draw_string(_cjk, Vector2(x, baseline), s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)

func _cjk_w(s: String, size: int) -> float:
	return _cjk.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x

func _cjk_c(s: String, cx: float, baseline: float, size: int, col: Color) -> void:
	_cjk_text(s, cx - _cjk_w(s, size) * 0.5, baseline, size, col)

# ---------------- 右上播放器（写实收录机布局，像素重绘） ----------------
# ---------------- 右上：磁带机（只显示真正装进机内的那盘） ----------------
func _preview() -> void:
	var px := 370.0
	var py := 66.0
	var pw := 246.0
	var ph := 130.0
	# 机箱与面板
	_rect(px, py, pw, ph, Color("6b644f"))
	_frame(px, py, pw, ph, Shared.OUT)
	_rect(px + 1, py + 1, pw - 2, 1, Color("8f8670"))
	_rect(px + 1, py + ph - 2, pw - 2, 1, Color("47412f"))
	_rect(px + 4, py + 4, pw - 8, ph - 8, Shared.PAPER_D)
	_frame(px + 4, py + 4, pw - 8, ph - 8, Color("8f8670"))
	# 四角螺丝
	_screw(px + 8, py + 8)
	_screw(px + pw - 12, py + 8)
	_screw(px + 8, py + ph - 12)
	_screw(px + pw - 12, py + ph - 12)
	# 顶部铭牌与电源灯
	_cjk_text("磁带卡座", px + 16, py + 17, 10, Color("4a4436"))
	_text("CS-12", px + pw - 54, py + 10, 1, Color("6b644f"))
	_rect(px + pw - 22, py + 10, 4, 4, Shared.C_GREEN if deck_loaded else Color("4a3a2c"))
	_frame(px + pw - 22, py + 10, 4, 4, Shared.OUT)

	# 前开门磁带仓
	var bx := px + 10.0
	var by := py + 20.0
	var bw := pw - 20.0
	var bh := 56.0
	_rect(bx, by, bw, bh, Color("47412f"))
	_frame(bx, by, bw, bh, Shared.OUT)
	_rect(bx + 1, by + 1, bw - 2, bh - 2, Shared.CAVITY)
	_rect(bx + 2, by + 2, bw - 4, 3, Color(0, 0, 0, 0.55))
	if deck_loaded:
		_cassette(bx + 5.0, by + 9.0 + slot_dy, bw - 10.0, bh - 18.0)
	else:
		_empty_bay(bx + 5.0, by + 9.0, bw - 10.0, bh - 18.0)
	# 仓门：从仓口上沿往下合，合上后压暗仓内磁带
	if door_t > 0.01:
		var dh: float = floor(bh * door_t)
		_rect(bx + 1, by + 1, bw - 2, dh, Color(0.03, 0.05, 0.07, 0.52 * door_t))
		_rect(bx + 1, by + dh, bw - 2, 2, Shared.BOX_RIM_D)
		_rect(bx + 1, by + dh + 2, bw - 2, 1, Color(0, 0, 0, 0.45))
		if door_t > 0.55:
			_rect(bx + bw * 0.5 - 13, by + dh - 6, 26, 3, Shared.BOX_RIM_D)
			_frame(bx + bw * 0.5 - 13, by + dh - 6, 26, 3, Shared.OUT)
	# 玻璃反光
	for i in range(3):
		var gx := bx + 18.0 + i * 11.0
		draw_line(Vector2(gx, by + bh - 7), Vector2(gx + 24, by + 5), Color(1, 1, 1, 0.09), 1.0, false)
	if bay_hi:
		_frame(bx + 1, by + 1, bw - 2, bh - 2, Shared.C_CYAN)
		_rect(bx + 2, by + 2, bw - 4, 1, Color(0.29, 0.86, 0.82, 0.30))

	# 电平表 / 机械计数器 / 音量旋钮
	_meters(px + 12.0, py + 82.0)
	_counter(px + 138.0, py + 80.0)
	_knob(px + 214.0, py + 108.0)
	# 走带按键：倒带 / 播放 / 停止 / 快进 / 弹出
	_transport(px + 10.0, py + 108.0)

# ---------------- 走带按键 ----------------
func _transport(x: float, y: float) -> void:
	var bw := 34.0
	var gap := 4.0
	for i in range(5):
		_deck_btn(x + i * (bw + gap), y, bw, 18.0, i)

func _deck_btn(x: float, y: float, w: float, h: float, i: int) -> void:
	var down := flash_btn == i
	var fill: Color = Shared.C_GRAYBTN_D if down else Shared.C_GRAYBTN
	_rect(x + 1, y, w - 2, h, fill)
	_rect(x, y + 1, w, h - 2, fill)
	_frame(x, y, w, h, Shared.OUT)
	if not down:
		_rect(x + 2, y + 1, w - 4, 1, Color("cdc5ac"))
	var cx := x + w * 0.5
	var cy := y + h * 0.5 + (1.0 if down else 0.0)
	match i:
		0:  # REW
			_tri(Vector2(cx + 1, cy), Vector2(cx + 7, cy - 5), Vector2(cx + 7, cy + 5), Shared.C_INK)
			_tri(Vector2(cx - 7, cy), Vector2(cx - 1, cy - 5), Vector2(cx - 1, cy + 5), Shared.C_INK)
		1:  # PLAY
			if playing:
				_rect(x + 2, y + 1, w - 4, 2, Shared.C_GREEN)
			_tri(Vector2(cx - 3, cy - 5), Vector2(cx - 3, cy + 5), Vector2(cx + 6, cy), Shared.C_GREEN if playing else Shared.C_INK)
		2:  # STOP
			_rect(cx - 4, cy - 4, 8, 8, Shared.C_INK)
		3:  # FF
			_tri(Vector2(cx - 7, cy), Vector2(cx - 1, cy - 5), Vector2(cx - 1, cy + 5), Shared.C_INK)
			_tri(Vector2(cx - 1, cy), Vector2(cx + 5, cy - 5), Vector2(cx + 5, cy + 5), Shared.C_INK)
		4:  # EJECT
			_tri(Vector2(cx, cy - 6), Vector2(cx - 6, cy + 2), Vector2(cx + 6, cy + 2), Shared.C_INK)
			_rect(cx - 6, cy + 3, 12, 3, Shared.C_INK)

func _tri(a: Vector2, b: Vector2, c: Vector2, col: Color) -> void:
	draw_colored_polygon(PackedVector2Array([a, b, c]), col)

func _cassette(x: float, y: float, w: float, h: float) -> void:
	var oy := bump_y
	var shell_col: Color = deck_cols.get("shell", Shared.SHELL_CREAM)
	var label_col: Color = deck_cols.get("label", Shared.C_LABELBG)
	var bar_col: Color = deck_cols.get("bar", Shared.C_VAL)
	var label_ink := Shared.C_INK if _lum(label_col) > 0.5 else Shared.C_LABELBG
	var bar_ink := Shared.C_LABELBG if _lum(bar_col) < 0.5 else Shared.C_INK

	_rect(x, y, w, h, shell_col)
	_frame(x, y, w, h, Shared.OUT)
	# 标签条
	_rect(x + 3, y + 3 + oy, w - 6, 9, label_col)
	_rect(x + 3, y + 11 + oy, w - 6, 1, Shared.BOX_RIM_D)
	_text_label(deck_name, x + 3, y + 3 + oy, w - 6, 9, label_ink)	# 左侧 A SIDE
	_rect(x + 3, y + 14 + oy, 30, h - 17, bar_col)
	_frame(x + 3, y + 14 + oy, 30, h - 17, Shared.OUT)
	_text("A", x + 6, y + 15 + oy, 1, bar_ink)
	_cjk_text("面", x + 9, y + 31 + oy, 9, bar_ink)
	# 卷盘窗
	var rx := x + 36.0
	var rw := w - 88.0
	_rect(rx, y + 14 + oy, rw, h - 17, Shared.CAVITY)
	_frame(rx, y + 14 + oy, rw, h - 17, Shared.OUT)
	var cy := y + 14 + oy + (h - 17) * 0.5
	for rc in [rx + rw * 0.25, rx + rw * 0.75]:
		draw_circle(Vector2(rc, cy), 5.0, Shared.C_GRAYBTN)
		draw_circle(Vector2(rc, cy), 2.0, Shared.C_INK)
		if playing:
			var a := _t * 6.0
			draw_line(Vector2(rc, cy), Vector2(rc + cos(a) * 4.0, cy + sin(a) * 4.0), Shared.C_LABELBG, 1.0, false)
	_rect(rx + rw * 0.34, cy - 1, rw * 0.32, 2, Shared.C_INK)
	# 右侧时长
	_rect(x + w - 48, y + 14 + oy, 44, h - 17, bar_col.darkened(0.18))
	_frame(x + w - 48, y + 14 + oy, 44, h - 17, Shared.OUT)
	_text_c(deck_len, x + w - 26, y + 16 + oy, 2, bar_ink)

func _empty_bay(x: float, y: float, w: float, h: float) -> void:
	_rect(x, y, w, h, Color("0b0d11"))
	_frame(x, y, w, h, Color("23262c"))
	var cy := y + h * 0.5
	for k in [0.3, 0.7]:
		var cx: float = x + w * k
		draw_circle(Vector2(cx, cy), 7.0, Color("171a1f"))
		draw_circle(Vector2(cx, cy), 4.0, Color("2b3037"))
		draw_circle(Vector2(cx, cy), 1.0, Color("08090b"))
	_cjk_c("空仓", x + w * 0.5, y + h - 4, 10, Color("5e6672"))

func _meters(x: float, y: float) -> void:
	_cjk_text("左", x - 1, y + 8, 8, Color("4a4436"))
	_cjk_text("右", x - 1, y + 17, 8, Color("4a4436"))
	var lmax := 0
	var rmax := 0
	if deck_loaded and playing:
		lmax = int(round(18.0 * _lvl[0]))
		rmax = int(round(18.0 * _lvl[1]))
	for i in range(18):
		var l := Color("7d765f")
		if i < lmax:
			l = Shared.C_GREEN if i < 13 else Shared.C_CYAN
		_rect(x + 10 + i * 6, y, 4, 6, l)
		var r := Color("7d765f")
		if i < rmax:
			r = Shared.C_GREEN if i < 13 else Shared.C_CYAN
		_rect(x + 10 + i * 6, y + 9, 4, 6, r)
	_rect(x + 10, y + 18, 108, 1, Color("6b644f"))

func _counter(x: float, y: float) -> void:
	var w := 60.0
	var h := 18.0
	_rect(x, y, w, h, Shared.CAVITY)
	_frame(x, y, w, h, Shared.OUT)
	_rect(x + 1, y + 1, w - 2, 1, Color("343026"))
	var d := "0000"
	if deck_loaded:
		d = String(deck_index).trim_prefix("#").pad_zeros(4)
	_text_c(d, x + w * 0.5, y + 3, 2, Shared.C_LABELBG)
	_rect(x + w * 0.5 - 1, y + 2, 1, h - 4, Color("2a2620"))
	# 复位键
	var rx := x + w + 4.0
	_rect(rx, y, 28, h, Shared.BOX_RIM_D)
	_frame(rx, y, 28, h, Shared.OUT)
	_rect(rx + 2, y + 2, 24, 1, Color("cdc5ac"))
	_cjk_c("复位", rx + 14, y + 13, 9, Color("2a2620"))

func _knob(cx: float, cy: float) -> void:
	draw_circle(Vector2(cx, cy), 9.0, Color("47412f"))
	draw_circle(Vector2(cx, cy), 8.0, Shared.C_GRAYBTN_D)
	draw_circle(Vector2(cx, cy), 6.0, Shared.BOX_RIM_D)
	draw_circle(Vector2(cx, cy), 4.0, Shared.C_GRAYBTN)
	_rect(cx - 1, cy - 6, 2, 5, Shared.C_INK)
	_cjk_c("音量", cx, cy + 19, 9, Color("4a4436"))

func _screw(x: float, y: float) -> void:
	_rect(x, y, 4, 4, Color("7d7560"))
	_rect(x + 1, y + 1, 2, 2, Color("4a4436"))
	_rect(x + 1, y + 1, 1, 1, Color("c9c1a8"))

# ---------------- 右下信息卡 ----------------
func _card() -> void:
	var px := 370.0
	var py := 202.0
	var pw := 246.0
	var ph := 106.0
	_rect(px, py, pw, ph, Shared.PAPER)
	_frame(px, py, pw, ph, Shared.OUT)
	_rect(px + 1, py + 1, pw - 2, 1, Shared.PAPER_L)

	var rows := [
		["曲目", cur[0]],
		["编号", cur[1]],
		["风格", cur[2]],
		["时长", cur[3]],
		["曲目数", cur[4]],
		["状态", status],
	]
	for i in range(rows.size()):
		var y := py + 7.0 + i * 15.0
		_cjk_text(rows[i][0], px + 10, y + 11, 10, Shared.C_INK)
		_text_val(rows[i][1], px + 82, y, Shared.C_VAL, pw - 90)
		if i < rows.size() - 1:
			_rect(px + 6, y + 11, pw - 12, 1, Shared.PAPER_D)

	# LOAD 分段进度条（展开在信息卡下沿）
	if load_bar >= 0.0:
		var bx := px + 10.0
		var bw := pw - 20.0
		var by := py + 91.0
		var n := 12
		var segw := bw / n
		var filled := int(round(load_bar * n))
		_rect(bx, by, bw, 3, Color("b6ae96"))
		for i in n:
			_rect(bx + i * segw, by, segw - 1.0, 3, Shared.C_VAL if i < filled else Color("c9c2ab"))
		if load_bar < 1.0:
			_cjk_text("正在读取磁带…", px + 10, py + 105, 9, Shared.C_INK)

# ---------------- 删除按钮（常驻可见） ----------------
func remove_btn_rect() -> Rect2:
	return REMOVE_BTN

func _remove_button() -> void:
	var r := REMOVE_BTN
	var on := can_remove
	var fill := Color("7a2f31") if on else Color("20242b")
	_rect(r.position.x, r.position.y, r.size.x, r.size.y, fill)
	_frame(r.position.x, r.position.y, r.size.x, r.size.y, Color("2a0f10") if on else Shared.C_LINE)
	_rect(r.position.x + 1, r.position.y + 1, r.size.x - 2, 1, Color("b25a5c") if on else Color("2c313b"))
	# 像素垃圾桶图标
	var ix := r.position.x + 22.0
	var iy := r.position.y + 8.0
	var ic := Shared.C_WHITE if on else Shared.C_MUTED2
	_rect(ix - 6, iy, 13, 2, ic)
	_rect(ix - 2, iy - 2, 5, 2, ic)
	_rect(ix - 5, iy + 3, 11, 2, ic)
	_rect(ix - 5, iy + 6, 11, 9, ic)
	_rect(ix - 2, iy + 8, 1, 5, fill)
	_rect(ix + 2, iy + 8, 1, 5, fill)
	_cjk_c("删除磁带", r.position.x + r.size.x * 0.5 + 10, r.position.y + 17, 12, Shared.C_WHITE if on else Shared.C_MUTED2)

# ---------------- 删除确认 ----------------
func _remove_dialog() -> void:
	var px := 130.0
	var py := 62.0
	var pw := 340.0
	var ph := 150.0
	_rect(px, py, pw, ph, Shared.C_BAND)
	_frame(px, py, pw, ph, Shared.C_LINE)
	_rect(px, py, pw, 18, Shared.C_CYAN_D)
	_cjk_c("删除磁带", px + pw * 0.5, py + 14, 12, Shared.C_WHITE)

	_cjk_text("磁带名称", px + 16, py + 37, 10, Shared.C_MUTED)
	_text_val(remove_name, px + 110, py + 30, Shared.C_VAL, pw - 126)
	_cjk_text("确定要从磁带盒里", px + 16, py + 57, 10, Shared.C_MUTED)
	_cjk_text("删除这盘磁带吗？", px + 16, py + 71, 10, Shared.C_MUTED)
	_cjk_text("[Del / 右键]", px + 16, py + 89, 9, Shared.C_GREEN)

	_rect(px + 10, py + 96, 150, 24, Shared.C_GRAYBTN)
	_frame(px + 10, py + 96, 150, 24, Shared.OUT)
	_rect(px + 12, py + 98, 146, 1, Color("a6afba"))
	_cjk_c("取消", px + 85, py + 112, 11, Color("12151a"))
	_rect(px + 170, py + 96, 160, 24, Shared.C_CYAN)
	_frame(px + 170, py + 96, 160, 24, Shared.OUT)
	_rect(px + 172, py + 98, 156, 1, Color("9df2ec"))
	_cjk_c("删除", px + 250, py + 112, 11, Color("062a2a"))

# ---------------- 结账 ----------------
func _checkout_dialog() -> void:
	var px := 130.0
	var py := 62.0
	var pw := 340.0
	var ph := 150.0
	_rect(px, py, pw, ph, Shared.C_BAND)
	_frame(px, py, pw, ph, Shared.C_LINE)
	_rect(px, py, pw, 18, Shared.C_CYAN_D)
	_cjk_c("结账", px + pw * 0.5, py + 14, 12, Shared.C_WHITE)
	_cjk_text("盒内磁带", px + 16, py + 37, 10, Shared.C_MUTED)
	_text(str(box_count), px + 170, py + 30, 1, Shared.C_CYAN)
	_cjk_text("已选", px + 16, py + 51, 10, Shared.C_MUTED)
	_text_val(String(cur[0]), px + 170, py + 44, Shared.C_VAL, pw - 190)
	_cjk_text("确认结账？", px + 16, py + 69, 10, Shared.C_GREEN)
	_rect(px + 30, py + 96, 120, 24, Shared.C_CYAN)
	_frame(px + 30, py + 96, 120, 24, Shared.OUT)
	_cjk_c("确认", px + 90, py + 112, 11, Color("062a2a"))
	_rect(px + 190, py + 96, 120, 24, Shared.C_GRAYBTN)
	_frame(px + 190, py + 96, 120, 24, Shared.OUT)
	_cjk_c("取消", px + 250, py + 112, 11, Color("12151a"))
