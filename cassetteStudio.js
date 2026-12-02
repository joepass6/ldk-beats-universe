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

  // --- 十二款磁带贴图（从参考图逐盘拆出的独立皮肤，顺序为原图从左到右、从上到下） ---
  const PRESETS = [
    { name: '午夜黑红', code: 'MIDNIGHT 01', tex: 'tape-skins/tape_01.png',
      colors: { shell: '#1b1b1e', label: '#f3e7c8', face: '#d65e50', reel: '#ad9f93', bar: '#f1ead2', ink: '#101418' },
      text: { tag: 'A  SIDE', brand: 'AUDIO TAPE', num: '60', sub: '2X30 MIN' } },
    { name: '奶油酒红', code: 'BURGUNDY 02', tex: 'tape-skins/tape_02.png',
      colors: { shell: '#d8d2bd', label: '#fbf0cd', face: '#4c2b26', reel: '#a09c8b', bar: '#4c2b26', ink: '#391e1b' },
      text: { tag: 'A  INDEX', brand: 'STEREO CASSETTE', num: '90', sub: '2X45 MIN' } },
    { name: '黑橄榄', code: 'OLIVE 03', tex: 'tape-skins/tape_03.png',
      colors: { shell: '#1a1a1e', label: '#fbf0cd', face: '#a7ad6d', reel: '#949570', bar: '#1a1a1e', ink: '#0d0e12' },
      text: { tag: 'B  SIDE', brand: 'LOW NOISE', num: '90', sub: '2X45 MIN' } },
    { name: '银白大卷', code: 'SILVER 04', tex: 'tape-skins/tape_04.png',
      colors: { shell: '#d8d7d1', label: '#fbf0cf', face: '#979790', reel: '#423434', bar: '#d4d6cf', ink: '#150e0f' },
      text: { tag: 'B  INDEX', brand: 'STEREO', num: '60', sub: '2X30 MIN', io: true } },
    { name: '黑胶大卷', code: 'BIG REEL 05', tex: 'tape-skins/tape_05.png',
      colors: { shell: '#17171b', label: '#faf0d1', face: '#1d0f13', reel: '#979e98', bar: '#101318', ink: '#0b0c0e' },
      text: { tag: 'B  SIDE', brand: 'STEREO CASSETTE', num: '60', sub: '2X30 MIN' } },
    { name: '蓝带银壳', code: 'BLUE 06', tex: 'tape-skins/tape_06.png',
      colors: { shell: '#d8d7d1', label: '#fdf0cd', face: '#3d567a', reel: '#b0b2ae', bar: '#3d567a', ink: '#171e2f' },
      text: { tag: 'A  INDEX', brand: 'INDEX', num: '90', sub: '2X45 MIN' } },
    { name: '朱红黑面', code: 'VERMILION 07', tex: 'tape-skins/tape_07.png',
      colors: { shell: '#f15148', label: '#fcf2d2', face: '#131518', reel: '#b8ada2', bar: '#e2483f', ink: '#0f0a0c' },
      text: { tag: 'B  SIDE', brand: 'AUDIO', num: '60', sub: '2X30 MIN', band: 'NOISE REDUCTION' } },
    { name: '湖蓝米白', code: 'LAKE 08', tex: 'tape-skins/tape_08.png',
      colors: { shell: '#1a1a1e', label: '#fdf1cf', face: '#52a7cd', reel: '#77a2b3', bar: '#52a7cd', ink: '#0b0a0e' },
      text: { tag: 'A  INDEX', brand: 'STEREO', num: '90', sub: '2X45 MIN', hatch: true } },
    { name: '黑胶白卷', code: 'GRAPHITE 09', tex: 'tape-skins/tape_09.png',
      colors: { shell: '#141418', label: '#ede8d3', face: '#1c1418', reel: '#adb1ad', bar: '#101318', ink: '#120c0f' },
      text: { tag: 'B  SIDE', brand: 'LOW NOISE', num: '60', sub: '2X30 MIN', hatch: true } },
    { name: '黑底红带', code: 'RED BAND 10', tex: 'tape-skins/tape_10.png',
      colors: { shell: '#17171b', label: '#fcefcb', face: '#c84a42', reel: '#817e79', bar: '#c84a42', ink: '#0b0d10' },
      text: { tag: 'A  SIDE', brand: 'AUDIO TAPE', num: '90', sub: '2X45 MIN' } },
    { name: '奶油砖红', code: 'TERRACOTTA 11', tex: 'tape-skins/tape_11.png',
      colors: { shell: '#ead4ab', label: '#fbf1cd', face: '#cd6253', reel: '#c1ab91', bar: '#cd6253', ink: '#0e1115' },
      text: { tag: 'A  INDEX', brand: 'STEREO CASSETTE', num: '90', sub: '2X45 MIN' } },
    { name: '黑胶香槟', code: 'CHAMPAGNE 12', tex: 'tape-skins/tape_12.png',
      colors: { shell: '#141418', label: '#fdf6de', face: '#ddc6ab', reel: '#6c5f5e', bar: '#d04a44', ink: '#0e0f12' },
      text: { tag: 'A  SIDE', brand: 'AUDIO TAPE', num: '90', sub: '2X45 MIN' } }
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
    tex: PRESETS[0].tex,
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
    shellEl.classList.remove('tex-mode');
  }

  // 贴图皮肤：直接使用从参考图拆出的整盘正面纹理，卷盘已烘焙在图里
  function applySkin() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    const c = state.colors;
    front.style.backgroundImage = `url(${state.tex})`;
    front.style.backgroundColor = c.shell;
    shellEl.classList.add('tex-mode');
  }

  let rafId = 0;
  function schedulePaint() {
    if (state.tex) { applySkin(); return; }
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
      `<img class="cs-preset-tex" src="${p.tex}" alt="${p.name}" loading="lazy">` +
      `<span class="cs-preset-txt"><b>${p.name}</b><em>${p.code}</em></span>`;
    btn.addEventListener('click', () => {
      state.colors = Object.assign({}, p.colors);
      state.text = p.text;
      state.tex = p.tex;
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
      state.tex = '';   // 改色即切回可编辑矢量外壳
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
      state.tex = '';   // 写标签文字即切回可编辑矢量外壳
      schedulePaint();
      updateBadge();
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
    state.tex = '';   // 涂鸦需要矢量外壳承载
    updateBadge();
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
    state.tex = '';
    updateBadge();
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

    if (!label.length.trim()) {
      const d = await readDuration(file);
      if (d) {
        label.length = d;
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
    if (publishBtn) publishBtn.textContent = '📤 上架到编曲库';

    if (typeof window.__publishStudioTrack === 'function') {
      await window.__publishStudioTrack(track, file);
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
      publishBtn.textContent = '📤 正在上架…';
      publishStudioTape();
    });
    audioIn.addEventListener('change', e => {
      studioAudio = e.target.files[0] || null;
      if (!studioAudio) { publishBtn.textContent = '📤 上架到编曲库'; return; }
      publishBtn.textContent = '📤 正在上架…';
      publishStudioTape();
    });
  }

  function matchPreset() {
    return PRESETS.findIndex(p =>
      p.tex === state.tex &&
      KEYS.every(k => String(p.colors[k]).toLowerCase() === String(state.colors[k]).toLowerCase())
    );
  }

  // 预设按钮高亮 + 顶部徽标：贴图皮肤 / 自定义矢量外壳
  function updateBadge() {
    const idx = matchPreset();
    presetsEl.querySelectorAll('.cs-preset').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.index) === idx);
    });
    if (!badgeEl) return;
    if (idx >= 0) {
      badgeEl.textContent = `SKIN ${String(idx + 1).padStart(2, '0')} · ${PRESETS[idx].name}`;
    } else {
      badgeEl.textContent = 'CUSTOM · 自定义矢量外壳';
    }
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

    updateBadge();
    paintLayers();
    syncDoodleColors();
    if (state.tex) applySkin(); else schedulePaint();
  }

  // ---------- 3D 旋转 ----------
  const DEFAULT_RX = 12, DEFAULT_RY = -18;
  let rx = DEFAULT_RX, ry = DEFAULT_RY;
  function applyRotation() {
    rig.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    rig.style.setProperty('--ry', ry.toFixed(2) + 'deg');
  }

  let drag = null;
  scene.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== undefined) return;
    drag = { x: e.clientX, y: e.clientY, rx, ry, id: e.pointerId };
    scene.classList.add('dragging');
    try { scene.setPointerCapture(e.pointerId); } catch (_) {}
  });
  scene.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    ry = clamp(drag.ry + dx * 0.30, -46, 10);
    rx = clamp(drag.rx + dy * 0.24, -6, 34);
    applyRotation();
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
    rx = DEFAULT_RX; ry = DEFAULT_RY;
    applyRotation();
  });

  // ---------- 自适应缩放 ----------
  let lastWidth = 0;
  function fitScale() {
    const w = scene.clientWidth;
    if (!w || w < 40 || w === lastWidth) return;
    lastWidth = w;
    const scale = clamp((w - 30) / 760, 0.36, 1);
    rig.style.setProperty('--cs-scale', scale.toFixed(3));
    scene.style.height = Math.round(ART_H * scale + 140) + 'px';
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(fitScale).observe(scene);
  }
  window.addEventListener('resize', fitScale);

  window.__studioRefresh = () => {
    requestAnimationFrame(() => { lastWidth = 0; fitScale(); });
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
