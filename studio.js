// ===== 磁带工坊：3D 磁带外观自定义 =====
(function initStudio() {
  const view = document.getElementById('studioView');
  if (!view) return;

  const rig = document.getElementById('csRig');
  const scene = document.getElementById('csScene');
  const presetBox = document.getElementById('csPresets');
  const colorBox = document.getElementById('csColors');
  const badge = document.getElementById('csPaletteName');

  const PRESETS = [
    { name: '黑胶琥珀', shell: '#b08a86', shellD: '#7d5c59', label: '#e6dfc7', strip: '#c9714a' },
    { name: '午夜蓝', shell: '#2f5f9e', shellD: '#1d3f6d', label: '#dfe6ef', strip: '#39d9d0' },
    { name: '军绿', shell: '#4f6b3f', shellD: '#354a2a', label: '#e4e6cf', strip: '#d8c24a' },
    { name: '樱粉', shell: '#c9557e', shellD: '#8f3557', label: '#f3e3e8', strip: '#a855f7' },
    { name: '石墨黑', shell: '#24242c', shellD: '#101014', label: '#cfc9b8', strip: '#7dff7d' }
  ];

  let skin = { shell: PRESETS[0].shell, shellD: PRESETS[0].shellD, label: PRESETS[0].label, strip: PRESETS[0].strip };
  let presetName = PRESETS[0].name;
  try {
    const saved = JSON.parse(localStorage.getItem('ldk_studio_skin') || 'null');
    if (saved && saved.shell) { skin = saved.skin || skin; presetName = saved.presetName || presetName; }
  } catch (e) {}

  function apply() {
    view.style.setProperty('--cs-shell', skin.shell);
    view.style.setProperty('--cs-shell-d', skin.shellD);
    view.style.setProperty('--cs-label', skin.label);
    view.style.setProperty('--cs-strip', skin.strip);
    if (badge) badge.textContent = 'PRESET · ' + presetName;
    presetBox.querySelectorAll('.cs-preset').forEach(el => {
      el.classList.toggle('active', el.dataset.name === presetName);
    });
  }

  function save() {
    try { localStorage.setItem('ldk_studio_skin', JSON.stringify({ skin, presetName })); } catch (e) {}
  }

  // 预设
  PRESETS.forEach(p => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cs-preset';
    btn.dataset.name = p.name;
    btn.innerHTML = `<i style="background:${p.shell}"></i><i style="background:${p.strip}"></i>${p.name}`;
    btn.onclick = () => {
      skin = { shell: p.shell, shellD: p.shellD, label: p.label, strip: p.strip };
      presetName = p.name;
      apply();
      syncColorInputs();
      save();
    };
    presetBox.appendChild(btn);
  });

  // 自定义颜色
  const COLOR_FIELDS = [
    ['外壳 SHELL', 'shell'],
    ['标签 LABEL', 'label'],
    ['色条 STRIP', 'strip']
  ];
  function syncColorInputs() {
    colorBox.querySelectorAll('input[data-key]').forEach(inp => {
      inp.value = skin[inp.dataset.key] || '#000000';
    });
  }
  COLOR_FIELDS.forEach(([label, key]) => {
    const row = document.createElement('label');
    row.className = 'cs-color-row';
    row.innerHTML = `<span>${label}</span><input type="color" data-key="${key}" value="${skin[key]}">`;
    const inp = row.querySelector('input');
    inp.oninput = () => {
      skin[key] = inp.value;
      if (key === 'shell') skin.shellD = shade(inp.value, -0.28);
      presetName = '自定义';
      apply();
      save();
    };
    colorBox.appendChild(row);
  });

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const r = clamp(((n >> 16) & 255) * (1 + amt));
    const g = clamp(((n >> 8) & 255) * (1 + amt));
    const b = clamp((n & 255) * (1 + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // 拖拽旋转
  let rotX = -14, rotY = -26, dragging = false, lastX = 0, lastY = 0;
  function applyRot() {
    rig.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
  }
  scene.addEventListener('pointerdown', e => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    if (scene.setPointerCapture) scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove', e => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.5;
    rotX = Math.max(-70, Math.min(70, rotX - (e.clientY - lastY) * 0.4));
    lastX = e.clientX;
    lastY = e.clientY;
    applyRot();
  });
  const endDrag = () => { dragging = false; };
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', endDrag);
  scene.addEventListener('dblclick', () => {
    rotX = -14;
    rotY = -26;
    applyRot();
  });

  apply();
  syncColorInputs();
  applyRot();
  window.__studioRefresh = apply;
})();
