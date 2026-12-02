// ===== 静态一帧：低分辨率画布整屏绘制，整数倍放大 =====
(function drawPixelFrame() {
  const canvas = document.getElementById('pixelFrame');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 320, H = 180;
  ctx.imageSmoothingEnabled = false;

  const BG = '#121214', BLACK = '#050506', LINE = '#333338';
  const BEIGE = '#cfc6ae', BEIGE_L = '#ded6c0', BEIGE_D = '#a89e88';
  const PAPER = '#e5dcc4', PAPER_D = '#b3aa93';
  const CYAN = '#39d9d0', GREEN = '#7dff7d', WHITE = '#f2efe6';
  const SHADOW = '#7d5b39', SIDE_L = '#a87f53', FRONT = '#5c4128', RIM = '#c9a171';
  const CASS = ['#e6e1d3', '#24242c', '#2f5f9e'];

  const track = (window.musicLibrary && musicLibrary[0]) || { title: 'NO TAPE', category: '—', duration: '--:--', tags: [] };
  const title = String(track.title || 'NO TAPE');
  const cap = track.duration || '90 MIN';
  const files = ((track.tags || []).length || 1) + ' FILES';

  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const poly = (pts, fill, stroke) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };
  const text = (s, x, y, size, color, align, bold) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px "Courier New", monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  };

  // 背景
  rect(0, 0, W, H, BG);

  // 顶栏
  rect(0, 0, W, 13, BLACK);
  rect(0, 13, W, 1, LINE);
  text('SELECT CASSETTE', 160, 9, 7, WHITE, 'center', true);
  ctx.strokeStyle = GREEN; ctx.lineWidth = 1;
  ctx.strokeRect(268.5, 2.5, 46, 9);
  text('SFX: ON', 291, 9.5, 6, GREEN, 'center');

  // 副行
  rect(0, 14, W, 10, '#0b0b0d');
  text('[ ESC ] BACK', 8, 21.5, 5, '#9fb39f');
  text('DRIVE: A:\\', 74, 21.5, 5, '#9fb39f');
  rect(122, 16, 5, 6, GREEN);

  // ===== 左侧等距纸盒 =====
  const cx = 100, cy = 88, hw = 70, hh = 32;
  // 盒盖（后翻）
  poly([[cx - hw, cy], [cx, cy - hh], [cx + hw, cy], [cx + hw, cy - 8], [cx, cy - hh - 8], [cx - hw, cy - 8]], '#8a6a46', BLACK);
  // 盒体顶面
  poly([[cx, cy - hh], [cx + hw, cy], [cx, cy + hh], [cx - hw, cy]], RIM, BLACK);
  // 内腔
  poly([[cx, cy - hh + 7], [cx + hw - 7, cy], [cx, cy + hh - 7], [cx - hw + 7, cy]], '#231f19', BLACK);
  // 左右与前壁
  poly([[cx - hw, cy], [cx, cy + hh], [cx, cy + hh + 18], [cx - hw, cy + 18]], SIDE_L, BLACK);
  poly([[cx, cy + hh], [cx + hw, cy], [cx + hw, cy + 18], [cx, cy + hh + 18]], SHADOW, BLACK);
  poly([[cx - hw, cy + 18], [cx, cy + hh + 18], [cx + hw, cy + 18], [cx + hw, cy + 22], [cx, cy + hh + 22], [cx - hw, cy + 22]], FRONT, BLACK);

  // 磁带（两排竖插）
  function cassette(x, y, w, h, color, idx) {
    const hw2 = w / 2, hh2 = h / 2;
    poly([[x - hw2, y], [x, y + hh2], [x, y + hh2 + 2], [x - hw2, y + 2]], '#241d28', BLACK);
    poly([[x, y + hh2], [x + hw2, y], [x + hw2, y + 2], [x, y + hh2 + 2]], '#171320', BLACK);
    poly([[x, y - hh2], [x + hw2, y], [x, y + hh2], [x - hw2, y]], color, BLACK);
    // 内圈高光
    poly([[x, y - hh2 + 2], [x + hw2 - 2, y], [x, y + hh2 - 2], [x - hw2 + 2, y]], null, '#f2efe6');
    // 标签
    poly([[x, y - hh2 + 3], [x + hw2 - 4, y], [x, y + hh2 - 3], [x - hw2 + 4, y]], '#e7e0c9', BLACK);
    text('#' + String(idx + 1).padStart(2, '0'), x, y - 0.5, 3, '#4a4433', 'center');
    // 透明窗与带轴
    poly([[x, y - 1], [x + hw2 - 7, y], [x, y + 1], [x - hw2 + 7, y]], '#0e0d11', BLACK);
    rect(x - 4, y - 1, 2, 2, '#6d6777');
    rect(x + 2, y - 1, 2, 2, '#6d6777');
    rect(x - 1, y, 2, 1, '#3b362e');
  }

  const backX = [64, 90, 116, 142];
  backX.forEach((x, i) => cassette(x, cy - hh + 2, 24, 12, CASS[i % 3], i));
  const frontX = [58, 84, 110, 136];
  frontX.forEach((x, i) => cassette(x, cy + hh - 12, 26, 13, CASS[(i + 1) % 3], i + 4));

  // 选中箭头（最右蓝盘，前排放大）
  cassette(frontX[3], cy + hh - 15, 27, 14, CASS[2], 7);
  poly([[frontX[3], cy + hh - 27], [frontX[3] - 3, cy + hh - 22], [frontX[3] + 3, cy + hh - 22]], WHITE);

  // ===== 右侧预览窗 =====
  rect(196, 28, 116, 66, BEIGE);
  rect(202, 34, 104, 54, '#0b0c0e');
  // 磁带正面
  rect(220, 40, 68, 40, CASS[2]);
  rect(224, 43, 60, 13, '#e7e0c9');
  text(title.slice(0, 10), 254, 52, 5, '#241f18', 'center', true);
  rect(226, 59, 56, 13, '#0e0d11');
  rect(238, 63, 7, 5, '#5b5664');
  rect(263, 63, 7, 5, '#5b5664');
  rect(246, 65, 16, 1, '#3b362e');
  rect(208, 84, 92, 4, CYAN);

  // ===== 信息卡 =====
  rect(196, 100, 116, 54, PAPER);
  ctx.strokeStyle = BLACK; ctx.lineWidth = 1;
  ctx.strokeRect(196.5, 100.5, 115, 53);
  const rows = [
    ['CASSETTE_NAME', title],
    ['INDEX', '#01'],
    ['CATEGORY', track.category || '—'],
    ['CAPACITY', cap],
    ['FILES', files],
    ['STATUS', 'READY']
  ];
  rows.forEach(([k, v], i) => {
    const y = 107 + i * 8;
    text(k, 200, y, 4.5, '#2a2620', 'left', true);
    text(String(v), 250, y, 4.5, '#0e6b74', 'left', true);
    rect(198, 109 + i * 8, 112, 1, PAPER_D);
  });

  // ===== 底栏 =====
  rect(0, 158, W, 22, '#0b0c0e');
  rect(0, 158, W, 1, LINE);
  rect(8, 163, 30, 11, '#7f8a99'); ctx.strokeStyle = BLACK; ctx.strokeRect(8.5, 163.5, 29, 10);
  text('PREV', 23, 171, 5, '#0b0c0e', 'center', true);
  rect(42, 163, 30, 11, '#7f8a99'); ctx.strokeRect(42.5, 163.5, 29, 10);
  text('NEXT', 57, 171, 5, '#0b0c0e', 'center', true);
  text('[< > ^ v] BROWSE', 80, 171, 4.5, GREEN);
  text('▪A-Z', 148, 171, 5, CYAN);
  text('▪类型', 168, 171, 5, '#9aa4b2');
  text('▪标签', 188, 171, 5, '#9aa4b2');
  rect(244, 163, 32, 11, CYAN); ctx.strokeRect(244.5, 163.5, 31, 10);
  text('LOAD', 260, 171, 5, '#062a2a', 'center', true);
  rect(281, 163, 33, 11, '#7f8a99'); ctx.strokeRect(281.5, 163.5, 32, 10);
  text('CANCEL', 297, 171, 5, '#0b0c0e', 'center', true);

  // 扫描线
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let y = 1; y < H; y += 2) ctx.fillRect(0, y, W, 1);
})();
