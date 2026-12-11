extends Node2D
# 复古像素风「磁带选择」界面（640x360 逻辑分辨率，整数倍放大）
# 交互：开合盒盖、左右键/点击选带、右键/Delete 删除磁带、拖拽装带、
# 拖磁带到收录机装入（跟随鼠标、磁带仓高亮、换带滑动、播放）

const Shared := preload("res://shared.gd")

const TRACKS := {
	"Tape_01": ["MIDNIGHT RUN", "#01", "SYNTHWAVE", "60 分钟", "10 首"],
	"Tape_02": ["PAPER MOON", "#02", "LO-FI", "90 分钟", "14 首"],
	"Tape_03": ["CITY LIGHTS", "#06", "CITY POP", "60 分钟", "9 首"],
	"Tape_04": ["RAIN TAPE", "#07", "LO-FI", "90 分钟", "12 首"],
	"Tape_05": ["NEON DRIVE", "#03", "SYNTHWAVE", "90 分钟", "12 首"],
	"Tape_06": ["STAR DUST", "#04", "AMBIENT", "60 分钟", "8 首"],
	"Tape_07": ["ARCADE DREAM", "#05", "CHIPTUNE", "45 分钟", "11 首"],
	"Tape_08": ["SLOW MOTION", "#08", "DOWNTEMPO", "90 分钟", "10 首"],
	"Tape_09": ["BLUE HOUR", "#09", "AMBIENT", "60 分钟", "7 首"],
	"Tape_10": ["NIGHT WALK", "#10", "SYNTHWAVE", "90 分钟", "13 首"],
	"Tape_11": ["SUNSET LOOP", "#11", "CHILL", "60 分钟", "9 首"],
	"Tape_12": ["FIRST LIGHT", "#12", "AMBIENT", "45 分钟", "6 首"],
}

@export var selected_lift := 22.0   # 悬停/选中上抬幅度（像素）
const LOAD_TIME := 1.3

var _shot_path := ""

var _box_items: Array = []      # 编曲库放进来的磁带数据
var _box_data := {}             # 节点名 → 盒子数据
var _box_rev := ""              # 上次读取的盒子数据版本（站点写入时更新）
var _box_poll := 0.0            # 轮询计时
var _active: Array = []         # 当前盒内实际存在的磁带节点
var _audio_cache := {}          # 音频 URL → AudioStream
var _web_audio := false         # Web 上直接用站点 <audio> 播同一份音频（不受跨域限制）
var _web_origin := ""
var _web_url := ""
var _audio_unlocked := false
var _web_ok_cb: JavaScriptObject = null
var _web_err_cb: JavaScriptObject = null
var _autotest := false
var _dbg := false
var _dbg_t := 0.0
var _dbg_last := []

var _tapes: Array = []
var _order: Array = []
var _base_y := {}
var _sel: Node2D = null
var _loading := false
var _load_t := 0.0
var _dragging: Node2D = null
var _remove_target := ""   # 待删除磁带的节点名（确认后从盒子数据里移除）
var _busy := false   # 装带/出仓动画播放期间锁住所有操作
var _animating: Node2D = null   # 正在做位移/装入动画的磁带（不算拿起，但兜底扫描要跳过它）
var _drag_from := Vector2.ZERO
var _press_pos := Vector2.ZERO
var _moved := false
var _drag_over := false
var _hover: Node2D = null
var _sfx_on := true
var _lid_open := true
var _lid_busy := false
var _deck_tape: Node2D = null
var _click: AudioStreamPlayer
var _clunk: AudioStreamPlayer
var _beep: AudioStreamPlayer
var _creak: AudioStreamPlayer
var _thud: AudioStreamPlayer
var _insert: AudioStreamPlayer
var _bounce: AudioStreamPlayer
var _eject: AudioStreamPlayer
var _rewind: AudioStreamPlayer
var _stop_sfx: AudioStreamPlayer
var _music: AudioStreamPlayer
var _music_paused := false
var _music_a: AudioStream
var _music_b: AudioStream

@onready var _ui: Node2D = $UI
@onready var _tapes_root: Node2D = $Tapes
@onready var _box_back: Node2D = $BoxBack
@onready var _box_front: Node2D = $BoxFront

func _ready() -> void:
	_ui.z_index = 10
	$Scanlines.z_index = 12
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shot="):
			_shot_path = a.substr(7)

	for c in _tapes_root.get_children():
		if c is Node2D:
			_tapes.append(c)
			_base_y[c] = c.position.y
	# 盒内的磁带来自「编曲库 → 放入磁带盒」（Web 上读 site 的 localStorage）
	_box_items = _read_box()
	_apply_box()
	_box_rev = _read_box_rev()

	_setup_audio()
	_web_audio = OS.has_feature("web")
	if _web_audio:
		_init_web_audio()

	_ui.set_deck_empty()
	_sel = null
	_apply_selection(null)

	if _web_audio:
		# 等场景真正画出第一帧再通知站点撤掉加载遮罩，避免露出引擎启动黑底
		await get_tree().process_frame
		await get_tree().process_frame
		JavaScriptBridge.eval("try { parent.postMessage({ type: 'ldk-tape-ready' }, '*'); } catch (e) {}")

	if _shot_path != "":
		_capture()
	# 自测钩子：?autotest=1 自动装第一盘；?dbg=1 每 0.2s 把内部状态写进 localStorage 便于线上排查
	if _web_audio:
		var q := String(JavaScriptBridge.eval("location.search"))
		if q.find("autotest") >= 0 and not _active.is_empty():
			_autotest = true
			await get_tree().create_timer(1.6).timeout
			_insert_to_deck(_active[0])
		if q.find("dbg=1") >= 0:
			_dbg = true

func _hex(v) -> Color:
	var s := String(v).strip_edges()
	if s.begins_with("#"):
		s = s.substr(1)
	return Color.html(s)

# 读取站点 localStorage 里的磁带盒数据；桌面/编辑器下为空盒
func _read_box() -> Array:
	if not OS.has_feature("web"):
		return []
	var raw = JavaScriptBridge.eval("localStorage.getItem('ldk_tape_box_v1')")
	if raw == null:
		return []
	var txt := String(raw)
	if txt == "" or txt == "null":
		return []
	var data = JSON.parse_string(txt)
	return data if data is Array else []

# 站点写入磁带盒时会更新这个版本号，用于判断要不要重新读数据
func _read_box_rev() -> String:
	if not OS.has_feature("web"):
		return ""
	var v = JavaScriptBridge.eval("localStorage.getItem('ldk_box_rev') || ''")
	return "" if v == null else String(v)

# 按顺序把盒子数据落到现有的 12 个磁带节点上（保持用户排布，只显示前 N 个）
func _apply_box() -> void:
	_active.clear()
	_box_data.clear()
	var n: int = mini(_box_items.size(), _tapes.size())
	for i in range(_tapes.size()):
		var t: Node2D = _tapes[i]
		var on: bool = i < n
		t.visible = on
		t.selected = false
		t.highlight = false
		t.z_index = 0
		t.position.y = _base_y[t]
		if on:
			var d = _box_items[i]
			if not (d is Dictionary):
				d = {}
			_box_data[t.name] = d
			# 站点传入货架/工坊的实际配色时，用 Custom 预设精确还原
			var cols = d.get("colors", {})
			if cols is Dictionary and cols.has("shell"):
				t.preset = 7
				t.col_shell = _hex(cols.get("shell", "#24242a"))
				t.col_label = _hex(cols.get("label", "#f2d9a2"))
				t.col_face = _hex(cols.get("shell", "#24242a")).darkened(0.12)
				t.col_reel = _hex(cols.get("reel", "#e8453c"))
				t.col_bar = _hex(cols.get("band", "#d93b2b"))
				t.col_ink = _hex(cols.get("ink", "#121216"))
			else:
				t.preset = int(d.get("preset", (i % 6) + 1))
			_active.append(t)
		t.queue_redraw()
	_order = _active.duplicate()
	_order.sort_custom(func(a, b):
		if a.position.y != b.position.y:
			return a.position.y > b.position.y
		return a.position.x < b.position.x
	)
	_ui.box_count = _active.size()

func _process(delta: float) -> void:
	# 站点新增/移除磁带后自动重读盒子数据（Godot 只启动一次，不再靠刷新 iframe 同步）
	_box_poll += delta
	if _box_poll >= 0.8:
		_box_poll = 0.0
		if not _busy and _dragging == null and _animating == null and _deck_tape == null \
				and not _ui.remove_dialog:
			var rev := _read_box_rev()
			if rev != _box_rev:
				_box_rev = rev
				_box_items = _read_box()
				_apply_box()
				_sel = null
				_hover = null
				_apply_selection(null)
				_ui.set_deck_empty()
	# 盖子开合进度同步给前层；盖到位后磁带整体隐藏（此时已被盖板压住）
	var ot: float = _box_back.open_t
	if not is_equal_approx(_box_front.open_t, ot):
		_box_front.open_t = ot
		_box_front.queue_redraw()
	_tapes_root.visible = ot > 0.15
	# 每帧校验：白框/箭头/抬起只属于鼠标真正悬停的那一盘，选中盘不参与视觉
	var keep: Node2D = _hover
	for t in _tapes:
		if t == _dragging or t == _animating:
			continue
		var want_sel: bool = (t == keep) and (t == _sel)
		var want_hl: bool = (t == keep) and (t != _sel)
		if t.selected != want_sel or t.highlight != want_hl:
			# 出现第二盘带箭头/描边时，强制清掉不属于 keep 的那盘
			t.selected = want_sel
			t.highlight = want_hl
			t.queue_redraw()
		if t != _hover:
			if t.z_index != 0 or not is_equal_approx(t.position.y, _base_y[t]) \
					or t.draw_offset != Vector2.ZERO:
				t.z_index = 0
				t.position.y = _base_y[t]
				t.draw_offset = Vector2.ZERO
				t.queue_redraw()
		elif t.z_index != 0 or t.draw_offset != Vector2.ZERO:
			t.z_index = 0
			t.draw_offset = Vector2.ZERO
			t.queue_redraw()
	# 拿起中但鼠标左键已经不在按下状态（例如在窗口外松手），立即复位
	if _dragging != null and not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		_cancel_drag()
	# 每帧根据鼠标位置刷新悬停高亮，避免漏掉移动事件
	if _dragging == null and not _ui.remove_dialog:
		_update_hover(get_global_mouse_position())
	# 删除按钮的可用状态：有悬停/选中的磁带且盒盖打开时亮起
	var can_del: bool = _lid_open and not _busy and not _ui.remove_dialog \
			and not _ui.checkout_dialog and (_hover != null or _sel != null)
	if _ui.can_remove != can_del:
		_ui.can_remove = can_del
		_ui.queue_redraw()
	# 线上排查用：把播放/锁/悬停状态定期写到 localStorage
	if _dbg:
		_dbg_t += delta
		if _dbg_t >= 0.2:
			_dbg_t = 0.0
			var st := {
				"busy": _busy, "anim": _animating != null, "playing": _ui.playing,
				"hover": _hover.name if _hover else "", "sel": _sel.name if _sel else "",
				"deck": _deck_tape.name if _deck_tape else "", "last": _dbg_last,
			}
			JavaScriptBridge.eval("localStorage.setItem('ldk_state', %s)" % JSON.stringify(JSON.stringify(st)))
	if not _loading:
		return
	_load_t = min(1.0, _load_t + delta / LOAD_TIME)
	_ui.set_status("读取中", _load_t)
	if _load_t >= 1.0:
		_loading = false
		_ui.set_status("就绪", 1.0)
		_sfx("beep")

# ---------------- 选择 ----------------
func _apply_selection(t: Node2D) -> void:
	# 先切换 _sel 再刷新：避免旧盘被 _refresh_visual 依据旧 _sel 重新标成选中
	var old := _sel
	_sel = t
	if t == null:
		if old != null:
			old.draw_offset = Vector2.ZERO
			_refresh_visual(old)
		_sync_card()
		return
	if old != t:
		if old != null:
			old.draw_offset = Vector2.ZERO
			_refresh_visual(old)
		_refresh_visual(t)
		_loading = false
		_sfx("click")
	_sync_card()

# 信息卡跟随悬停：有悬停显示悬停盘，否则显示选中盘，都没有则空状态
func _sync_card() -> void:
	if _loading:
		return
	if _hover != null:
		_ui.set_track(_data(_hover), _hover.colors())
	elif _sel != null:
		_ui.set_track(_data(_sel), _sel.colors())
	else:
		_ui.set_empty()

# 视觉：只有鼠标真正悬停的那盘有白框/箭头/抬起；选中只体现在播放机与信息卡上
func _refresh_visual(t: Node2D) -> void:
	var marked: bool = (t == _hover)
	var nsel: bool = marked and t == _sel
	var nhl: bool = marked and t != _sel
	var ny: float = _base_y[t] - (selected_lift if marked else 0.0)
	var nz: int = 0
	if t.selected == nsel and t.highlight == nhl and t.z_index == nz \
			and is_equal_approx(t.position.y, ny):
		return
	t.selected = nsel
	t.highlight = nhl
	t.z_index = nz
	t.position.y = ny
	t.queue_redraw()

func _update_hover(p: Vector2) -> void:
	if _busy:
		return
	if not _lid_open or _lid_busy:
		if _hover == null:
			return
		var off := _hover
		_hover = null
		_refresh_visual(off)
		if _sel != null:
			_refresh_visual(_sel)
		_sync_card()
		return
	# 命中按整盘轮廓判定：重叠区取最靠前（子节点顺序最后/最后绘制）的那盘
	var h := _pick_tape(p)
	if h == _hover:
		return
	var old := _hover
	_hover = h
	if old != null:
		_refresh_visual(old)
	if _sel != null:
		_refresh_visual(_sel)
	if h != null:
		_refresh_visual(h)
	_sync_card()

func _step(d: int) -> void:
	if not _lid_open or _order.is_empty():
		return
	if _sel == null:
		_apply_selection(_order[0])
		return
	var i := _order.find(_sel)
	i = (i + d + _order.size()) % _order.size()
	_apply_selection(_order[i])

func _data(t: Node2D) -> Array:
	var d = _box_data.get(t.name, null)
	if d != null and d is Dictionary:
		var idx: int = _active.find(t) + 1
		var who := String(d.get("author", ""))
		var genre := String(d.get("genre", ""))
		var info := who if who != "" else genre
		var ln := String(d.get("length", "")).replace(" MIN", " 分钟")
		return [
			String(d.get("title", "未命名")),
			"#%02d" % maxi(idx, 1),
			info,
			ln,
			"1 首",
		]
	return TRACKS.get(t.name, ["未知", "#00", "SYNTHWAVE", "60 分钟", "0 首"])

# ---------------- 输入 ----------------
func _input(event: InputEvent) -> void:
	if _dbg and event is InputEventMouse:
		_dbg_last = [int(event.position.x), int(event.position.y), _busy]
	# 装带/出仓动画期间锁输入
	if _busy:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		# 弹窗打开时只允许 ESC 关闭；删除框可用 Enter 确认
		if _ui.remove_dialog or _ui.checkout_dialog:
			if event.keycode == KEY_ESCAPE:
				_ui.remove_dialog = false
				_ui.checkout_dialog = false
				_ui.queue_redraw()
			elif _ui.remove_dialog and event.keycode == KEY_ENTER:
				_confirm_remove()
			return
		match event.keycode:
			KEY_LEFT:
				_step(-1)
			KEY_RIGHT:
				_step(1)
			KEY_DELETE:
				_request_remove(_hover if _hover != null else _sel)
			KEY_ESCAPE:
				get_tree().quit()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			# 首次点击时顺带解锁父页面音频（部分浏览器要求用户手势后才允许播放）
			if _web_audio and not _audio_unlocked:
				_audio_unlocked = true
				JavaScriptBridge.eval("try { window.parent.__ldkUnlockAudio && window.parent.__ldkUnlockAudio(); } catch (e) {}")
			_on_press(event.position)
		else:
			_on_release(event.position)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_RIGHT and event.pressed:
		# 右键悬停的磁带 → 删除确认
		if not _ui.remove_dialog and not _ui.checkout_dialog and _lid_open:
			var rt := _pick_tape(event.position)
			if rt != null:
				_request_remove(rt)
	elif event is InputEventMouseMotion:
		if _dragging != null:
			_dragging.draw_offset = _drag_from + event.position - _press_pos
			_dragging.queue_redraw()
			if event.position.distance_to(_press_pos) > 3.0:
				_moved = true
			var over := _over_bay(event.position)
			if over != _drag_over:
				_drag_over = over
				_ui.set_bay_highlight(over)
		else:
			_update_hover(event.position)

func _on_press(p: Vector2) -> void:
	var u := _ui.position
	if _ui.remove_dialog:
		if _in(p, Rect2(u + Vector2(140, 158), Vector2(150, 24))):
			_ui.remove_dialog = false
			_ui.queue_redraw()
			_sfx("click")
		elif _in(p, Rect2(u + Vector2(300, 158), Vector2(160, 24))):
			_confirm_remove()
		return
	if _ui.checkout_dialog:
		if _in(p, Rect2(u + Vector2(160, 158), Vector2(120, 24))):
			_ui.checkout_dialog = false
			_ui.queue_redraw()
			_sfx("beep")
		elif _in(p, Rect2(u + Vector2(320, 158), Vector2(120, 24))):
			_ui.checkout_dialog = false
			_ui.queue_redraw()
			_toggle_lid()
		return
	# 信息卡下方的「删除磁带」按钮
	if _in(p, Rect2(u + _ui.remove_btn_rect().position, _ui.remove_btn_rect().size)):
		if _ui.can_remove and (_hover != null or _sel != null):
			_request_remove(_hover if _hover != null else _sel)
		else:
			_sfx("beep")
		return
	if _in(p, Rect2(508, 14, 46, 15)):
		_sfx_on = not _sfx_on
		queue_redraw()
		return
	if _in(p, Rect2(560, 14, 56, 15)):
		$Scanlines.visible = not $Scanlines.visible
		queue_redraw()
		return
	# 走带键：倒带 / 播放 / 停止 / 快进 / 弹出
	for i in range(5):
		if _in(p, Rect2(u + Vector2(380 + i * 38, 174), Vector2(34, 18))):
			_transport(i)
			return
	# 磁带仓交互：点机内磁带 = 播放/暂停；点仓门其它区域 = 出仓
	var bay := Rect2(u + Vector2(380, 86), Vector2(226, 56))
	if _in(p, bay):
		if _deck_tape != null:
			if _in(p, Rect2(u + Vector2(385, 95), Vector2(216, 38))):
				_set_playing(not _ui.playing)
				_ui.queue_redraw()
				_sfx("clunk" if _ui.playing else "stop")
			else:
				_eject_sequence()
		else:
			_ui.eject_anim()
			_sfx("eject")
		return

	if not _lid_open:
		if _in_poly(p, _box_back.top_poly()) or _in_poly(p, _box_front.checkout_poly()):
			# 合盖后盖面即结账按钮
			_ui.checkout_dialog = true
			_ui.queue_redraw()
			_sfx("click")
		return
	var t := _pick_tape(p)
	if t != null:
		# 任何时刻只允许一盘处于拿起状态：先复位可能残留的上一盘
		if _dragging != null and _dragging != t:
			_cancel_drag()
		# 悬停也收敛到这一盘，保证箭头/描边只在一盘上
		if _hover != null and _hover != t:
			var oh := _hover
			_hover = null
			_refresh_visual(oh)
		_hover = t
		_apply_selection(t)
		_refresh_visual(t)
		_dragging = t
		_drag_from = t.draw_offset
		_press_pos = p
		_moved = false
		_drag_over = false
		# 拖拽中的磁带画在右侧 UI 之上（扫描线仍最高），松手恢复
		t.z_index = 11
		return
	if _in_poly(p, _box_back.lid_poly()):
		_toggle_lid()

func _on_release(p: Vector2) -> void:
	if _dragging == null:
		return
	var t := _dragging
	_dragging = null
	t.z_index = 0
	_refresh_visual(t)
	_ui.set_bay_highlight(false)
	_drag_over = false
	if _moved and _over_bay(p):
		_insert_to_deck(t)
	elif not _moved:
		# 只是点选，没有真正拖动：绘制偏移必须归零
		t.draw_offset = Vector2.ZERO
		t.queue_redraw()
		_sync_card()
	else:
		# 没投进磁带仓：弹回原位，配一声闷响
		_animating = t
		_sfx("bounce")
		var tw := create_tween()
		tw.tween_method(_set_off.bind(t), t.draw_offset, Vector2.ZERO, 0.12)
		tw.finished.connect(func():
			if _animating == t:
				_animating = null
		)

# 取消拿起：只复位，不装入
func _cancel_drag() -> void:
	if _dragging == null:
		return
	var t := _dragging
	_dragging = null
	t.draw_offset = Vector2.ZERO
	_ui.set_bay_highlight(false)
	_drag_over = false
	_refresh_visual(t)
	t.queue_redraw()

func _set_off(v: Vector2, t: Node2D) -> void:
	t.draw_offset = v
	t.queue_redraw()

# ---------------- 从盒子里删除磁带 ----------------
func _request_remove(t: Node2D) -> void:
	if t == null or _busy or _dragging != null:
		return
	var d = _box_data.get(t.name, null)
	var nm: String = t.name
	if d is Dictionary:
		nm = String(d.get("title", "未命名"))
	_remove_target = t.name
	_ui.remove_name = nm
	_ui.remove_dialog = true
	_ui.queue_redraw()
	_sfx("click")

func _confirm_remove() -> void:
	var nm := _remove_target
	_remove_target = ""
	_ui.remove_dialog = false
	_ui.queue_redraw()
	if nm == "":
		return
	var d = _box_data.get(nm, null)
	var idx := -1
	if d != null:
		for i in range(_box_items.size()):
			if is_same(_box_items[i], d):
				idx = i
				break
	if idx < 0:
		return
	# 这盘正装在收录机里：先停播并清空机仓
	if _deck_tape != null and _deck_tape.name == nm:
		_set_playing(false)
		_ui.set_deck_empty()
		_deck_tape = null
	_hover = null
	_sel = null
	_box_items.remove_at(idx)
	_save_box()
	_apply_box()
	_ui.set_empty()
	_sfx("eject")

# 把删减后的盒子数据写回站点 localStorage，并同步版本号避免自己触发热更新
func _save_box() -> void:
	if not OS.has_feature("web"):
		return
	var txt := JSON.stringify(_box_items)
	var rev := str(Time.get_ticks_msec())
	JavaScriptBridge.eval("localStorage.setItem('ldk_tape_box_v1', %s)" % JSON.stringify(txt))
	JavaScriptBridge.eval("localStorage.setItem('ldk_box_rev', %s)" % JSON.stringify(rev))
	_box_rev = rev

func _in(p: Vector2, r: Rect2) -> bool:
	return r.has_point(p)

func _in_poly(p: Vector2, poly: PackedVector2Array) -> bool:
	return Geometry2D.is_point_in_polygon(p, poly)

# 磁带整盘轮廓（屏幕坐标）：正面 + 顶面 + 侧面厚度；at_base 时用未抬起的位置
func _tape_poly(t: Node2D, at_base := false) -> PackedVector2Array:
	var out := PackedVector2Array()
	if not t.has_method("hit_poly"):
		return out
	var base: PackedVector2Array = t.call("hit_poly")
	var py: float = _base_y[t] if at_base else t.position.y
	var xf := Transform2D(0.0, t.scale, 0.0, Vector2(t.position.x, py))
	var off: Vector2 = t.draw_offset
	for pt in base:
		out.append(xf * (pt + off))
	return out

const HIT_TOL := 4.0

# 点是否落在轮廓内；边缘留几像素容差（十字采样）
func _hit_poly(p: Vector2, poly: PackedVector2Array) -> bool:
	if Geometry2D.is_point_in_polygon(p, poly):
		return true
	for d in [Vector2(HIT_TOL, 0), Vector2(-HIT_TOL, 0), Vector2(0, HIT_TOL), Vector2(0, -HIT_TOL)]:
		if Geometry2D.is_point_in_polygon(p + d, poly):
			return true
	return false

func _pick_tape(p: Vector2) -> Node2D:
	# 从最后一个子节点往前找：最后绘制的压在最上面，重叠时优先它
	for i in range(_tapes_root.get_child_count() - 1, -1, -1):
		var t = _tapes_root.get_child(i)
		if not (t is Node2D) or not t.has_method("hit_poly"):
			continue
		# 盒里没有的（未放入/已装进机仓）磁带不参与命中
		if not t.visible or t == _deck_tape or t.modulate.a < 0.05:
			continue
		# 未抬起的位置：保证悬停后抬起不会把自己抖出判定范围
		if _hit_poly(p, _tape_poly(t, true)):
			return t
		# 当前（已抬起）的位置：露出来的上半截也照样能命中
		if t == _hover and _hit_poly(p, _tape_poly(t)):
			return t
	return null

# ---------------- 收录机磁带仓 ----------------
func _over_bay(p: Vector2) -> bool:
	# 磁带仓在 UI 本地坐标 (380,86) 起，226x56（播放机绘制在本地 370,66）
	return _in(p, Rect2(_ui.position + Vector2(380, 86), Vector2(226, 56)))

func _insert_to_deck(t: Node2D) -> void:
	_busy = true
	_animating = t
	if _hover != null:
		_hover = null
		_refresh_visual(t)
	# 已有磁带先走一遍出仓流程
	if _deck_tape != null and _deck_tape != t:
		await _eject_sequence()
		_busy = true
		_animating = t
	var slot: Vector2 = _ui.position + Vector2(493, 114)
	# 1) 磁带滑进机仓（0.26s）
	var tw := create_tween()
	tw.set_parallel(true)
	tw.tween_method(_set_off.bind(t), t.draw_offset, slot - t.position, 0.26) \
		.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_property(t, "modulate:a", 0.0, 0.26)
	await tw.finished
	# 2) 落位声 + 机内显示（对齐 insert 音效起点）
	_sfx("insert")
	t.draw_offset = Vector2.ZERO
	t.modulate.a = 0.0
	t.queue_redraw()
	_deck_tape = t
	_ui.set_deck(_data(t), t.colors())
	# 3) 仓门合上（0.18s），合上后卷盘开始转、走带底噪起
	var dt := create_tween()
	dt.tween_method(_ui.set_door, 0.0, 1.0, 0.18)
	await dt.finished
	_ui.insert_anim()
	# 按这盘磁带对应的编曲选择试听曲（从开头播）
	if _web_audio:
		# Web：优先交给父页面播放（父页面能拿到 IndexedDB 最新音频与同源 blob URL）
		var u := _audio_url(t)
		if u == "":
			_ui.status = "无音频"
			_ui.queue_redraw()
			_report_audio("无音频", "", "NO_SRC")
		else:
			_play_web(u, _tape_id(t))
	elif _music != null:
		var tr := _stream_for(t)
		if tr != null:
			if _music.stream != tr:
				_music.stop()
				_music.stream = tr
			_music_paused = false
			_music.play()
		else:
			_music.stop()
			_music_paused = false
			_fetch_audio(t)
	_set_playing(true)
	if _animating == t:
		_animating = null
	_busy = false

# ---------------- Web 音频（DOM <audio>） ----------------
func _init_web_audio() -> void:
	_web_origin = String(JavaScriptBridge.eval("location.origin"))
	_web_ok_cb = JavaScriptBridge.create_callback(_web_audio_ok)
	_web_err_cb = JavaScriptBridge.create_callback(_web_audio_err)
	var win := JavaScriptBridge.get_interface("window")
	win.__ldkTapeOk = _web_ok_cb
	win.__ldkTapeErr = _web_err_cb
	JavaScriptBridge.eval("""
window.__ldkTapePlay = function (u, ok, err) {
  var a = window.__ldkTapeAudio;
  if (!a) { a = window.__ldkTapeAudio = new Audio(); a.preload = 'auto'; }
  a.volume = 0.55;
  a.onerror = function () {
    err(u + ' | MEDIA_' + (a.error ? a.error.code : '?'));
  };
  a.src = u;
  try { a.currentTime = 0; } catch (e) {}
  var p = a.play();
  if (p && p.then) {
    p.then(function () { ok(u); }).catch(function (e) { err(u + ' | ' + (e.name || 'PLAY')); });
  } else {
    a.oncanplay = function () { ok(u); };
  }
};
window.__ldkTapePause = function () {
  if (window.parent && window.parent !== window && window.parent.__ldkHostTapePause) { window.parent.__ldkHostTapePause(); return; }
  var a = window.__ldkTapeAudio; if (a) a.pause();
};
window.__ldkTapeResume = function () {
  if (window.parent && window.parent !== window && window.parent.__ldkHostTapeResume) { window.parent.__ldkHostTapeResume(); return; }
  var a = window.__ldkTapeAudio;
  if (a && a.paused) { a.play().catch(function () {}); }
};
window.__ldkTapeStop = function () {
  if (window.parent && window.parent !== window && window.parent.__ldkHostTapeStop) { window.parent.__ldkHostTapeStop(); return; }
  var a = window.__ldkTapeAudio;
  if (a) { a.pause(); try { a.currentTime = 0; } catch (e) {} }
};
window.__ldkTapeSeek = function (d) {
  if (window.parent && window.parent !== window && window.parent.__ldkHostTapeSeek) { return window.parent.__ldkHostTapeSeek(d) || 'err'; }
  var a = window.__ldkTapeAudio;
  if (!a) return 'none';
  try {
    var canSeek = a.seekable && a.seekable.length > 0 && a.seekable.end(0) > 0.5;
    if (!canSeek) return 'noseek';
    var dur = isFinite(a.duration) ? a.duration : a.currentTime + d;
    a.currentTime = Math.max(0, Math.min(dur, a.currentTime + d));
    return 'ok';
  } catch (e) { return 'err'; }
};
window.__ldkTapeFF = function () {
  if (window.parent && window.parent !== window && window.parent.__ldkHostTapeFF) { window.parent.__ldkHostTapeFF(); return; }
  var a = window.__ldkTapeAudio;
  if (!a) return;
  try {
    a.playbackRate = 4;
    if (a.paused) a.play().catch(function () {});
    clearTimeout(window.__ldkTapeFFT);
    window.__ldkTapeFFT = setTimeout(function () {
      try { a.playbackRate = 1; } catch (e) {}
    }, 1500);
  } catch (e) {}
};
""")

# 把存储的音频地址解析成可播 URL：站内相对路径按当前站点补全
func _audio_url(t: Node2D) -> String:
	var d = _box_data.get(t.name, {})
	var u := ""
	if d is Dictionary:
		u = String(d.get("audio", ""))
	if u == "":
		return ""
	if u.begins_with("http://") or u.begins_with("https://") or u.begins_with("blob:") or u.begins_with("data:"):
		return u
	if _web_origin == "":
		_web_origin = String(JavaScriptBridge.eval("location.origin"))
	return _web_origin + u

func _tape_id(t: Node2D) -> String:
	var d = _box_data.get(t.name, {})
	return String(d.get("id", "")) if d is Dictionary else ""

func _report_audio(status: String, url: String = "", err: String = "") -> void:
	JavaScriptBridge.eval("window.parent.__ldkGodotAudioReport && window.parent.__ldkGodotAudioReport(%s)" % JSON.stringify(JSON.stringify({
		"status": status, "url": url, "error": err
	})))

func _play_web(url: String, tape_id: String = "") -> void:
	_web_url = url
	_ui.status = "装入中"
	_ui.queue_redraw()
	# 优先让父页面播放：父页面能直接拿到 IndexedDB 里的最新音频和同源 blob URL，
	# iframe 内只做遥控；父页面没有桥时退回 iframe 内播放。
	JavaScriptBridge.eval("""
(function () {
  var p = window.parent;
  if (p && p !== window && typeof p.__ldkHostTapePlay === 'function') {
    p.__ldkHostTapePlay(%s, %s, window.__ldkTapeOk, window.__ldkTapeErr);
  } else {
    window.__ldkTapePlay(%s, window.__ldkTapeOk, window.__ldkTapeErr);
  }
})()
""" % [JSON.stringify(tape_id), JSON.stringify(url), JSON.stringify(url)])

func _web_audio_ok(args: Array) -> void:
	var u := String(args[0]) if args.size() > 0 else ""
	if u != _web_url:
		return
	_ui.status = "就绪"
	_ui.queue_redraw()
	_report_audio("就绪", u)
	JavaScriptBridge.eval("document.title = 'AUDIOOK ' + %s" % JSON.stringify(u))
	if _autotest:
		JavaScriptBridge.eval("localStorage.setItem('ldk_audiotest', %s)" % JSON.stringify("OK " + u))

func _web_audio_err(args: Array) -> void:
	var s := String(args[0]) if args.size() > 0 else "?"
	if not s.begins_with(_web_url):
		return
	# 把失败原因归类到状态栏，方便直接看出是哪一环断了
	var reason := "音频失败"
	if s.find("NO_SRC") >= 0:
		reason = "无音频"
	elif s.find("DECODE_FAIL") >= 0 or s.find("MEDIA_3") >= 0 or s.find("NotSupportedError") >= 0:
		reason = "解码失败"
	elif s.find("STALLED") >= 0:
		# 元数据/地址都正常，但播放时钟不推进：媒体元素的流式管道卡住，不是文件问题
		reason = "播放未开始"
	elif s.find("MEDIA_2") >= 0 or s.find("MEDIA_4") >= 0 or s.find("SRC_GONE") >= 0 or s.find("FETCH") >= 0:
		reason = "地址失效"
	elif s.find("NotAllowedError") >= 0:
		reason = "播放被拦截"
	elif s.find("AbortError") >= 0 or s.find("INTERRUPTED") >= 0:
		# AbortError 只是 play() 被暂停/换源打断，不是解码失败
		reason = "播放被中断"
	elif s.find("ENGINE") >= 0:
		reason = "引擎加载失败"
	_ui.status = reason
	_ui.queue_redraw()
	print("[tape] audio failed: ", s)
	_report_audio(reason, _web_url, s)
	JavaScriptBridge.eval("console.error('[tape] audio failed: ' + %s)" % JSON.stringify(s))
	JavaScriptBridge.eval("document.title = 'AUDIOFAIL ' + %s" % JSON.stringify(s))
	if _autotest:
		JavaScriptBridge.eval("localStorage.setItem('ldk_audiotest', %s)" % JSON.stringify("FAIL " + s))


# 磁带对应的音频：内置两首直接映射，其它走 URL 拉取
func _stream_for(t: Node2D) -> AudioStream:
	var d = _box_data.get(t.name, {})
	var url := ""
	if d is Dictionary:
		url = String(d.get("audio", ""))
	if url == "":
		return _music_a
	if _audio_cache.has(url):
		return _audio_cache[url]
	var low := url.to_lower()
	if low.find("bossa") >= 0:
		return _music_a
	if low.find("yehai") >= 0 or url.find("夜海") >= 0:
		return _music_b
	return null

# 从站内 URL 拉音频（其它编曲），成功后接着播
func _fetch_audio(t: Node2D) -> void:
	var d = _box_data.get(t.name, {})
	var url := ""
	if d is Dictionary:
		url = String(d.get("audio", ""))
	if url == "":
		return
	var req := HTTPRequest.new()
	add_child(req)
	req.request_completed.connect(func(result, code, _h, body):
		req.queue_free()
		var s: AudioStream = null
		if result == HTTPRequest.RESULT_SUCCESS and code == 200:
			var low := url.to_lower()
			if low.ends_with(".ogg"):
				s = AudioStreamOggVorbis.load_from_buffer(body)
			elif low.ends_with(".mp3"):
				s = AudioStreamMP3.load_from_buffer(body)
		if s != null:
			_audio_cache[url] = s
		if _deck_tape != t or not _ui.playing:
			return
		if s == null:
			s = _music_a
		if _music != null:
			_music.stop()
			_music.stream = s
			_music_paused = false
			_music.play()
	)
	req.request(url)

# 出仓：仓门先打开，磁带从仓里滑回盒内原位
func _eject_sequence() -> void:
	var t := _deck_tape
	_busy = true
	_animating = t
	_set_playing(false)
	_sfx("eject")
	var dt := create_tween()
	dt.tween_method(_ui.set_door, 1.0, 0.0, 0.18)
	await dt.finished
	_ui.set_deck_empty()
	_deck_tape = null
	if t != null:
		var slot: Vector2 = _ui.position + Vector2(493, 114) - t.position
		t.modulate.a = 0.0
		t.draw_offset = slot
		t.queue_redraw()
		var tw := create_tween()
		tw.set_parallel(true)
		tw.tween_method(_set_off.bind(t), slot, Vector2.ZERO, 0.30) \
			.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tw.tween_property(t, "modulate:a", 1.0, 0.30)
		await tw.finished
		t.draw_offset = Vector2.ZERO
		t.modulate.a = 1.0
		t.queue_redraw()
	if _animating == t:
		_animating = null
	_busy = false

# ---------------- 开合盒盖 ----------------
func _toggle_lid() -> void:
	if _busy or _lid_busy or _dragging != null:
		return
	_lid_busy = true
	_lid_open = not _lid_open
	var to := 1.0 if _lid_open else 0.0
	var tw := create_tween()
	tw.tween_method(_set_lid, _box_back.open_t, to, 0.45)
	_sfx("lid_open" if _lid_open else "lid_close")
	if _lid_open:
		_lid_busy = false
	else:
		_tapes_root.visible = true
		if _hover != null:
			var h := _hover
			_hover = null
			_refresh_visual(h)
		_sync_card()
		_lid_busy = false

func _set_lid(v: float) -> void:
	_box_back.open_t = v
	_box_back.queue_redraw()

# ---------------- 音效 ----------------
# 机械声全部取自同一段磁带机实录（audio/*.wav，已按波形切分）；UI 提示音仍用代码合成
func _setup_audio() -> void:
	_click = _mk_player(_wav(0.05, func(t):
		return (sin(t * TAU * 1500.0) * 0.4 + randf_range(-1.0, 1.0) * 0.6) * exp(-t * 90.0)))
	_beep = _mk_player(_wav(0.14, func(t):
		return sin(t * TAU * 880.0) * clamp((0.14 - t) * 30.0, 0.0, 1.0) * 0.5))

	var ins_s: AudioStream = load("res://audio/insert.wav")   # 装带：咔哒 + 落位
	var seat_s: AudioStream = load("res://audio/seat.wav")    # 回仓/落位：卡榫咬合
	var rew_s: AudioStream = load("res://audio/rewind.wav")   # 快进/倒带：走带电机
	var stop_s: AudioStream = load("res://audio/stop.wav")    # 停止：机械刹车
	var ej_s: AudioStream = load("res://audio/eject.wav")     # 出仓/弹门
	_insert = _mk_player(ins_s)
	_clunk = _mk_player(seat_s)
	_bounce = _mk_player(seat_s)
	_rewind = _mk_player(rew_s)
	_stop_sfx = _mk_player(stop_s)
	_eject = _mk_player(ej_s)
	_creak = _mk_player(ej_s)
	_thud = _mk_player(stop_s)

	# 试听曲：第一盘 Bossa Nova，第二盘《夜海琴踪》，其余先沿用第一首
	# Web 上音频由站点的 <audio> 直接播放，不需要把整首曲子打进 pck（省 7MB）；
	# 桌面端仍从项目内加载，保证编辑器/本地运行时行为不变。
	if not OS.has_feature("web"):
		_music_a = load("res://audio/track.mp3")
		_music_b = load("res://audio/track2.ogg")
		if _music_a != null:
			_music = _mk_player(_music_a)
			_music.volume_db = -10.0

# 播放状态：试听曲 + 走带底噪跟随机内播放；停/出仓时停住（不清零）
# ---------------- 走带按键 ----------------
func _transport(i: int) -> void:
	_ui.flash_transport(i)
	match i:
		0:  # 倒带
			if _deck_tape == null:
				_sfx("beep")
				return
			_sfx("rewind")
			# 服务器不支持 Range 时无法 seek，退化为“回到开头”
			if _seek_by(-10.0) != "ok":
				_restart_track()
		1:  # 播放 / 继续
			if _deck_tape == null:
				_sfx("beep")
				return
			_set_playing(true)
			_sfx("clunk")
		2:  # 停止（回到开头）
			_set_playing(false)
			if _web_audio:
				JavaScriptBridge.eval("window.__ldkTapeStop && window.__ldkTapeStop()")
			_sfx("stop")
		3:  # 快进
			if _deck_tape == null:
				_sfx("beep")
				return
			_sfx("rewind")
			# 不支持 seek 时用 4 倍速短暂快进
			if _seek_by(10.0) != "ok" and _web_audio:
				JavaScriptBridge.eval("window.__ldkTapeFF && window.__ldkTapeFF()")
				if not _ui.playing:
					_ui.playing = true
					_ui.queue_redraw()
		4:  # 弹出
			if _deck_tape != null:
				_eject_sequence()
			else:
				_ui.eject_anim()
				_sfx("eject")

func _restart_track() -> void:
	var was_playing: bool = _ui.playing
	if _web_audio:
		JavaScriptBridge.eval("window.__ldkTapeStop && window.__ldkTapeStop()")
		if was_playing:
			JavaScriptBridge.eval("window.__ldkTapeResume && window.__ldkTapeResume()")
	elif _music != null:
		_music.seek(0.0)
		if _music_paused:
			_music.stream_paused = false
			_music_paused = false

func _seek_by(d: float) -> String:
	if _web_audio:
		var r = JavaScriptBridge.eval("window.__ldkTapeSeek ? window.__ldkTapeSeek(%s) : 'none'" % str(d))
		return String(r)
	elif _music != null:
		_music.seek(maxf(0.0, _music.get_playback_position() + d))
		return "ok"
	return "none"

func _set_playing(on: bool) -> void:
	_ui.playing = on
	if not on and _insert != null and _insert.playing:
		# 停止/出仓时顺带掐掉还没放完的入仓声
		_insert.stop()
	if _web_audio:
		# Web 上的试听曲由站点 <audio> 播放：暂停/继续（位置保留）
		if on:
			JavaScriptBridge.eval("window.__ldkTapeResume && window.__ldkTapeResume()")
		else:
			JavaScriptBridge.eval("window.__ldkTapePause && window.__ldkTapePause()")
	elif _music != null:
		if on:
			if _music_paused:
				# 从暂停处继续（不重头开）
				_music.stream_paused = false
				_music_paused = false
			elif not _music.playing:
				_music.play()
		elif _music.playing:
			_music.stream_paused = true
			_music_paused = true

func _mk_player(s: AudioStream) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.stream = s
	p.volume_db = -8.0
	add_child(p)
	return p

func _wav(dur: float, gen: Callable) -> AudioStreamWAV:
	var rate := 22050
	var n := int(rate * dur)
	var data := PackedByteArray()
	data.resize(n * 2)
	for i in n:
		var t := float(i) / rate
		var v: float = clamp(gen.call(t), -1.0, 1.0)
		data.encode_s16(i * 2, int(v * 24000.0))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = rate
	w.stereo = false
	w.data = data
	return w

func _sfx(kind: String) -> void:
	if not _sfx_on:
		return
	match kind:
		"click":
			_click.play()
		"clunk":
			_clunk.play()
		"beep":
			_beep.play()
		"lid_open":
			_creak.play()
		"lid_close":
			_thud.play()
		"insert":
			_insert.play()
		"bounce":
			_bounce.play()
		"eject":
			_eject.play()
		"rewind":
			_rewind.play()
		"stop":
			_stop_sfx.play()

# ---------------- 截图 ----------------
func _capture() -> void:
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	img.save_png(_shot_path)
	get_tree().quit()

# ---------------- 绘图工具 ----------------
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

# 中文像素字体（与右侧 UI 使用同一份，保持像素风统一）
const CJK := preload("res://fonts/fusion12_zh_hans.woff2")

func _cjk_text(s: String, x: float, baseline: float, size: int, col: Color) -> void:
	draw_string(CJK, Vector2(x, baseline), s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)

func _cjk_w(s: String, size: int) -> float:
	return CJK.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x

func _cjk_c(s: String, cx: float, baseline: float, size: int, col: Color) -> void:
	_cjk_text(s, cx - _cjk_w(s, size) * 0.5, baseline, size, col)

func _draw() -> void:
	_rect(0, 0, Shared.VW, Shared.VH, Shared.C_BG)
	_frame(6, 6, 628, 348, Shared.C_LINE)
	_topbar()

func _topbar() -> void:
	_rect(7, 7, 626, 41, Shared.C_BAND)
	_rect(7, 47, 626, 1, Shared.C_LINE)
	_cjk_c("去编曲库选择磁带", 320, 29, 14, Shared.C_WHITE)
	_frame(508, 14, 46, 15, Shared.C_GREEN_D)
	_cjk_c("音效:开" if _sfx_on else "音效:关", 531, 26, 9, Shared.C_GREEN if _sfx_on else Shared.C_MUTED2)
	var crt: bool = $Scanlines.visible
	_frame(560, 14, 56, 15, Shared.C_GREEN_D)
	_cjk_c("扫描:开" if crt else "扫描:关", 588, 26, 9, Shared.C_GREEN if crt else Shared.C_MUTED2)
	var sub := "[ESC] 返回"
	_cjk_text(sub, 196, 43, 9, Shared.C_MUTED)
	var x2 := 196.0 + _cjk_w(sub, 9) + 14.0
	var drv := "A 盘"
	_cjk_text(drv, x2, 43, 9, Shared.C_MUTED)
	_rect(x2 + _cjk_w(drv, 9) + 7, 35, 5, 8, Shared.C_GREEN)
	# 删除提示：右键 / Delete 键 / 下方按钮均可移除
	if not _active.is_empty():
		_cjk_text("[Del/右键] 删除", 402, 43, 9, Shared.C_MUTED2)
