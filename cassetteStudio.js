// ===== 磁带工坊：3D 磁带外观自定义 =====
(function initCassetteStudio() {
  const view = document.getElementById('studioView');
  if (!view) return;

  const shellEl  = view.querySelector('.cs-shell');
  const scene    = document.getElementById('csScene');
  const rig      = document.getElementById('csRig');
  const front    = document.getElementById('csFront');
  const presetsEl = document.getElementById('csPresets');
  const colorsEl  = document.getElementById('csColors');
  const badgeEl  = document.getElementById('csPaletteName');
  if (!shellEl || !scene || !rig || !front || !presetsEl || !colorsEl) return;

  const ART_W = 660, ART_H = 420, TAU = Math.PI * 2, RAD = 26;
  const KEYS = ['shell', 'label', 'face', 'reel', 'bar', 'ink'];

  // --- 十二款磁带样式（取自参考图） ---
  const PRESETS = [
    { name: '荧光洋红', code: 'MAGENTA 01', pair: ['#e13a9c', '#f6eaf2'],
      colors: { shell: '#e13a9c', label: '#f6eaf2', face: '#cf2f8d', reel: '#f2ecdf', bar: '#241a22', ink: '#2b0f20' },
      text: { tag: 'A  SIDE', brand: 'AUDIO TAPE', num: '90', sub: '2X45 MIN', hatch: true } },
    { name: '奶油橄榄', code: 'CREAM 02', pair: ['#d9d3bb', '#e8832d'],
      colors: { shell: '#d9d3bb', label: '#f5f0e3', face: '#e8832d', reel: '#efe6d2', bar: '#e8832d', ink: '#2b2418' },
      text: { tag: 'STEREO', brand: 'STEREO CASSETTE', side: 'A  SIDE', io: true } },
    { name: '朱红橙', code: 'RED 03', pair: ['#d63b2b', '#e7a11d'],
      colors: { shell: '#d63b2b', label: '#f7f1e2', face: '#e7a11d', reel: '#f0e6d2', bar: '#17110f', ink: '#1d1210' },
      text: { tag: 'AUDIO', brand: 'AUDIO', side: 'A  SIDE', num: '90', sub: '2X45 MIN', band: 'NOISE REDUCTION' } },
    { name: '葡萄紫黄', code: 'VIOLET 04', pair: ['#8c3fc6', '#f0c63c'],
      colors: { shell: '#8c3fc6', label: '#f0c63c', face: '#7a35ad', reel: '#f5efe2', bar: '#f0c63c', ink: '#241033' },
      text: { tag: 'INDEX', brand: 'AUDIO TAPE', num: '90', sub: '2X45 MIN' } },
    { name: '森林绿', code: 'GREEN 05', pair: ['#3f8f43', '#efe9d8'],
      colors: { shell: '#3f8f43', label: '#efe9d8', face: '#efe9d8', reel: '#e7e0cd', bar: '#efe9d8', ink: '#1d2a1a' },
      text: { tag: 'STUDIO QUALITY', brand: 'STEREO CASSETTE', side: 'A  SIDE', io: true } },
    { name: '天空蓝白', code: 'BLUE 06', pair: ['#4a63c8', '#f4f3ee'],
      colors: { shell: '#4a63c8', label: '#f4f3ee', face: '#3f55b4', reel: '#f4f3ee', bar: '#1d2350', ink: '#171c3a' },
      text: { tag: 'A  INDEX', brand: 'STEREO', num: '60', sub: '2X30 MIN', band: 'LOW NOISE' } },
    { name: '湖蓝明黄', code: 'YELLOW 07', pair: ['#2f56c8', '#f0c63c'],
      colors: { shell: '#2f56c8', label: '#f0c63c', face: '#2244b0', reel: '#f5d24a', bar: '#f0c63c', ink: '#101a3c' },
      text: { tag: 'A  INDEX', brand: 'INDEX', num: '60', sub: '2X30 MIN', hatch: true } },
    { name: '石墨黑', code: 'GRAPHITE 08', pair: ['#3c3c40', '#e9e5da'],
      colors: { shell: '#3c3c40', label: '#e9e5da', face: '#4a4a4f', reel: '#d8d3c6', bar: '#232327', ink: '#121214' },
      text: { tag: 'A  INDEX', brand: 'LOW NOISE', hatch: true } },
    { name: '珊瑚红', code: 'CORAL 09', pair: ['#e2575a', '#f7f4ec'],
      colors: { shell: '#e2575a', label: '#f7f4ec', face: '#d94549', reel: '#f7f4ec', bar: '#f7f4ec', ink: '#3a1416' },
      text: { tag: 'NOISE REDUCTION', brand: 'REDUCTION', num: '90', sub: '2X45 MIN' } },
    { name: '琥珀橙', code: 'AMBER 10', pair: ['#e79a2e', '#f3ecd9'],
      colors: { shell: '#e79a2e', label: '#f3ecd9', face: '#d98a20', reel: '#f3ecd9', bar: '#d9532b', ink: '#2e1c0a' },
      text: { tag: 'STEREO', brand: 'STEREO CASSETTE', num: '90', sub: '2X30 MIN', hatch: true } },
    { name: '透明灰', code: 'CLEAR 11', pair: ['#ccd1d3', '#f4f4f2'],
      colors: { shell: '#ccd1d3', label: '#f4f4f2', face: '#c2c8cb', reel: '#eceae4', bar: '#b6bdc0', ink: '#2f3438' },
      text: { tag: 'A  INDEX', brand: 'CLEAR', side: 'A  SIDE', io: true } },
    { name: '青绿黄', code: 'TEAL 12', pair: ['#1f9c8f', '#f0c63c'],
      colors: { shell: '#1f9c8f', label: '#f0c63c', face: '#178a7f', reel: '#f0c63c', bar: '#efc63a', ink: '#0d2a26' },
      text: { tag: 'STUDIO QUALITY', brand: 'STEREO CASSETTE', side: 'A  INDEX', hatch: true, io: true } }
  ];

  const COLOR_DEFS = [
    { key: 'shell', name: '外壳', en: 'SHELL' },
    { key: 'label', name: '标签纸', en: 'LABEL' },
    { key: 'face',  name: '面板', en: 'FACE' },
    { key: 'reel',  name: '卷盘', en: 'REEL' },
    { key: 'bar',   name: '色条', en: 'BAR' },
    { key: 'ink',   name: '线条', en: 'INK' }
  ];

  const state = {
    colors: Object.assign({}, PRESETS[0].colors),
    text: PRESETS[0].text,
    label: { title: '', artist: '', no: '', genre: '', length: '', bpm: '', key: '', date: '' }
  };

  // ---------- 颜色工具 ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
  }
  function shade(hex, t) { return t >= 0 ? mix(hex, '#ffffff', t) : mix(hex, '#000000', -t); }
  function rgba(hex, a) {
    const [r, g, b] = hex2rgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }
  function luminance(hex) {
    const [r, g, b] = hex2rgb(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  function readableOn(hex, dark, light) {
    return luminance(hex) > 0.56 ? dark : light;
  }

  // ---------- 画布纹理 ----------
  const art = document.createElement('canvas');
  art.width = ART_W * 2;
  art.height = ART_H * 2;
  const ctx = art.getContext('2d');

  function pathRR(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawScrew(c, x, y) {
    ctx.beginPath(); ctx.arc(x, y, 8.5, 0, TAU);
    ctx.fillStyle = shade(c.shell, -0.34); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = c.ink; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 4.4, 0, TAU);
    ctx.fillStyle = shade(c.shell, 0.18); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.6;
    line(x - 3.8, y, x + 3.8, y);
    line(x, y - 3.8, x, y + 3.8);
  }

  // 外壳：圆角矩形底色 + 塑料颗粒，所有挤出层共用同一轮廓
  function drawShell(c) {
    pathRR(0, 0, ART_W, ART_H, RAD);
    ctx.fillStyle = c.shell; ctx.fill();

    ctx.save();
    pathRR(1.5, 1.5, ART_W - 3, ART_H - 3, RAD - 1.5);
    ctx.clip();

    const lg = ctx.createLinearGradient(0, 0, 0, ART_H);
    lg.addColorStop(0, 'rgba(255,255,255,.16)');
    lg.addColorStop(.35, 'rgba(255,255,255,.02)');
    lg.addColorStop(.72, 'rgba(0,0,0,.04)');
    lg.addColorStop(1, 'rgba(0,0,0,.20)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, ART_W, ART_H);

    const dark = luminance(c.shell) < 0.55;
    ctx.fillStyle = dark ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.17)';
    for (let y = 4, row = 0; y < ART_H; y += 8, row++) {
      const off = row % 2 ? 4 : 0;
      for (let x = off; x < ART_W; x += 8) {
        ctx.beginPath(); ctx.arc(x, y, 1.05, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  // 标签纸（横线、标题与各处小字）
  function drawPaper(c, t) {
    const X = 46, Y = 26, Wd = ART_W - 92, Hd = 112;
    pathRR(X, Y, Wd, Hd, 8);
    ctx.fillStyle = c.label; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = c.ink; ctx.stroke();

    ctx.save();
    pathRR(X, Y, Wd, Hd, 8); ctx.clip();

    ctx.strokeStyle = rgba(c.ink, .34); ctx.lineWidth = 1.6;
    line(X + 14, Y + 16, X + Wd - 14, Y + 16);

    const title = (state.label.title || '').trim() || t.brand || '';
    const artist = (state.label.artist || '').trim() || t.side || '';
    const num = (state.label.no || '').trim() || t.num || '';
    const genre = (state.label.genre || '').trim();
    const len = (state.label.length || '').trim() || t.sub || '';
    const meta = [
      state.label.bpm && ('BPM ' + state.label.bpm.trim()),
      state.label.key && ('KEY ' + state.label.key.trim()),
      state.label.date && state.label.date.trim()
    ].filter(Boolean).join('   ·   ');

    ctx.fillStyle = c.ink;
    ctx.textBaseline = 'alphabetic';

    // 左上：A SIDE / INDEX 标记
    if (t.tag) {
      ctx.textAlign = 'left';
      ctx.font = '700 10px Orbitron, Arial, sans-serif';
      ctx.letterSpacing = '2px';
      ctx.fillText(t.tag, X + 14, Y + 36);
      ctx.letterSpacing = '0px';
    }

    // 右上：曲风
    if (genre) {
      ctx.textAlign = 'right';
      ctx.font = '700 10px Orbitron, Arial, sans-serif';
      ctx.letterSpacing = '1px';
      ctx.fillText(genre.toUpperCase(), X + Wd - 14, Y + 36);
      ctx.letterSpacing = '0px';
    }

    // 主标题
    if (title) {
      const rightW = num ? 118 : 0;
      const maxW = Wd - 32 - rightW;
      let size = 26;
      ctx.letterSpacing = '1px';
      ctx.font = '900 26px Orbitron, "Arial Black", sans-serif';
      while (size > 13 && ctx.measureText(title).width > maxW) {
        size -= 1;
        ctx.font = '900 ' + size + 'px Orbitron, "Arial Black", sans-serif';
      }
      ctx.textAlign = 'left';
      ctx.fillText(title, X + 14, Y + 72);
      ctx.letterSpacing = '0px';
    }

    // 右侧编号
    if (num) {
      ctx.textAlign = 'right';
      ctx.font = 'italic 900 32px Orbitron, "Arial Black", sans-serif';
      ctx.fillText(num, X + Wd - 16, Y + 70);
    }

    // 编号下方：时长
    if (len) {
      ctx.textAlign = 'right';
      ctx.font = '700 9px Courier New, monospace';
      ctx.letterSpacing = '1px';
      ctx.fillText(len, X + Wd - 16, Y + 90);
      ctx.letterSpacing = '0px';
    }

    // 左下：作者
    if (artist) {
      ctx.textAlign = 'left';
      ctx.font = '700 10px Courier New, monospace';
      ctx.letterSpacing = '1px';
      ctx.fillText(artist, X + 14, Y + 90);
      ctx.letterSpacing = '0px';
    }

    // 右下：BPM / 调性 / 日期
    if (meta) {
      ctx.textAlign = 'right';
      ctx.font = '700 10px Courier New, monospace';
      ctx.letterSpacing = '1px';
      ctx.fillText(meta, X + Wd - 14, Y + 104);
      ctx.letterSpacing = '0px';
    }

    // IN / OUT 指示（无编号时）
    if (t.io && !num) {
      const bx = X + Wd - 62, by = Y + 48;
      ctx.textAlign = 'left';
      ctx.font = '700 8px Courier New, monospace';
      ctx.lineWidth = 1.6; ctx.strokeStyle = c.ink;
      ctx.fillText('IN', bx, by + 8);
      ctx.strokeRect(bx + 20, by, 9, 9);
      ctx.fillText('OUT', bx, by + 30);
      ctx.strokeRect(bx + 27, by + 22, 9, 9);
    }
    ctx.restore();
  }

  // 透明窗 + 双卷盘磁带
  function drawWindow(c) {
    pathRR(106, 150, 448, 112, 14);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = c.ink; ctx.stroke();

    pathRR(114, 158, 432, 96, 10);
    const wg = ctx.createLinearGradient(0, 158, 0, 254);
    wg.addColorStop(0, '#2c241f');
    wg.addColorStop(.5, '#171210');
    wg.addColorStop(1, '#261e1a');
    ctx.fillStyle = wg; ctx.fill();

    // 两盘磁带
    ctx.fillStyle = '#4b3126';
    ctx.beginPath(); ctx.arc(174, 206, 46, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(486, 206, 46, 0, TAU); ctx.fill();
    // 中间走带
    ctx.fillStyle = '#3b2820';
    ctx.fillRect(174, 186, 312, 40);
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    ctx.fillRect(174, 186, 312, 3);

    pathRR(114, 158, 432, 96, 10);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
  }

  // 底部色条
  function drawBand(c, t) {
    const X = 46, Y = 286, Wd = ART_W - 92, Hd = 44;
    pathRR(X, Y, Wd, Hd, 4);
    ctx.fillStyle = c.bar; ctx.fill();

    if (t.hatch) {
      ctx.save();
      pathRR(X, Y, Wd, Hd, 4); ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 2;
      for (let x = X + 8; x < X + Wd - 4; x += 9) line(x, Y + 7, x, Y + Hd - 7);
      ctx.restore();
    }

    if (t.band) {
      ctx.fillStyle = readableOn(c.bar, c.ink, c.label);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = '700 15px Orbitron, "Arial Black", sans-serif';
      ctx.letterSpacing = '2px';
      ctx.fillText(t.band, X + Wd / 2, Y + 28);
      ctx.letterSpacing = '0px';
    }

    pathRR(X, Y, Wd, Hd, 4);
    ctx.lineWidth = 3; ctx.strokeStyle = c.ink; ctx.stroke();
  }

  // 底部梯形与开孔
  function drawBottom(c, t) {
    if (t.trap === false) return;
    ctx.beginPath();
    ctx.moveTo(206, 346);
    ctx.lineTo(454, 346);
    ctx.lineTo(428, 402);
    ctx.lineTo(232, 402);
    ctx.closePath();
    ctx.fillStyle = shade(c.shell, -0.22); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = c.ink; ctx.stroke();

    ctx.fillStyle = shade(c.shell, -0.45);
    [300, 360, 420].forEach(x => {
      ctx.beginPath(); ctx.arc(x, 388, 5.5, 0, TAU); ctx.fill();
    });
  }

  function paint() {
    const c = state.colors, t = state.text || {};
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, ART_W, ART_H);
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'alphabetic';

    drawShell(c);

    ctx.save();
    pathRR(1.5, 1.5, ART_W - 3, ART_H - 3, RAD - 1.5);
    ctx.clip();

    drawPaper(c, t);

    // 玩家涂鸦直接印在标签面上
    if (dctx && doodle) {
      ctx.save();
      pathRR(46, 26, ART_W - 92, 112, 8);
      ctx.clip();
      ctx.drawImage(doodle, 46, 26, ART_W - 92, 112);
      ctx.restore();
      pathRR(46, 26, ART_W - 92, 112, 8);
      ctx.lineWidth = 3; ctx.strokeStyle = c.ink; ctx.stroke();
    }
    drawWindow(c);
    drawBand(c, t);
    drawBottom(c, t);

    ctx.restore();

    // 四角螺丝
    drawScrew(c, 32, 32); drawScrew(c, ART_W - 32, 32);
    drawScrew(c, 32, ART_H - 32); drawScrew(c, ART_W - 32, ART_H - 32);

    // 外框：一体闭合的圆角矩形
    pathRR(2, 2, ART_W - 4, ART_H - 4, RAD - 2);
    ctx.lineWidth = 3; ctx.strokeStyle = c.ink; ctx.stroke();
    pathRR(6.5, 6.5, ART_W - 13, ART_H - 13, RAD - 6);
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.stroke();

    front.style.backgroundImage = `url(${art.toDataURL('image/png')})`;
    front.style.backgroundColor = c.shell;
  }

  let rafId = 0;
  function schedulePaint() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; paint(); });
  }

  // ---------- 外壳厚度：同一圆角轮廓的挤出层 ----------
  const LAYER_COUNT = 23;
  const layerEls = [];
  function buildLayers() {
    const step = 46 / LAYER_COUNT;
    for (let i = 1; i <= LAYER_COUNT; i++) {
      const el = document.createElement('div');
      el.className = 'cs-layer';
      el.style.setProperty('--z', (23 - i * step).toFixed(2) + 'px');
      rig.insertBefore(el, front);
      layerEls.push(el);
    }
  }
  function paintLayers() {
    const shell = state.colors.shell;
    const n = layerEls.length;
    layerEls.forEach((el, i) => {
      const t = (i + 1) / n;
      const top = shade(shell, 0.16 - 0.34 * t);
      const mid = shade(shell, 0.02 - 0.26 * t);
      const bot = shade(shell, -0.20 - 0.22 * t);
      el.style.background = `linear-gradient(180deg, ${top} 0%, ${mid} 46%, ${bot} 100%)`;
    });
  }

  // ---------- 预设与色板 DOM ----------
  PRESETS.forEach((p, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cs-preset';
    btn.dataset.index = String(i);
    btn.innerHTML =
      `<span class="cs-preset-sw">` +
        `<i style="background:${p.pair[0]}"></i>` +
        `<i style="background:${p.pair[1]}"></i>` +
      `</span>` +
      `<span class="cs-preset-txt"><b>${p.name}</b><em>${p.code}</em></span>`;
    btn.addEventListener('click', () => {
      state.colors = Object.assign({}, p.colors);
      state.text = p.text;
      sync();
    });
    presetsEl.appendChild(btn);
  });

  COLOR_DEFS.forEach(def => {
    const row = document.createElement('label');
    row.className = 'cs-color-row';
    row.innerHTML =
      `<span class="cs-swatch"><input type="color" data-key="${def.key}" value="${state.colors[def.key]}"></span>` +
      `<span class="cs-color-name">${def.name}<em>${def.en}</em></span>` +
      `<span class="cs-color-hex" data-hex="${def.key}">${state.colors[def.key]}</span>`;
    row.querySelector('input').addEventListener('input', e => {
      state.colors[def.key] = e.target.value;
      sync();
    });
    colorsEl.appendChild(row);
  });

  // ---------- 磁带标签文字 + 上传入口 ----------
  const titleIn = document.getElementById('csTitle');
  const uploadBtn = document.getElementById('csUpload');
  const FIELD_MAP = {
    title: 'csTitle', artist: 'csArtist', no: 'csNo', genre: 'csGenre',
    length: 'csLength', bpm: 'csBpm', key: 'csKey', date: 'csDate'
  };

  Object.keys(FIELD_MAP).forEach(k => {
    const inp = document.getElementById(FIELD_MAP[k]);
    if (!inp) return;
    inp.addEventListener('input', () => {
      state.label[k] = inp.value;
      if (k === 'length') autoLength = '';
      schedulePaint();
    });
  });

  if (uploadBtn) {
    uploadBtn.addEventListener('click', () => {
      const title = titleIn ? titleIn.value.trim() : '';
      const artistEl = document.getElementById('csArtist');
      const artist = artistEl ? artistEl.value.trim() : '';
      const upTitle = document.getElementById('upTitle');
      const upAuthor = document.getElementById('upAuthor');
      if (upTitle && title) upTitle.value = title;
      if (upAuthor && artist) upAuthor.value = artist;
      const modal = document.getElementById('uploadModal');
      if (modal) modal.classList.add('active');
    });
  }

  // ---------- 标签涂鸦 ----------
  const doodle = document.getElementById('csDoodle');
  const doodleColorsEl = document.getElementById('csDoodleColors');
  const dctx = doodle ? doodle.getContext('2d') : null;
  let doodleTool = 'brush';
  let brushColor = state.colors.ink;

  if (dctx) {
    dctx.lineCap = 'round';
    dctx.lineJoin = 'round';
  }

  function doodlePoint(e) {
    const r = doodle.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * doodle.width / r.width,
      y: (e.clientY - r.top) * doodle.height / r.height
    };
  }
  function doodleDot(p) {
    dctx.globalCompositeOperation = doodleTool === 'eraser' ? 'destination-out' : 'source-over';
    dctx.fillStyle = brushColor;
    dctx.beginPath();
    dctx.arc(p.x, p.y, doodleTool === 'eraser' ? 13 : 4.5, 0, TAU);
    dctx.fill();
    dctx.globalCompositeOperation = 'source-over';
    schedulePaint();
  }
  function doodleLine(a, b) {
    dctx.globalCompositeOperation = doodleTool === 'eraser' ? 'destination-out' : 'source-over';
    dctx.strokeStyle = brushColor;
    dctx.lineWidth = doodleTool === 'eraser' ? 26 : 9;
    dctx.beginPath();
    dctx.moveTo(a.x, a.y);
    dctx.lineTo(b.x, b.y);
    dctx.stroke();
    dctx.globalCompositeOperation = 'source-over';
    schedulePaint();
  }

  if (doodle && dctx) {
    let painting = false, lastPt = null;
    doodle.addEventListener('pointerdown', e => {
      e.preventDefault();
      painting = true;
      lastPt = doodlePoint(e);
      try { doodle.setPointerCapture(e.pointerId); } catch (_) {}
      doodleDot(lastPt);
    });
    doodle.addEventListener('pointermove', e => {
      if (!painting) return;
      const p = doodlePoint(e);
      doodleLine(lastPt, p);
      lastPt = p;
    });
    ['pointerup', 'pointercancel'].forEach(ev => {
      doodle.addEventListener(ev, e => {
        painting = false;
        try { doodle.releasePointerCapture(e.pointerId); } catch (_) {}
      });
    });
  }

  if (doodle && doodleColorsEl) {
    KEYS.forEach(k => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.dataset.key = k;
      chip.title = k.toUpperCase();
      chip.addEventListener('click', () => {
        brushColor = state.colors[k];
        doodleTool = 'brush';
        doodleColorsEl.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === chip));
        updateDoodleTools();
      });
      doodleColorsEl.appendChild(chip);
      if (state.colors[k] === brushColor) chip.classList.add('active');
    });
  }

  const doodleToolBtns = Array.prototype.slice.call(document.querySelectorAll('.cs-tool[data-tool]'));
  doodleToolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      doodleTool = btn.dataset.tool;
      updateDoodleTools();
    });
  });
  function updateDoodleTools() {
    doodleToolBtns.forEach(b => b.classList.toggle('active', b.dataset.tool === doodleTool));
  }
  const doodleClearBtn = document.getElementById('csDoodleClear');
  if (doodleClearBtn && dctx) {
    doodleClearBtn.addEventListener('click', () => {
      dctx.clearRect(0, 0, doodle.width, doodle.height);
      schedulePaint();
    });
  }
  function syncDoodleColors() {
    if (!doodleColorsEl) return;
    doodleColorsEl.querySelectorAll('button').forEach(chip => {
      chip.style.background = state.colors[chip.dataset.key];
    });
    if (doodle) doodle.style.background = state.colors.label;
  }

  // ---------- 上架到编曲库 ----------
  const publishBtn = document.getElementById('csPublish');
  const audioIn = document.getElementById('csAudioFile');
  let studioAudio = null;
  let autoLength = '';

  function fmtDur(sec) {
    if (!sec || !isFinite(sec)) return '';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function readDuration(file) {
    return new Promise(resolve => {
      const a = document.createElement('audio');
      a.preload = 'metadata';
      const url = URL.createObjectURL(file);
      a.onloadedmetadata = () => { const d = fmtDur(a.duration); URL.revokeObjectURL(url); resolve(d); };
      a.onerror = () => { URL.revokeObjectURL(url); resolve(''); };
      a.src = url;
    });
  }
  function hasDoodleMark() {
    if (!dctx) return false;
    const data = dctx.getImageData(0, 0, doodle.width, doodle.height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 8) return true;
    }
    return false;
  }

  async function publishStudioTape() {
    const file = studioAudio;
    if (!file) return;
    const label = state.label;
    if (!label.title.trim()) { alert('先在标签上写个曲名，再上架~'); if (titleIn) titleIn.focus(); return; }

    if (!label.length.trim() || label.length === autoLength) {
      const d = await readDuration(file);
      if (d) {
        label.length = d;
        autoLength = d;
        const lenInput = document.getElementById('csLength');
        if (lenInput) lenInput.value = d;
        schedulePaint();
      }
    }

    const c = state.colors;
    const track = {
      id: 'custom-' + Date.now(),
      title: label.title.trim(),
      author: label.artist.trim() || '佚名',
      album: '磁带工坊',
      category: '风格',
      subCategory: label.genre.trim(),
      tags: [label.genre.trim(), '工坊磁带'].filter(Boolean),
      description: '',
      color: 'aurora',
      duration: label.length.trim(),
      bpm: label.bpm.trim(),
      key: label.key.trim(),
      date: label.date.trim(),
      skin: { shell: c.shell, label: c.label, band: c.bar, ink: c.ink, reel: c.reel },
      doodle: hasDoodleMark() ? doodle.toDataURL('image/png') : '',
      hasAudio: true,
      fileName: file.name,
      fileSize: file.size,
      isDemo: false,
      fromStudio: true,
      createdAt: Date.now()
    };

    studioAudio = null;
    if (audioIn) audioIn.value = '';

    if (typeof window.__publishStudioTrack === 'function') {
      try {
        await window.__publishStudioTrack(track, file);
      } finally {
        if (publishBtn) publishBtn.textContent = '📤 上架到编曲库';
      }
    }
  }

  if (publishBtn && audioIn) {
    publishBtn.addEventListener('click', () => {
      if (!state.label.title.trim()) { alert('先在标签上写个曲名，再上架~'); if (titleIn) titleIn.focus(); return; }
      if (!studioAudio) {
        publishBtn.textContent = '🎧 选好音频就上架';
        audioIn.click();
        return;
      }
      publishBtn.textContent = '⏳ 正在保存 ' + (studioAudio.size / 1048576).toFixed(1) + ' MB…';
      publishStudioTape();
    });
    audioIn.addEventListener('change', e => {
      const f = e.target.files[0] || null;
      const encrypted = f && typeof isEncryptedAudioFile === 'function' && isEncryptedAudioFile(f);
      const supported = !f || typeof isAudioFile !== 'function' || isAudioFile(f);
      if (f && (encrypted || !supported)) {
        studioAudio = null;
        audioIn.value = '';
        publishBtn.textContent = '📤 上架到编曲库';
        alert(typeof audioRejectMessage === 'function' ? audioRejectMessage(f) : '请选择音频文件（MP3 / WAV / OGG / FLAC 等）！');
        return;
      }
      studioAudio = f;
      if (!studioAudio) { publishBtn.textContent = '📤 上架到编曲库'; return; }
      publishBtn.textContent = '⏳ 正在保存 ' + (studioAudio.size / 1048576).toFixed(1) + ' MB…';
      publishStudioTape();
    });
  }

  function matchPreset() {
    return PRESETS.findIndex(p =>
      KEYS.every(k => String(p.colors[k]).toLowerCase() === String(state.colors[k]).toLowerCase())
    );
  }

  function sync() {
    KEYS.forEach(k => shellEl.style.setProperty('--' + k, state.colors[k]));

    colorsEl.querySelectorAll('.cs-swatch').forEach(sw => {
      const k = sw.querySelector('input').dataset.key;
      sw.style.background = state.colors[k];
    });
    colorsEl.querySelectorAll('input[type=color]').forEach(inp => {
      inp.value = state.colors[inp.dataset.key];
    });
    colorsEl.querySelectorAll('[data-hex]').forEach(el => {
      el.textContent = String(state.colors[el.dataset.hex]).toUpperCase();
    });

    const idx = matchPreset();
    presetsEl.querySelectorAll('.cs-preset').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.index) === idx);
    });
    if (badgeEl) {
      badgeEl.textContent = idx >= 0
        ? `PRESET ${String(idx + 1).padStart(2, '0')} · ${PRESETS[idx].name}`
        : 'CUSTOM · 自定义配色';
    }
    paintLayers();
    syncDoodleColors();
    schedulePaint();
  }

  // ---------- 3D 旋转 / 光标跟随 ----------
  const DEFAULT_RX = 12, DEFAULT_RY = -18;
  let rx = DEFAULT_RX, ry = DEFAULT_RY;
  let mx = 0, my = 0;
  let targetRx = DEFAULT_RX, targetRy = DEFAULT_RY, targetMx = 0, targetMy = 0;
  let followRaf = 0;
  function applyRotation() {
    rig.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    rig.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    rig.style.setProperty('--mx', mx.toFixed(2) + 'px');
    rig.style.setProperty('--my', my.toFixed(2) + 'px');
  }

  // 磁带跟随光标：指针在舞台内移动时，整盘向光标方向轻微位移并转向，移出后回正
  function followTick() {
    followRaf = 0;
    const drx = targetRx - rx, dry = targetRy - ry;
    const dmx = targetMx - mx, dmy = targetMy - my;
    if (Math.abs(drx) < 0.04 && Math.abs(dry) < 0.04 &&
        Math.abs(dmx) < 0.04 && Math.abs(dmy) < 0.04) {
      rx = targetRx; ry = targetRy; mx = targetMx; my = targetMy;
      applyRotation();
      return;
    }
    rx += drx * 0.16; ry += dry * 0.16;
    mx += dmx * 0.16; my += dmy * 0.16;
    applyRotation();
    followRaf = requestAnimationFrame(followTick);
  }
  function followTo(tx, ty, tmx, tmy) {
    targetRx = tx; targetRy = ty; targetMx = tmx; targetMy = tmy;
    if (!followRaf) followRaf = requestAnimationFrame(followTick);
  }

  let drag = null;
  scene.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== undefined) return;
    if (followRaf) { cancelAnimationFrame(followRaf); followRaf = 0; }
    targetRx = rx; targetRy = ry;
    drag = { x: e.clientX, y: e.clientY, rx, ry, id: e.pointerId };
    scene.classList.add('dragging');
    try { scene.setPointerCapture(e.pointerId); } catch (_) {}
  });
  scene.addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      ry = clamp(drag.ry + dx * 0.30, -46, 10);
      rx = clamp(drag.rx + dy * 0.24, -6, 34);
      targetRx = rx; targetRy = ry;
      applyRotation();
      return;
    }
    if (drag) return;
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const rect = scene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1) - 0.5;
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1) - 0.5;
    followTo(
      clamp(DEFAULT_RX + ny * 14, -6, 34),
      clamp(DEFAULT_RY + nx * 20, -46, 10),
      nx * 80,
      ny * 52
    );
  });
  scene.addEventListener('pointerleave', () => {
    if (!drag) followTo(DEFAULT_RX, DEFAULT_RY, 0, 0);
  });
  function endDrag(e) {
    if (!drag) return;
    drag = null;
    scene.classList.remove('dragging');
    try { scene.releasePointerCapture(e.pointerId); } catch (_) {}
  }
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', endDrag);
  scene.addEventListener('dblclick', () => {
    if (followRaf) { cancelAnimationFrame(followRaf); followRaf = 0; }
    rx = DEFAULT_RX; ry = DEFAULT_RY; mx = 0; my = 0;
    targetRx = DEFAULT_RX; targetRy = DEFAULT_RY; targetMx = 0; targetMy = 0;
    applyRotation();
  });

  // ---------- 自适应缩放 ----------
  let lastKey = '';
  function fitScale() {
    const w = scene.clientWidth;
    const h = scene.clientHeight;
    if (!w || w < 40 || !h || h < 40) return;
    const key = w + 'x' + h;
    if (key === lastKey) return;
    lastKey = key;
    // 同时受左右宽度和可视区高度限制，避免磁带在左栏里留出大片空白
    const scaleW = (w - 30) / 760;
    const scaleH = (h - 70) / ART_H;
    const scale = clamp(Math.min(scaleW, scaleH), 0.36, 1);
    rig.style.setProperty('--cs-scale', scale.toFixed(3));
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(fitScale).observe(scene);
  }
  window.addEventListener('resize', fitScale);

  window.__studioRefresh = () => {
    requestAnimationFrame(() => { lastKey = ''; fitScale(); });
  };

  // ---------- 启动 ----------
  buildLayers();
  applyRotation();
  sync();
  fitScale();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(schedulePaint);
  }
})();
