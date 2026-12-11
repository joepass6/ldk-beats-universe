/* ========================================
   🎨 LDK 编曲宇宙 - 主脚本
   ======================================== */

// ===== 1. 背景：Canvas 2D 极坐标涡旋（Balatro 风，不依赖 WebGL） =====
(function initVortexBackground() {
  const canvas = document.getElementById('vortexCanvas');
  const layer = document.querySelector('.bg-layer');
  if (!canvas || !layer) return;
  try {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 256x256 白噪声查找表，双线性采样得到平滑值噪声（比逐像素 Math.sin 哈希快很多）
    const N = 256, MASK = N - 1;
    const LUT = new Float32Array(N * N);
    for (let i = 0; i < LUT.length; i++) LUT[i] = Math.random();

    function noise(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const fx = x - xi, fy = y - yi;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const x0 = xi & MASK, x1 = (xi + 1) & MASK;
      const y0 = (yi & MASK) * N, y1 = ((yi + 1) & MASK) * N;
      const a = LUT[y0 + x0], b = LUT[y0 + x1], c = LUT[y1 + x0], d = LUT[y1 + x1];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function fbm(x, y, oct) {
      let s = 0, amp = 0.5, f = 1, norm = 0;
      for (let i = 0; i < oct; i++) {
        s += amp * noise(x * f, y * f);
        norm += amp; f *= 2.01; amp *= 0.5;
      }
      return s / norm;
    }
    const ss = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const mixc = (out, col, t) => {
      out[0] += (col[0] - out[0]) * t;
      out[1] += (col[1] - out[1]) * t;
      out[2] += (col[2] - out[2]) * t;
    };

    // 暗红 / 酒红打底 + 靛蓝、青蓝、紫带（无粉调）
    const BASE = [9, 5, 8];
    const WINE = [92, 17, 27];
    const RED = [130, 28, 36];
    const INDIGO = [34, 38, 108];
    const BLUE = [22, 58, 124];
    const TEAL = [16, 92, 92];
    const VIOLET = [60, 32, 106];

    let W = 1, H = 1, img = null, data = null;
    let raf = 0, lastDraw = 0, resizeRaf = 0;

    function rebuild() {
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const bw = Math.max(320, Math.min(560, Math.round(cw * 0.34)));
      const bh = Math.max(180, Math.round(bw * ch / Math.max(1, cw)));
      if (bw === W && bh === H) return;
      W = bw; H = bh;
      canvas.width = W; canvas.height = H;
      img = ctx.createImageData(W, H);
      data = img.data;
      render(performance.now());
    }

    function render(now) {
      const t = now * 0.001;
      const rot = t * 0.13; // 约 48s 一圈，缓慢但能明显看出在转
      const aspect = W / H;
      const col = [0, 0, 0];
      let p = 0;
      for (let y = 0; y < H; y++) {
        const ny = ((y + 0.5) / H) * 2 - 1;
        for (let x = 0; x < W; x++) {
          const nx = (((x + 0.5) / W) * 2 - 1) * aspect;
          const rr = Math.sqrt(nx * nx + ny * ny) * 0.55;
          // 极坐标 + 半径扭转 → 由中心向外拧成螺旋
          const ang = Math.atan2(ny, nx) + rot + 1.25 / (rr + 0.34);
          const px = Math.cos(ang) * (rr * 2.2 + 0.2);
          const py = Math.sin(ang) * (rr * 2.2 + 0.2);
          // 两级域扭曲，让色带缓慢翻滚
          const qx = fbm(px + 3.1 + t * 0.02, py - 1.7, 2);
          const qy = fbm(px - 2.3, py + 4.6 - t * 0.017, 2);
          const n = fbm(px + 1.8 * qx, py + 1.8 * qy, 3);
          const band = fbm(px * 1.3 - 1.5 * qx, py * 1.3 + 1.2 * qy, 2);
          const fil = 0.5 + 0.5 * Math.sin(ang * 3.2 + n * 2.6);

          col[0] = BASE[0]; col[1] = BASE[1]; col[2] = BASE[2];
          mixc(col, WINE, ss(0.24, 0.70, n));
          mixc(col, VIOLET, ss(0.30, 0.78, n * 0.6 + band * 0.4) * 0.7);
          mixc(col, INDIGO, ss(0.34, 0.84, band) * 0.85);
          mixc(col, BLUE, ss(0.42, 0.88, fil * 0.6 + band * 0.4) * 0.6);
          mixc(col, TEAL, ss(0.55, 0.92, qy * 0.6 + fil * 0.4) * 0.55);
          mixc(col, RED, ss(0.60, 0.94, n * band * 1.7) * 0.55);

          const light = 0.72 + 0.5 * (1 - ss(0, 1.0, rr));
          const vig = 1 - ss(0.60, 1.30, rr) * 0.62;
          data[p++] = Math.max(0, Math.min(255, col[0] * light * vig));
          data[p++] = Math.max(0, Math.min(255, col[1] * light * vig));
          data[p++] = Math.max(0, Math.min(255, col[2] * light * vig));
          data[p++] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - lastDraw < 33) return; // ~30fps，背景不需要满帧
      lastDraw = now;
      render(now);
    }
    function start() {
      if (raf) return;
      lastDraw = 0;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    rebuild();
    if (!reduce) start();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else if (!reduce) start();
    });
    window.addEventListener('resize', () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(rebuild);
    });
  } catch (err) {
    console.warn('[bg] vortex disabled:', err);
    canvas.style.display = 'none';
    layer.classList.add('no-webgl');
  }
})();


// ===== 2. 数据管理 =====
const LS_KEY = 'ldk_music_data_v1';
// 内置示例曲目被删除后记录在这里，刷新后也不会再出现
const HIDDEN_DEMOS_KEY = 'ldk_hidden_demos_v1';

function readHiddenDemos() {
  try {
    const list = JSON.parse(localStorage.getItem(HIDDEN_DEMOS_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}
let musicLibrary = [];

// 内置示例曲目（使用可在线播放的公开音频）
const DEMO_TRACKS = [
  {
    id: 'demo-bossa',
    title: 'Bossa Nova 休闲 放松',
    author: 'Alan Silvestri',
    album: '试听磁带',
    category: '风格',
    subCategory: 'Bossa Nova',
    tags: ['Bossa Nova', '休闲', '放松'],
    description: 'Bossa Nova 的轻快律动配上松弛的和声，像午后海边的一杯冷饮。',
    color: 'sunset',
    audioUrl: 'audio/bossa-nova-alan-silvestri.mp3',
    duration: '1:38',
    isDemo: true
  },
  {
    id: 'demo-yeha',
    title: '夜海琴踪',
    author: '佚名',
    album: '试听磁带',
    category: '情绪',
    subCategory: '夜海钢琴',
    tags: ['钢琴', '夜海', '纯音乐'],
    description: '夜色漫过海面，琴声循着浪线一路远去。',
    color: 'ocean',
    audioUrl: 'audio/yehai-qinzong.wav',
    duration: '3:44',
    isDemo: true
  },
  {
    id: 'demo-1',
    title: '午后新闻',
    author: 'LDK',
    album: '独立单曲',
    category: '情绪',
    subCategory: '放松场景钢琴主旋律',
    tags: ['钢琴', 'lofi', '放松'],
    description: '午后慵懒的阳光洒在窗台上，收音机里传来熟悉的新闻播报声，这就是最惬意的下午茶时光。',
    color: 'aurora',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/03/15/audio_1f1a2f6a7e.mp3',
    duration: '2:34',
    isDemo: true
  },
  {
    id: 'demo-2',
    title: '未来飞船引擎前',
    author: 'LDK',
    album: '场景配乐 Vol.1',
    category: '场景',
    subCategory: '未来场景',
    tags: ['合成器', '科幻', '电子'],
    description: '站在巨大的飞船引擎前，感受离子推进器的低鸣与脉动。',
    color: 'ocean',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/08/23/audio_d16737dc28.mp3',
    duration: '3:12',
    isDemo: true
  },
  {
    id: 'demo-3',
    title: '午夜 EMO 卧室',
    author: 'LDK',
    album: '深夜独白',
    category: '场景',
    subCategory: '卧室场景',
    tags: ['ambient', '深夜', 'emo'],
    description: '凌晨三点，只有手机屏幕的微光陪伴着失眠的你。',
    color: 'night',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2021/11/25/audio_904e27f6e3.mp3',
    duration: '4:05',
    isDemo: true
  },
  {
    id: 'demo-4',
    title: '黑墙爵影',
    author: 'LDK',
    album: '民乐+Jazz 合辑',
    category: '风格',
    subCategory: '民乐/戏曲+Jazz',
    tags: ['京剧', '爵士', '融合'],
    description: '京剧唱腔遇上爵士和声，红墙之下，古今交织。',
    color: 'cosmic',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3',
    duration: '3:45',
    isDemo: true
  },
  {
    id: 'demo-5',
    title: '沙漠商队',
    author: 'LDK',
    album: '地理配乐',
    category: '场景',
    subCategory: '沙漠场景',
    tags: ['中东', '世界音乐', '沙漠'],
    description: '骆驼铃声在沙丘间回荡，远方绿洲若隐若现。',
    color: 'sunset',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/10/18/audio_31c2159d4a.mp3',
    duration: '2:58',
    isDemo: true
  },
  {
    id: 'demo-6',
    title: '热血战斗 BGM',
    author: 'LDK',
    album: '情绪分类',
    category: '情绪',
    subCategory: '热血场景',
    tags: ['摇滚', '战斗', '燃'],
    description: '心跳加速，肾上腺素飙升，这场战斗只能赢不能输！',
    color: 'fire',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/03/10/audio_377111d657.mp3',
    duration: '2:20',
    isDemo: true
  },
  {
    id: 'demo-7',
    title: '热带雨林探险',
    author: 'LDK',
    album: '自然地理',
    category: '场景',
    subCategory: '森林场景',
    tags: ['自然', 'ambient', '雨林'],
    description: '潮湿的空气、鸟叫虫鸣、神秘的原始森林深处...',
    color: 'forest',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/06/07/audio_a5b6f7e7c1.mp3',
    duration: '3:30',
    isDemo: true
  },
  {
    id: 'demo-8',
    title: 'Synthwave 午夜霓虹',
    author: 'LDK',
    album: '合成器浪潮',
    category: '风格',
    subCategory: 'Synthwave',
    tags: ['80s', '合成器', 'retro'],
    description: '1987 年的洛杉矶夜色，霓虹灯倒映在湿润的街道上。',
    color: 'retro',
    audioUrl: 'https://cdn.pixabay.com/download/audio/2022/08/04/audio_2dde668ca0.mp3',
    duration: '3:18',
    isDemo: true
  }
];

// 曲风分类体系
const SUBCATEGORIES = {
  '风格': ['Blues蓝调', 'Jazz爵士', 'Soul灵魂', 'Classical古典', 'Punk朋克', 'Funk放克', 'Metal金属', 'Pop流行', 'Lofi复古洛菲', 'Synthwave合成器浪潮', '前卫摇滚', '独立音乐', '民乐+Jazz'],
  '场景': ['沙漠场景', '未来场景', '牧场农场', '黑帮场景', '卧室场景', '中世纪酒馆', '下水道场景', '中式场景', '图书馆场景', '森林场景', '宇宙场景', '海洋场景', '城堡场景', '都市下水道'],
  '情绪': ['热血场景', '悬疑场景', '喜剧场景', '恋爱场景', '反转场景', '充满希望', '恐惧场景', '愤怒场景', '悲伤场景', '放松场景'],
  '地理': ['东亚音乐', '东南亚音乐', '南亚音乐', '西亚音乐', '北欧音乐', '南欧音乐', '西欧音乐', '东欧音乐', '美洲音乐', '非洲音乐', '大洋洲音乐'],
  '功能': ['一般背景', '人物对话', '开始界面', '结束界面', '失败界面', '功能菜单', '过场动画', '胜利界面', '战斗场景'],
  '季节': ['春季音乐', '夏季音乐', '秋季音乐', '冬季音乐'],
  '实验': ['实验性音乐', '民乐+戏曲+Jazz', '重型乐队', '民族说唱']
};

function loadLibrary() {
  try {
    const saved = localStorage.getItem(LS_KEY);
    const custom = saved ? JSON.parse(saved) : [];
    const hidden = new Set(readHiddenDemos());
    musicLibrary = [...DEMO_TRACKS.filter(t => !hidden.has(t.id)), ...custom];
  } catch (e) {
    musicLibrary = [...DEMO_TRACKS];
  }
  // 刷新后旧的 blob URL 已失效，清掉等播放时从 IndexedDB 还原
  musicLibrary.forEach(t => {
    if (t.audioUrl && String(t.audioUrl).startsWith('blob:')) t.audioUrl = '';
  });
}
function saveLibrary() {
  const custom = musicLibrary.filter(t => !t.isDemo).map(t => {
    const copy = Object.assign({}, t);
    // blob URL 只在本次会话有效，音频本体存在 IndexedDB 里
    if (copy.hasAudio) delete copy.audioUrl;
    return copy;
  });
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(custom));
  } catch (e) {
    console.warn('保存曲目失败（localStorage 空间可能不足）', e);
  }
}

// 自定义音频用 IndexedDB 存 Blob（localStorage 放不下大文件）
const AUDIO_DB = 'ldk_audio_v1';
const AUDIO_STORE = 'files';
// 版本号 2：老库里若缺少 files 表，升级时补建，避免上传时报 NotFoundError
const AUDIO_DB_VERSION = 2;

function openAudioDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('no indexedDB')); return; }
    const req = indexedDB.open(AUDIO_DB, AUDIO_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveAudioBlob(id, blob) {
  const db = await openAudioDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function loadAudioBlob(id) {
  const db = await openAudioDB();
  const blob = await new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readonly');
    const req = tx.objectStore(AUDIO_STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return blob;
}

async function deleteAudioBlob(id) {
  const db = await openAudioDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

// 写入前先看浏览器给本站的配额，避免大文件写到一半才失败
const AUDIO_FREE_MARGIN = 8 * 1024 * 1024;
async function checkAudioStorage(file) {
  try {
    if (!navigator.storage || !navigator.storage.estimate) return { ok: true };
    const est = await navigator.storage.estimate();
    const quota = Number(est.quota) || 0;
    const usage = Number(est.usage) || 0;
    if (quota > 0 && file.size > quota - usage - AUDIO_FREE_MARGIN) {
      return { ok: false, reason: '本地存储空间不足，需要约 ' + Math.ceil(file.size / 1048576) + ' MB' };
    }
  } catch (e) {}
  return { ok: true };
}

// 用 <audio> 实际解码一次元数据，确认浏览器能播放这个文件
function probeAudioFile(file) {
  return new Promise(resolve => {
    const a = document.createElement('audio');
    const url = URL.createObjectURL(file);
    let done = false;
    const finish = ok => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    a.preload = 'metadata';
    a.onloadedmetadata = () => finish(true);
    a.onerror = () => finish(false);
    a.src = url;
    setTimeout(() => finish(false), 8000);
  });
}

// 取可播放地址：站内音频直接用，工坊上传的从 IndexedDB 还原
async function ensureAudioUrl(track) {
  if (!track) return '';
  if (track.audioUrl && !track.audioUrl.startsWith('blob:')) return track.audioUrl;
  if (track.audioUrl && track.audioUrl.startsWith('blob:')) return track.audioUrl;
  if (!track.hasAudio) return '';
  try {
    const blob = await loadAudioBlob(track.id);
    if (blob) track.audioUrl = URL.createObjectURL(blob);
  } catch (e) {
    console.warn('读取音频失败', e);
  }
  return track.audioUrl || '';
}

// ===== 磁带盒音频桥：Godot 读不了 IndexedDB，由 JS 把音频换成当前会话可用的 blob URL =====
const tapeAudioUrls = new Map();

async function ensureTrackAudioUrl(track) {
  if (!track || !track.hasAudio) return '';
  const url = await ensureAudioUrl(track);
  if (url && url.startsWith('blob:')) tapeAudioUrls.set(track.id, url);
  return url;
}

let tapeAudioHydrating = null;
// 刷新后旧的 blob: URL 会失效：从 IndexedDB 重新生成 blob URL，写回 ldk_tape_box_v1 并通知 Godot 重读
function hydrateTapeBoxAudio() {
  if (tapeAudioHydrating) return tapeAudioHydrating;
  tapeAudioHydrating = (async () => {
    for (const t of musicLibrary) {
      if (t && !t.isDemo && t.hasAudio) await ensureTrackAudioUrl(t);
    }
    const box = readTapeBox();
    let changed = false;
    for (const item of box) {
      if (!item || !item.id) continue;
      const isCustom = String(item.id).startsWith('custom-');
      const staleBlob = String(item.audio || '').startsWith('blob:');
      if (!item.hasAudio && !staleBlob && !isCustom) continue;
      let url = tapeAudioUrls.get(item.id) || '';
      if (!url) {
        const track = musicLibrary.find(t => t.id === item.id);
        url = track ? await ensureTrackAudioUrl(track) : '';
        if (!url) {
          try {
            const blob = await loadAudioBlob(item.id);
            if (blob) {
              url = URL.createObjectURL(blob);
              tapeAudioUrls.set(item.id, url);
            }
          } catch (e) {}
        }
      }
      if (url) {
        if (item.audio !== url) { item.audio = url; changed = true; }
        if (!item.hasAudio) { item.hasAudio = true; changed = true; }
      } else if (staleBlob) {
        // 音频确实已经不在了（例如修复前上传）：清掉死链接，避免 Godot 一直报“音频失败”
        item.audio = '';
        changed = true;
      }
    }
    if (changed) writeTapeBox(box);
  })().catch(e => console.warn('磁带盒音频恢复失败', e))
    .finally(() => { tapeAudioHydrating = null; });
  return tapeAudioHydrating;
}

// ===== 音频诊断：把真实链路的证据显示在页面上，便于用户直接复制反馈 =====
const audioDiagLines = [];
function pushAudioDiag(line) {
  const panel = document.getElementById('audioDiag');
  const pre = document.getElementById('audioDiagText');
  if (!panel || !pre) return;
  const stamp = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  audioDiagLines.push('[' + stamp + '] ' + line);
  while (audioDiagLines.length > 40) audioDiagLines.shift();
  pre.textContent = audioDiagLines.join('\n');
  panel.hidden = false;
}

// Godot 侧失败时把状态/错误回传给网页
window.__ldkGodotAudioReport = function (payload) {
  try {
    const d = typeof payload === 'string' ? JSON.parse(payload) : payload;
    pushAudioDiag('[Godot] 状态=' + (d.status || '?') + ' · 错误=' + (d.error || '?') + ' · 地址=' + String(d.url || '').slice(0, 120));
  } catch (e) {
    pushAudioDiag('[Godot] 报告解析失败: ' + e.message);
  }
};

// 音频宿主：WebAudio 主路径，<audio> 兜底。
// 依据：真实用户机器上出现过 fetch 200、元素读到元数据（readyState=1、networkState=2、无 error）
// 却永不推进播放时钟的情况——卡的是媒体元素的流式管道，不是文件本身（同页 fetch/解码都正常）。
// 所以主路径改成 fetch → decodeAudioData → AudioBufferSourceNode，完全不经过元素管道；
// 只有 WebAudio 不可用（无 AudioContext / 上下文挂起 / 解码失败）时才回退到 <audio>。
const HOST_VOL = 0.55;
const WEBA_MAX_BYTES = 16 * 1024 * 1024;   // 源文件上限，再大解码后的 PCM 占用过高
const WEBA_MAX_SEC = 1200;                 // 解码后时长上限（20 分钟）

const hostTapeAudio = new Audio();
hostTapeAudio.preload = 'auto';
hostTapeAudio.volume = HOST_VOL;
window.__ldkHostTapeAudio = hostTapeAudio;

// 播放序号 + 意图：所有异步回调先对号，上一盘/上一步的残留事件不许打断当前这盘
let hostTapeSeq = 0;
let hostTapeIntent = 'idle';   // idle | play | pause | stop
let hostTapeMode = '';         // weba | element：实际走的播放路径
const HOST_SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';

// ---- WebAudio 宿主状态 ----
const weba = {
  ctx: null, gain: null, src: null,
  buffer: null, url: '', duration: 0,
  offset: 0, startedAt: 0, playing: false
};

function webaCtx() {
  if (weba.ctx) return weba.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    const ctx = new AC();
    const gain = ctx.createGain();
    gain.gain.value = HOST_VOL;
    gain.connect(ctx.destination);
    weba.ctx = ctx;
    weba.gain = gain;
  } catch (e) {
    weba.ctx = null;
  }
  return weba.ctx;
}

// 上下文被自动播放策略挂起时，等一小会儿看能否恢复（手势内调用通常立刻恢复）
async function webaWake(ms) {
  const ctx = weba.ctx;
  if (!ctx) return false;
  if (ctx.state === 'running') return true;
  try { ctx.resume(); } catch (e) {}
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (ctx.state === 'running') return true;
    await new Promise(r => setTimeout(r, 60));
  }
  return ctx.state === 'running';
}

function webaPos() {
  if (!weba.playing || !weba.ctx) return weba.offset;
  const p = weba.offset + Math.max(0, weba.ctx.currentTime - weba.startedAt);
  return weba.duration ? Math.min(p, weba.duration) : p;
}

function webaKillSrc() {
  const s = weba.src;
  weba.src = null;
  if (!s) return;
  try { s.onended = null; } catch (e) {}
  try { s.stop(0); } catch (e) {}
  try { s.disconnect(); } catch (e) {}
}

function webaStart(pos) {
  const ctx = weba.ctx;
  if (!ctx || !weba.buffer) return false;
  webaKillSrc();
  const s = ctx.createBufferSource();
  s.buffer = weba.buffer;
  s.connect(weba.gain);
  const at = Math.max(0, Math.min(pos, Math.max(0, weba.duration - 0.02)));
  try { s.start(0, at); } catch (e) { return false; }
  weba.src = s;
  weba.offset = at;
  weba.startedAt = ctx.currentTime;
  weba.playing = true;
  s.onended = function () {
    if (weba.src !== s) return;   // 主动停止/换位
    weba.playing = false;
    weba.offset = weba.duration;
    weba.src = null;
    pushAudioDiag('[WebAudio] 播放结束');
  };
  return true;
}

function webaPauseNow() {
  if (!weba.playing) return;
  weba.offset = webaPos();
  webaKillSrc();
  weba.playing = false;
}

// 解码字节并起播；失败时把原因交给 <audio> 兜底
async function webaPlayBytes(bytes, url) {
  const ctx = webaCtx();
  if (!ctx) return { ok: false, why: 'NO_CTX' };
  if (!(await webaWake(1500))) return { ok: false, why: 'CTX_' + ctx.state };
  if (bytes.byteLength > WEBA_MAX_BYTES) return { ok: false, why: 'TOO_LARGE' };
  if (weba.buffer && weba.url === url) {
    // 同一地址（暂停后再装带）复用已解码的 buffer
    weba.duration = weba.buffer.duration;
  } else {
    pushAudioDiag('[WebAudio] 解码中 · ' + bytes.byteLength + 'B');
    const t0 = performance.now();
    let decoded = null;
    try {
      decoded = await ctx.decodeAudioData(bytes);
    } catch (e) {
      return { ok: false, why: 'DECODE_' + ((e && e.name) || 'ERR') };
    }
    const ms = Math.round(performance.now() - t0);
    if (!decoded || !decoded.duration) return { ok: false, why: 'DECODE_EMPTY' };
    if (decoded.duration > WEBA_MAX_SEC) {
      weba.buffer = null;
      weba.url = '';
      return { ok: false, why: 'TOO_LONG' };
    }
    weba.buffer = decoded;
    weba.url = url;
    weba.duration = decoded.duration;
    pushAudioDiag('[WebAudio] 解码完成 ' + ms + 'ms · ' + decoded.duration.toFixed(1) + 's · ' + decoded.numberOfChannels + 'ch @' + decoded.sampleRate + 'Hz');
  }
  if (!webaStart(0)) return { ok: false, why: 'START' };
  // 起播后确认时钟真的在走：element 那种“元数据就绪但时钟不动”的病，AudioContext 也可能有变种
  await new Promise(r => setTimeout(r, 250));
  if (weba.ctx.currentTime - weba.startedAt <= 0.05) {
    webaPauseNow();
    return { ok: false, why: 'CLOCK_STUCK' };
  }
  return { ok: true };
}

// 首次用户手势时用极短静音解锁父页面媒体播放，避免真实浏览器把 play() 判为自动播放。
// 关键：必须用独立的临时元素。以前在 hostTapeAudio 上换 src、解锁后再 removeAttribute，
// 会中断 hostTapeAudio 上正在加载/播放的音频（play() 报 AbortError，元素丢掉来源后报 MEDIA_4），
// 而这两步什么时候执行取决于静音 WAV 的 play() 何时 resolve，慢设备上可能晚到几秒，
// 正好砸在新磁带的播放上。
let hostAudioUnlocked = false;
window.__ldkUnlockAudio = function () {
  // WebAudio 也要在同一次手势里唤醒，否则 AudioContext 会一直 suspended
  try {
    const ctx = webaCtx();
    if (ctx && ctx.state !== 'running') ctx.resume();
  } catch (e) {}
  if (hostAudioUnlocked) return;
  hostAudioUnlocked = true;
  try {
    const u = new Audio();
    u.muted = true;
    u.preload = 'auto';
    u.src = HOST_SILENT_WAV;
    const p = u.play();
    const done = () => { try { u.pause(); u.removeAttribute('src'); } catch (e) {} };
    if (p && p.then) p.then(done, done); else setTimeout(done, 800);
  } catch (e) {}
};
document.addEventListener('pointerdown', function () { window.__ldkUnlockAudio(); }, true);

async function resolveTapeAudio(id) {
  const isCustom = String(id || '').startsWith('custom-');
  let blob = null;
  if (isCustom) { try { blob = await loadAudioBlob(id); } catch (e) {} }
  let url = tapeAudioUrls.get(id) || '';
  if (!url && blob) {
    url = URL.createObjectURL(blob);
    tapeAudioUrls.set(id, url);
  }
  return { url, blob, isCustom };
}

// 参数：id、Godot 写入盒子时的地址、Godot 的 ok/err 回调
window.__ldkHostTapePlay = function (id, boxUrl, okCb, errCb) {
  const seq = ++hostTapeSeq;
  hostTapeIntent = 'play';
  const ok = typeof okCb === 'function' ? okCb : function () {};
  const fail = typeof errCb === 'function' ? errCb : function () {};
  const alive = () => seq === hostTapeSeq && hostTapeIntent === 'play';
  let reported = false;
  const failWith = tag => {
    // 上一次播放/暂停/停止留下的迟到回调：只记诊断，不打断当前状态
    if (!alive()) { pushAudioDiag('[已忽略] 过期回调 ' + tag); return; }
    if (reported) return;   // 同一次播放只报一次（onerror 与 play 拒绝可能先后到达）
    reported = true;
    pushAudioDiag('[播放失败] ' + tag + ' · 地址=' + String(boxUrl || '').slice(0, 120));
    fail((boxUrl || '') + ' | ' + tag);
  };
  (async () => {
    const r = await resolveTapeAudio(id);
    if (!alive()) return;
    const use = r.url || boxUrl || '';
    const track = musicLibrary.find(t => t.id === id);
    pushAudioDiag('[磁带] ' + (track ? track.title : id) + ' · IDB=' + (r.isCustom ? (r.blob ? r.blob.size + 'B' : '无') : '内置/外链') + ' · 盒内地址=' + String(boxUrl || '空').slice(0, 100));
    if (!use) { failWith('NO_SRC 无音频地址'); return; }
    let bytes = null;
    try {
      const resp = await fetch(use, { cache: 'no-store' });
      if (!alive()) return;
      if (!resp.ok) {
        pushAudioDiag('[自检] fetch HTTP ' + resp.status);
        failWith('FETCH_' + resp.status + ' 地址失效');
        return;
      }
      bytes = await resp.arrayBuffer();
      if (!alive()) return;
      pushAudioDiag('[自检] fetch 200 · ' + (resp.headers.get('content-type') || '未知类型') + ' · ' + bytes.byteLength + 'B · 实际地址=' + String(use).slice(0, 100));
    } catch (e) {
      pushAudioDiag('[自检] fetch 失败 ' + e.name);
      failWith('FETCH_FAIL 地址失效');
      return;
    }
    if (!alive()) return;
    // 主路径：WebAudio（fetch 到字节 → 解码 → AudioBufferSourceNode），绕开媒体元素的流式管道
    let wa = { ok: false, why: 'NO_BYTES' };
    if (bytes) {
      try {
        wa = await webaPlayBytes(bytes, use);
      } catch (e) {
        wa = { ok: false, why: 'WEBA_' + ((e && e.name) || 'ERR') };
      }
    }
    if (!alive()) {
      if (wa.ok) webaPauseNow();   // 解码期间用户已经暂停/停止
      return;
    }
    if (wa.ok) {
      hostTapeMode = 'weba';
      try { hostTapeAudio.pause(); } catch (e) {}   // 上一盘可能还挂在元素上
      pushAudioDiag('[路径] WebAudio · 已起播 · ' + String(use).slice(0, 100));
      ok(boxUrl || use);
      return;
    }
    pushAudioDiag('[路径] WebAudio 不可用（' + wa.why + '）→ 回退 <audio>');
    hostTapeMode = 'element';
    weba.offset = 0;      // 上一盘可能是 WebAudio 在响，先掐掉
    webaKillSrc();
    weba.playing = false;
    const a = hostTapeAudio;
    // 换源前先清掉旧来源再 load()，让上一次的 play()/load 明确结束；
    // 否则新旧两次加载会在同一个元素上打架（AbortError / MEDIA_4）。
    try { a.pause(); } catch (e) {}
    try { a.removeAttribute('src'); a.load(); } catch (e) {}
    a.muted = false;
    a.onerror = function () {
      const code = a.error ? a.error.code : 0;
      if (!alive() || a.currentSrc !== use) return;
      if (code === 1) return;   // MEDIA_ERR_ABORTED：我们主动中止的，不算失败
      // fetch 已经确认这个地址拿得到数据，媒体元素仍报“源不支持”时按解码/格式处理
      if (code === 3 || code === 4) { failWith('MEDIA_3 解码失败'); return; }
      if (code === 2) { failWith('MEDIA_2 读取中断'); return; }
      failWith('MEDIA_' + code + ' 读取失败');
    };
    a.src = use;
    try { a.currentTime = 0; } catch (e) {}
    let okSent = false;
    const okOnce = () => {
      if (okSent || !alive() || a.currentSrc !== use) return;
      okSent = true;
      pushAudioDiag('[路径] <audio> · 已起播 · readyState=' + a.readyState);
      ok(boxUrl || use);
    };
    const tryPlay = attempt => {
      a.play().then(okOnce).catch(function (e) {
        const nm = (e && e.name) || 'PLAY';
        if (nm === 'AbortError') {
          // AbortError 只代表这次 play() 被 pause/换源/新加载打断，不是解码失败
          if (!alive()) return;
          if (attempt < 1) {
            pushAudioDiag('[重试] play 被中断，重试一次');
            setTimeout(function () { if (alive()) tryPlay(attempt + 1); }, 80);
            return;
          }
          failWith('INTERRUPTED 播放被中断');
          return;
        }
        if (nm === 'NotAllowedError') { failWith('NotAllowedError 播放被拦截'); return; }
        failWith(nm);
      });
    };
    tryPlay(0);
    // 看门狗：真实浏览器里媒体管道偶尔会“play() 一直挂起、没有声音也永远不开始”
    // （页面被切到后台/音频设备被占用时最典型）。9 秒后才 abort 却没装看门狗，
    // 就只能在用户侧表现为「点了没反应」。这里 6s 没走起来就带诊断重载一次，12s 仍未开始就明确报错。
    const watchdog = round => {
      setTimeout(function () {
        if (!alive()) return;
        if (a.currentTime > 0.05 || a.readyState >= 2) return;
        pushAudioDiag('[诊断] ' + (round === 1 ? 6 : 12) + 's 未开始播放 · readyState=' + a.readyState + ' · networkState=' + a.networkState + ' · 错误=' + (a.error ? a.error.code : '无') + ' · 可见性=' + document.visibilityState);
        if (round === 1) {
          try { a.load(); } catch (e) {}
          a.play().then(okOnce).catch(function () {});
          watchdog(2);
        } else {
          failWith('STALLED 播放未开始');
        }
      }, 6000);
    };
    watchdog(1);
  })().catch(e => failWith('HOST_' + ((e && e.name) || 'ERR')));
};
window.__ldkHostTapePause = function () {
  hostTapeIntent = 'pause';
  if (hostTapeMode === 'weba') { webaPauseNow(); return; }
  try { hostTapeAudio.pause(); } catch (e) {}
};
window.__ldkHostTapeResume = function () {
  if (hostTapeMode === 'weba') {
    if (!weba.buffer) return;
    hostTapeIntent = 'play';
    if (weba.playing) return;
    if (weba.duration && weba.offset >= weba.duration - 0.02) weba.offset = 0;  // 播完后再按播放 = 从头
    const ctx = weba.ctx;
    if (ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
    if (!webaStart(weba.offset)) pushAudioDiag('[WebAudio] 继续播放失败');
    return;
  }
  const a = hostTapeAudio;
  // 没有来源时 play() 会以 NotSupportedError 结束并在元素上留下 MEDIA_4（源不可用），直接忽略
  if (!a.src || a.ended) return;
  hostTapeIntent = 'play';
  if (a.paused) a.play().catch(function () {});
};
window.__ldkHostTapeStop = function () {
  hostTapeIntent = 'stop';
  if (hostTapeMode === 'weba') {
    weba.offset = 0;
    webaKillSrc();
    weba.playing = false;
    return;
  }
  try { hostTapeAudio.pause(); hostTapeAudio.currentTime = 0; } catch (e) {}
};
window.__ldkHostTapeSeek = function (d) {
  if (hostTapeMode === 'weba') {
    if (!weba.buffer) return 'noseek';
    const pos = Math.max(0, Math.min(weba.duration, webaPos() + d));
    weba.offset = pos;
    if (weba.playing) { if (!webaStart(pos)) return 'err'; }
    else webaKillSrc();
    return 'ok';
  }
  try {
    const a = hostTapeAudio;
    const canSeek = a.seekable && a.seekable.length > 0 && a.seekable.end(0) > 0.5;
    if (!canSeek) return 'noseek';
    const dur = isFinite(a.duration) ? a.duration : a.currentTime + d;
    a.currentTime = Math.max(0, Math.min(dur, a.currentTime + d));
    return 'ok';
  } catch (e) { return 'err'; }
};
window.__ldkHostTapeFF = function () {
  if (hostTapeMode === 'weba') {
    // WebAudio 直接跳 10s 更可控（Godot 的快进优先走 __ldkHostTapeSeek(+10)，这里是兜底）
    if (!weba.buffer) return;
    const pos = Math.min(weba.duration, webaPos() + 10);
    if (weba.playing) webaStart(pos); else weba.offset = pos;
    return;
  }
  try {
    const a = hostTapeAudio;
    a.playbackRate = 4;
    if (a.src && a.paused) a.play().catch(function () {});
    clearTimeout(window.__ldkHostFFT);
    window.__ldkHostFFT = setTimeout(function () {
      try { hostTapeAudio.playbackRate = 1; } catch (e) {}
    }, 1500);
  } catch (e) {}
};
// 供真实浏览器验证与诊断复制的事件快照
window.__ldkHostTapeState = function () {
  return {
    mode: hostTapeMode,
    ctx: weba.ctx ? weba.ctx.state : '',
    webaPlaying: weba.playing,
    webaPos: +webaPos().toFixed(2),
    webaDur: +(weba.duration || 0).toFixed(2),
    elTime: +hostTapeAudio.currentTime.toFixed(2),
    elReady: hostTapeAudio.readyState,
    elPaused: hostTapeAudio.paused
  };
};

document.addEventListener('DOMContentLoaded', function () {
  const copy = document.getElementById('audioDiagCopy');
  if (copy) copy.addEventListener('click', function () {
    const txt = (document.getElementById('audioDiagText') || {}).textContent || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        copy.textContent = '已复制';
        setTimeout(function () { copy.textContent = '复制'; }, 1200);
      }).catch(function () {});
    }
  });
  const close = document.getElementById('audioDiagClose');
  if (close) close.addEventListener('click', function () {
    const panel = document.getElementById('audioDiag');
    if (panel) panel.hidden = true;
    audioDiagLines.length = 0;
  });
});

// 轻提示
function toast(msg) {
  let el = document.getElementById('ldkToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ldkToast';
    el.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9500;'
      + 'padding:10px 18px;background:#121316;color:#f2d9a2;border:2px solid #0b0c0e;border-radius:6px;'
      + 'font-family:"Noto Sans SC",sans-serif;font-size:13px;font-weight:700;letter-spacing:1px;'
      + 'box-shadow:0 4px 0 rgba(0,0,0,.6);opacity:0;transition:opacity .2s,transform .2s;pointer-events:none;';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  el.style.transform = 'translate(-50%,-6px)';
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translate(-50%,0)';
  }, 2200);
}

// ===== 全站机械音效（Web Audio 合成；首次手势解锁音频上下文） =====
const LDK_SFX = (() => {
  let ctx = null;
  let unlocked = false;

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (err) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // 浏览器自动播放策略：首次点击/触摸/按键时点亮音频，之后所有音效立即可用
  function unlock() {
    const c = ac();
    if (!c || unlocked) return;
    unlocked = true;
    try {
      const b = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource();
      s.buffer = b;
      s.connect(c.destination);
      s.start(0);
    } catch (err) {}
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => {
    window.addEventListener(ev, unlock, { passive: true });
  });

  function muted() {
    return localStorage.getItem('ldk_sfx_muted') === '1';
  }

  function tone(freq, dur, type, vol, delay) {
    if (muted()) return;
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq, delay) {
    if (muted()) return;
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 900;
    filter.Q.value = 1.2;
    const g = c.createGain();
    g.gain.value = vol || 0.08;
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock,
    click() { tone(1600, 0.025, 'square', 0.035); noise(0.02, 0.03, 1400); },
    pick() { tone(1180, 0.03, 'square', 0.028); noise(0.035, 0.045, 1000); },
    drop() {
      noise(0.045, 0.075, 900);
      tone(150, 0.1, 'sine', 0.08, 0.03);
      tone(980, 0.035, 'square', 0.03, 0.13);
    },
    remove() { noise(0.05, 0.075, 700); tone(110, 0.11, 'sine', 0.07, 0.02); },
    reject() { tone(140, 0.08, 'square', 0.05); tone(98, 0.12, 'square', 0.045, 0.07); }
  };
})();

// 颜色主题
const COLORS = {
  cosmic: 'linear-gradient(135deg, #667eea, #764ba2)',
  sunset: 'linear-gradient(135deg, #f093fb, #f5576c)',
  ocean: 'linear-gradient(135deg, #4facfe, #00f2fe)',
  forest: 'linear-gradient(135deg, #43e97b, #38f9d7)',
  fire: 'linear-gradient(135deg, #fa709a, #fee140)',
  night: 'linear-gradient(135deg, #0c3483, #a2b6df)',
  retro: 'linear-gradient(135deg, #ff9a9e, #fad0c4)',
  aurora: 'linear-gradient(135deg, #a18cd1, #fbc2eb)'
};


// 磁带货架外观（沿用磁带工坊的外壳 / 标签纸 / 色条配色）
const TAPE_SKINS = [
  { shell: '#e13a9c', label: '#f6eaf2', band: '#241a22', ink: '#2b0f20', reel: '#efe5cf' },
  { shell: '#d9d3bb', label: '#f5f0e3', band: '#e8832d', ink: '#2b2418', reel: '#efe6d2' },
  { shell: '#d63b2b', label: '#f7f1e2', band: '#17110f', ink: '#1d1210', reel: '#f0e6d2' },
  { shell: '#8c3fc6', label: '#f0c63c', band: '#f0c63c', ink: '#241033', reel: '#f5efe2' },
  { shell: '#3f8f43', label: '#efe9d8', band: '#efe9d8', ink: '#1d2a1a', reel: '#e7e0cd' },
  { shell: '#2f56c8', label: '#f0c63c', band: '#f0c63c', ink: '#101a3c', reel: '#f5d24a' },
  { shell: '#3c3c40', label: '#e9e5da', band: '#232327', ink: '#121214', reel: '#d8d3c6' },
  { shell: '#e2575a', label: '#f7f4ec', band: '#f7f4ec', ink: '#3a1416', reel: '#f7f4ec' },
  { shell: '#e79a2e', label: '#f3ecd9', band: '#d9532b', ink: '#2e1c0a', reel: '#f3ecd9' },
  { shell: '#ccd1d3', label: '#f4f4f2', band: '#b6bdc0', ink: '#2f3438', reel: '#eceae4' },
  { shell: '#1f9c8f', label: '#f0c63c', band: '#efc63a', ink: '#0d2a26', reel: '#f0c63c' }
];


// ===== 3. 状态 & 渲染 =====
let state = {
  activeCat: '全部',
  activeSub: null,
  search: '',
  currentTracks: [],
  playingIndex: -1
};

function getCatIcon(cat) {
  const map = { '全部': '🌟', '风格': '🎸', '场景': '🎬', '情绪': '💫', '地理': '🌍', '功能': '🎮', '季节': '🌸', '实验': '🧪' };
  return map[cat] || '🎵';
}

function filterTracks() {
  let tracks = [...musicLibrary];
  // 已放进磁带盒的磁带从货架上移走（搬移语义：货架 + 盒子不重复计数）
  const boxIds = new Set(readTapeBox().map(t => t && t.id).filter(Boolean));
  if (boxIds.size) tracks = tracks.filter(t => !boxIds.has(t.id));
  if (state.activeCat !== '全部') {
    tracks = tracks.filter(t => t.category === state.activeCat);
  }
  if (state.activeSub) {
    tracks = tracks.filter(t =>
      (t.subCategory || '').includes(state.activeSub) ||
      (t.tags || []).some(tag => tag.includes(state.activeSub))
    );
  }
  if (state.search) {
    const q = state.search.toLowerCase();
    tracks = tracks.filter(t =>
      t.title.toLowerCase().includes(q) ||
      (t.author || '').toLowerCase().includes(q) ||
      (t.tags || []).some(tag => tag.toLowerCase().includes(q)) ||
      (t.album || '').toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q)
    );
  }
  return tracks;
}

// 编曲库分类顺序（抽屉排列顺序）
const SHELF_CATS = ['风格', '场景', '情绪', '地理', '功能', '季节', '实验'];
// 记住哪些抽屉是展开的；搜索时强制全开
const openDrawers = new Set(SHELF_CATS);

function shelfTapeHTML(t, i) {
  const skin = t.skin || TAPE_SKINS[i % TAPE_SKINS.length];
  const isPlaying = state.playingIndex >= 0 &&
    state.currentTracks[state.playingIndex] &&
    state.currentTracks[state.playingIndex].id === t.id;
  const labelStyle = t.doodle
    ? ` style="background-image:url(${t.doodle});background-size:100% 100%;background-repeat:no-repeat"`
    : '';
  const meta = t.duration || t.length || '';
  return `
    <div class="shelf-cell">
      <div class="shelf-tape ${isPlaying ? 'playing' : ''}" data-idx="${i}"
           data-track-id="${escapeHTML(t.id || '')}" draggable="true"
           style="--shell:${skin.shell};--label:${skin.label};--band:${skin.band};--ink:${skin.ink};--reel:${skin.reel}">
        <span class="st-screw tl"></span><span class="st-screw tr"></span>
        <span class="st-screw bl"></span><span class="st-screw br"></span>
        <div class="st-label"${labelStyle}>
          <div class="st-title">${escapeHTML(t.title)}</div>
          <div class="st-meta">${escapeHTML(t.author || '佚名')}${meta ? ' · ' + escapeHTML(meta) : ''}</div>
        </div>
        <div class="st-window">
          <span class="st-reel"></span>
          <span class="st-reel"></span>
        </div>
        <div class="st-band"></div>
        <button class="st-del" type="button" draggable="false" title="删除这盘磁带" aria-label="删除磁带">×</button>
      </div>
    </div>
  `;
}

// 磁带盒里的一个格子（数据来自 localStorage；colors 已由 addToTapeBox 写入）
function boxSlotHTML(t) {
  const c = t.colors || {};
  return `
    <div class="tbp-slot filled" draggable="true" data-box-id="${escapeHTML(t.id || '')}"
         title="${escapeHTML(t.title || '')} · 拖到货架区域可移除"
         style="--shell:${c.shell || '#3c3c40'};--label:${c.label || '#e9e5da'};--band:${c.band || '#232327'};--ink:${c.ink || '#121214'};--reel:${c.reel || '#e9e5da'}">
      <div class="tbp-label"><span class="tbp-name">${escapeHTML(t.title || 'UNTITLED')}</span></div>
      <div class="tbp-window"><i></i><i></i></div>
      <div class="tbp-band"></div>
    </div>
  `;
}

// 常驻磁带盒：12 格，满了以后拖入会被挡住并提示
function renderTapeBoxPanel() {
  const panel = document.getElementById('tapeBoxPanel');
  const slots = document.getElementById('tapeBoxSlots');
  const countEl = document.getElementById('tapeBoxCount');
  if (!panel || !slots) return;
  const box = readTapeBox();
  const full = box.length >= TAPE_BOX_MAX;
  panel.classList.toggle('full', full);
  if (countEl) countEl.textContent = box.length + ' / ' + TAPE_BOX_MAX + (full ? ' · 已满' : '');
  slots.innerHTML = box.map(boxSlotHTML).join('') +
    Array.from({ length: TAPE_BOX_MAX - box.length }, (_, i) =>
      `<div class="tbp-slot empty"><span>${String(box.length + i + 1).padStart(2, '0')}</span></div>`).join('');

  slots.querySelectorAll('.tbp-slot.filled').forEach(el => {
    el.addEventListener('dragstart', e => {
      LDK_SFX.pick();
      try {
        e.dataTransfer.setData('text/plain', 'box:' + el.dataset.boxId);
        e.dataTransfer.effectAllowed = 'move';
      } catch (err) {}
      el.classList.add('dragging');
      document.body.classList.add('box-drag-out');
    });
    el.addEventListener('dragend', () => {
      el.classList.remove('dragging');
      document.body.classList.remove('box-drag-out');
    });
    el.addEventListener('click', () => {
      LDK_SFX.click();
      const track = musicLibrary.find(t => t.id === el.dataset.boxId);
      if (track) openDetail(track);
      else toast('这盘磁带已不在编曲库里');
    });
  });
  syncBoxPrompt();
}

// ===== 货架选中态：点中磁带后高亮磁带盒，提示下一步拖进去 =====
let selectedShelfId = null;

function selectShelfTape(id) {
  selectedShelfId = id || null;
  syncShelfSelection();
}

function syncShelfSelection() {
  const shelf = document.getElementById('shelf');
  if (shelf) {
    shelf.querySelectorAll('.shelf-tape').forEach(el => {
      el.classList.toggle('selected', !!selectedShelfId && el.dataset.trackId === selectedShelfId);
    });
  }
  syncBoxPrompt();
}

function syncBoxPrompt() {
  const panel = document.getElementById('tapeBoxPanel');
  const hint = document.getElementById('tapeBoxHint');
  if (!panel) return;
  const full = readTapeBox().length >= TAPE_BOX_MAX;
  panel.classList.toggle('await-drop', !!selectedShelfId);
  if (hint) {
    if (selectedShelfId) {
      hint.textContent = full ? '磁带盒已满，先拖出磁带腾位置' : '把选中的磁带拖进磁带盒 · Esc 取消';
    } else {
      hint.textContent = full ? '磁带盒已满，拖出磁带可腾出位置' : '拖磁带进来加入 · 拖出去移除';
    }
  }
}

function clearShelfSelection() {
  if (!selectedShelfId) return;
  selectedShelfId = null;
  syncShelfSelection();
}

// 常驻磁带盒的拖入 / 拖出（只绑定一次）
function initTapeBoxPanel() {
  const panel = document.getElementById('tapeBoxPanel');
  const view = document.getElementById('libraryView');
  if (!panel || !view) return;

  panel.addEventListener('dragover', e => {
    if (!e.dataTransfer.types.includes('text/plain')) return;
    e.preventDefault();
    const full = readTapeBox().length >= TAPE_BOX_MAX;
    panel.classList.toggle('reject', full);
    panel.classList.toggle('drop-hi', !full);
    try { e.dataTransfer.dropEffect = full ? 'none' : 'move'; } catch (err) {}
  });
  panel.addEventListener('dragleave', e => {
    if (!panel.contains(e.relatedTarget)) panel.classList.remove('drop-hi', 'reject');
  });
  panel.addEventListener('drop', e => {
    e.preventDefault();
    e.stopPropagation();
    panel.classList.remove('drop-hi', 'reject');
    const data = e.dataTransfer.getData('text/plain') || '';
    if (data.startsWith('box:')) return;
    const id = data.startsWith('shelf:') ? data.slice(6) : data;
    const track = musicLibrary.find(t => t.id === id);
    if (!track) return;
    if (readTapeBox().length >= TAPE_BOX_MAX) {
      LDK_SFX.reject();
      toast('磁带盒已满（最多 12 盘）');
      return;
    }
    const before = readTapeBox().length;
    addToTapeBox(track, { deferSwitch: true });
    if (readTapeBox().length > before) {
      LDK_SFX.drop();
      selectedShelfId = null;
      toast('已放入磁带盒');
      render();
    } else {
      LDK_SFX.reject();
      toast('这盘已经在磁带盒里了');
    }
  });

  // 点空白处或按 Esc 取消选中，磁带盒高亮随之结束
  view.addEventListener('click', e => {
    if (!selectedShelfId) return;
    if (e.target.closest && e.target.closest('.shelf-tape, .tape-box-panel, .search-bar, .drawer-head, .modal, .modal-overlay')) return;
    clearShelfSelection();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') clearShelfSelection();
  });

  // 把盒内磁带拖到货架区域（磁带盒以外）即移除
  view.addEventListener('dragover', e => {
    if (e.target.closest && e.target.closest('.tape-box-panel')) return;
    if (e.dataTransfer.types.includes('text/plain')) e.preventDefault();
  });
  view.addEventListener('drop', e => {
    if (e.target.closest && e.target.closest('.tape-box-panel')) return;
    const data = e.dataTransfer.getData('text/plain') || '';
    if (!data.startsWith('box:')) return;
    e.preventDefault();
    const id = data.slice(4);
    const list = readTapeBox();
    const next = list.filter(t => t.id !== id);
    if (next.length !== list.length) {
      LDK_SFX.remove();
      writeTapeBox(next);
      render();
      toast('已从磁带盒移除');
    }
  });
}

// 按编曲库分类把磁带装进各自的抽屉
function shelfDrawersHTML(list) {
  const groups = new Map();
  list.forEach((t, i) => {
    const cat = (t.category && t.category !== '全部') ? t.category : '未分类';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push({ t, i });
  });

  const order = SHELF_CATS.filter(c => groups.has(c));
  groups.forEach((_, c) => { if (order.indexOf(c) < 0) order.push(c); });

  return order.map(cat => {
    const items = groups.get(cat);
    const open = !!state.search || openDrawers.has(cat);
    return `
      <section class="drawer ${open ? 'open' : ''}" data-cat="${escapeHTML(cat)}">
        <button type="button" class="drawer-head" data-cat="${escapeHTML(cat)}" aria-expanded="${open}">
          <span class="drawer-pull"></span>
          <span class="drawer-ico">${getCatIcon(cat)}</span>
          <span class="drawer-name">${escapeHTML(cat)}</span>
          <span class="drawer-line"></span>
          <span class="drawer-count">${items.length} 盘</span>
          <span class="drawer-caret">${open ? '▾' : '▸'}</span>
        </button>
        <div class="drawer-body">
          <div class="drawer-shelf">${items.map(({ t, i }) => shelfTapeHTML(t, i)).join('')}</div>
        </div>
      </section>
    `;
  }).join('');
}

function render() {
  state.currentTracks = filterTracks();

  const shelf = document.getElementById('shelf');
  if (!shelf) return;
  const empty = document.getElementById('emptyState');
  const countEl = document.getElementById('shelfCount');

  if (countEl) countEl.textContent = state.currentTracks.length + ' 盘磁带';
  renderTapeBoxPanel();

  if (state.currentTracks.length === 0) {
    shelf.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  shelf.innerHTML = shelfDrawersHTML(state.currentTracks);
  bindShelfInteractions();
}

// 货架交互：点开详情、拖拽放进磁带盒、抽屉开合
function bindShelfInteractions() {
  const shelf = document.getElementById('shelf');
  if (!shelf) return;

  shelf.querySelectorAll('.shelf-tape').forEach(el => {
    el.onclick = () => { LDK_SFX.click(); selectShelfTape(el.dataset.trackId || null); };
    el.ondblclick = () => openDetail(state.currentTracks[parseInt(el.dataset.idx, 10)]);
    // 右键：选中并弹出删除确认
    el.oncontextmenu = (e) => {
      if (!el.dataset.trackId) return;
      e.preventDefault();
      selectShelfTape(el.dataset.trackId);
      deleteTrack(el.dataset.trackId);
    };
    // 悬停出现的删除按钮（二次确认）
    const del = el.querySelector('.st-del');
    if (del) {
      del.onclick = (e) => {
        e.stopPropagation();
        deleteTrack(el.dataset.trackId || '');
      };
      del.addEventListener('dragstart', e => e.preventDefault());
    }
    el.addEventListener('dragstart', e => {
      LDK_SFX.pick();
      selectShelfTape(el.dataset.trackId || null);
      try {
        e.dataTransfer.setData('text/plain', 'shelf:' + (el.dataset.trackId || ''));
        e.dataTransfer.effectAllowed = 'move';
      } catch (err) {}
      el.classList.add('dragging');
    });
    el.addEventListener('dragend', () => el.classList.remove('dragging'));
  });
  syncShelfSelection();

  shelf.querySelectorAll('.drawer-head').forEach(head => {
    head.onclick = () => {
      LDK_SFX.click();
      const cat = head.dataset.cat;
      if (openDrawers.has(cat)) openDrawers.delete(cat); else openDrawers.add(cat);
      render();
    };
  });
}

function escapeHTML(s) {
  if (!s) return '';
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}


// ===== 4. 弹窗管理 =====
function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.onclick = () => closeModal(btn.dataset.close);
});
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.remove('active');
  });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
  }
  // 选中货架磁带后，Delete / Backspace 删除（输入框内不触发）
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedShelfId) {
    const ae = document.activeElement;
    const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable);
    if (typing || document.querySelector('.modal-overlay.active')) return;
    e.preventDefault();
    deleteTrack(selectedShelfId);
  }
});

document.getElementById('aboutBtn')?.addEventListener('click', () => openModal('aboutModal'));


// ===== 5. 搜索 =====
document.getElementById('searchInput').addEventListener('input', e => {
  state.search = e.target.value.trim();
  render();
});


// ===== 6. 分类切换（旧分类栏已移除，保留空值保护） =====
const categoryNavEl = document.getElementById('categoryNav');
if (categoryNavEl) {
  categoryNavEl.addEventListener('click', e => {
    const btn = e.target.closest('.cat-btn');
    if (!btn) return;
    state.activeCat = btn.dataset.cat;
    state.activeSub = null;
    render();
  });
}


// ===== 7. 上传功能 =====
const dropZone = document.getElementById('dropZone');
const upFileInput = document.getElementById('upFile');
let selectedFile = null;

dropZone.addEventListener('click', () => upFileInput.click());
upFileInput.addEventListener('change', e => handleFile(e.target.files[0]));
['dragenter', 'dragover'].forEach(ev => dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.add('drag'); }));
['dragleave', 'drop'].forEach(ev => dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.remove('drag'); }));
dropZone.addEventListener('drop', e => handleFile(e.dataTransfer.files[0]));

// 部分系统/浏览器对 mp3、flac 等给出的 MIME 为空或是 octet-stream，用扩展名兜底
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|oga|flac|m4a|aac|aiff?|opus|weba|webm)$/i;
// 音乐平台下载的加密格式，浏览器无法解码，提前给出明确提示
const ENCRYPTED_AUDIO_RE = /\.(ncm|mgg|mflac|qmc[0-9]?|kgm|kgma|tm[0-9]|kwm|xm)$/i;
function isEncryptedAudioFile(file) {
  return !!file && ENCRYPTED_AUDIO_RE.test(String(file.name || ''));
}
function isAudioFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  return type.startsWith('audio/') || AUDIO_EXT_RE.test(String(file.name || ''));
}
function audioRejectMessage(file) {
  if (isEncryptedAudioFile(file)) {
    return '这是音乐平台的加密格式（NCM / MGG / QMC 等），浏览器无法直接播放。\n请先转换成 MP3 / WAV / FLAC 再上传。';
  }
  return '请选择音频文件（MP3 / WAV / OGG / FLAC / M4A 等）！';
}

function handleFile(file) {
  if (!file) { alert('请选择音频文件！'); return; }
  if (!isAudioFile(file) || isEncryptedAudioFile(file)) {
    alert(audioRejectMessage(file)); return;
  }
  selectedFile = file;
  document.getElementById('filePreview').classList.add('active');
  document.getElementById('filePreview').innerHTML = `✅ 已选择：<strong>${file.name}</strong> (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
}

let selectedColor = 'aurora';
document.querySelectorAll('.color-opt').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.color-opt').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedColor = btn.dataset.color;
  };
});

document.getElementById('uploadForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!selectedFile) { alert('请选择音频文件！'); return; }

  const track = {
    id: 'custom-' + Date.now(),
    title: document.getElementById('upTitle').value.trim(),
    author: document.getElementById('upAuthor').value.trim() || '佚名',
    album: document.getElementById('upAlbum').value.trim(),
    category: document.getElementById('upCat').value,
    subCategory: document.getElementById('upSubCat').value.trim(),
    tags: document.getElementById('upTags').value.split(',').map(s => s.trim()).filter(Boolean),
    description: document.getElementById('upDesc').value.trim(),
    color: selectedColor,
    fileName: selectedFile.name,
    fileSize: selectedFile.size,
    hasAudio: false,
    isDemo: false,
    createdAt: Date.now()
  };

  // 大文件写入 IndexedDB 需要几秒，按钮上给出明确进度，避免看起来“点了没反应”
  const submitBtn = form.querySelector('.btn-submit');
  const oldLabel = submitBtn ? submitBtn.textContent : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ 正在保存 ' + (selectedFile.size / 1048576).toFixed(1) + ' MB…';
  }
  let ok = false;
  try {
    // 走统一上架逻辑：音频写入 IndexedDB，刷新后仍可播放
    ok = await window.__publishStudioTrack(track, selectedFile);
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = oldLabel; }
  }
  if (!ok) return;

  closeModal('uploadModal');

  // 重置表单
  form.reset();
  document.getElementById('filePreview').classList.remove('active');
  document.getElementById('filePreview').innerHTML = '';
  selectedFile = null;
  selectedColor = 'aurora';
  document.querySelectorAll('.color-opt').forEach(b => b.classList.toggle('active', b.dataset.color === 'aurora'));

  // 自动打开详情
  openDetail(track);
});


// ===== 8. 详情弹窗 =====
// 磁带盒数据（与 cassette/index.html 里的 Godot 磁带盒共享同一份 localStorage）
const TAPE_BOX_KEY = 'ldk_tape_box_v1';
const TAPE_BOX_MAX = 12;

function readTapeBox() {
  try {
    const list = JSON.parse(localStorage.getItem(TAPE_BOX_KEY) || '[]');
    if (!Array.isArray(list)) return [];
    // 同源音频统一存成站内路径，换端口/域名后仍能播
    list.forEach(t => {
      if (t && typeof t.audio === 'string' && t.audio.startsWith(location.origin + '/')) {
        t.audio = t.audio.slice(location.origin.length);
      }
    });
    return list;
  } catch (e) {
    return [];
  }
}

function writeTapeBox(list) {
  localStorage.setItem(TAPE_BOX_KEY, JSON.stringify(list.slice(0, TAPE_BOX_MAX)));
  // 通知已启动的 Godot 重新读取盒子数据（Godot 只随页面启动一次，不随标签重建）
  localStorage.setItem('ldk_box_rev', String(Date.now()));
}

// 从磁带盒里移除某盘磁带（writeTapeBox 会通知 Godot 重读）
function removeTrackFromTapeBox(id) {
  const box = readTapeBox();
  const next = box.filter(t => t && t.id !== id);
  if (next.length !== box.length) writeTapeBox(next);
}

// 删除磁带：货架 + 磁带盒 + localStorage / IndexedDB（带二次确认）
async function deleteTrack(id) {
  const idx = musicLibrary.findIndex(t => t.id === id);
  if (idx < 0) {
    toast('这盘磁带已经不在编曲库里');
    return;
  }
  const track = musicLibrary[idx];
  const name = track.title || '这盘磁带';
  if (!window.confirm('确定删除「' + name + '」吗？\n它会同时从货架和磁带盒移除，且无法恢复。')) {
    return;
  }
  // 正在播放的就是这盘磁带时，先停掉播放器
  const playing = typeof currentPlaylist !== 'undefined' && currentPlaylist[currentPlayingIdx];
  if (playing && playing.id === id) {
    audio.pause();
    audio.src = '';
    playerBar.classList.remove('active');
    state.playingIndex = -1;
    document.title = '🎵 LDK 编曲宇宙 - 探索无限曲风';
  }
  musicLibrary.splice(idx, 1);
  if (track.isDemo) {
    const hidden = readHiddenDemos();
    if (!hidden.includes(id)) {
      hidden.push(id);
      try { localStorage.setItem(HIDDEN_DEMOS_KEY, JSON.stringify(hidden)); } catch (e) {}
    }
  } else {
    try { await deleteAudioBlob(id); } catch (e) {}
  }
  saveLibrary();
  removeTrackFromTapeBox(id);
  const deadUrl = tapeAudioUrls.get(id);
  if (deadUrl) {
    try { URL.revokeObjectURL(deadUrl); } catch (e) {}
    tapeAudioUrls.delete(id);
  }
  if (selectedShelfId === id) selectedShelfId = null;
  render();
  toast('已删除「' + name + '」');
}

function trackMinutes(track) {
  const t = String(track.duration || '');
  const m = t.match(/^(\d+):(\d+)$/);
  if (!m) return '';
  return Math.max(1, Math.round((Number(m[1]) * 60 + Number(m[2])) / 60)) + ' MIN';
}

function tapePresetFor(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 6) + 1;   // 1..6 对应磁带工坊六套配色
}

// 工坊「上架」：把当前这盘磁带写进编曲库（元数据进 localStorage，音频进 IndexedDB）
window.__publishStudioTrack = async function (track, file) {
  let savedAudio = false;
  let saveError = '';
  if (file) {
    if (!isAudioFile(file) || isEncryptedAudioFile(file)) {
      alert(audioRejectMessage(file));
      return false;
    }
    // 真正解码一次，格式不对时给出明确失败提示，而不是悄悄上架
    const playable = await probeAudioFile(file);
    if (!playable) {
      alert('这个文件浏览器无法解码（可能编码不受支持或文件损坏）。\n请转换成 MP3 / WAV / FLAC / M4A 后重试。');
      return false;
    }
    // 先建立本次会话可用的 blob URL，再尝试持久化
    track.audioUrl = URL.createObjectURL(file);
    const quota = await checkAudioStorage(file);
    if (!quota.ok) {
      track.hasAudio = false;
      saveError = quota.reason;
    } else {
      try {
        await saveAudioBlob(track.id, file);
        savedAudio = true;
        track.hasAudio = true;
      } catch (e) {
        track.hasAudio = false;
        saveError = e && e.name === 'QuotaExceededError' ? '本地存储空间不足' : '浏览器拒绝写入本地存储';
        console.warn('音频持久化失败', e);
      }
    }
  }
  if (track.hasAudio && track.audioUrl && String(track.audioUrl).startsWith('blob:')) {
    tapeAudioUrls.set(track.id, track.audioUrl);
  }
  musicLibrary.unshift(track);
  saveLibrary();

  // 清空筛选并切到编曲库，让新磁带立刻出现在货架上
  state.search = '';
  state.activeCat = '全部';
  state.activeSub = null;
  const si = document.getElementById('searchInput');
  if (si) si.value = '';
  const tab = document.querySelector('.view-tab[data-view="library"]');
  if (tab) tab.click();
  render();

  if (file && !savedAudio) {
    toast('已上架，但音频保存失败：' + (saveError || '未知原因') + '，刷新后需重新上传');
  } else {
    toast('已上架：' + track.title);
  }
  return true;
};

// 把一首编曲写进磁带盒；默认直接切到磁带盒视图
function addToTapeBox(track, opts) {
  const list = readTapeBox();
  let added = false;
  let addedAudio = '';
  if (!list.some(t => t.id === track.id)) {
    if (list.length >= TAPE_BOX_MAX) {
      toast('磁带盒已满（最多 12 盘）');
      return false;
    }
    const idx = state.currentTracks.findIndex(t => t.id === track.id);
    const skin = track.skin || TAPE_SKINS[(idx < 0 ? 0 : idx) % TAPE_SKINS.length];
    // 自制磁带：确保写进盒子的是本次会话可用的 blob URL（Godot 通过站点 <audio> 播放）
    let boxAudio = track.audioUrl || '';
    if (track.hasAudio) {
      if (!String(boxAudio).startsWith('blob:')) boxAudio = tapeAudioUrls.get(track.id) || '';
    }
    addedAudio = boxAudio;
    list.push({
      id: track.id,
      title: track.title || 'UNTITLED',
      author: track.author || '佚名',
      genre: track.subCategory || track.category || '',
      length: trackMinutes(track),
      hasAudio: !!track.hasAudio,
      audio: (function () {
        const raw = boxAudio;
        if (!raw || raw.startsWith('blob:') || raw.startsWith('data:')) return raw;
        const abs = new URL(raw, location.href);
        // 站内音频存路径（换端口/域名仍可播），外链存完整地址
        return abs.origin === location.origin ? abs.pathname : abs.href;
      })(),
      preset: tapePresetFor(track.id || track.title || 'x'),
      // 让 Godot 磁带盒显示和货架/工坊完全一致的配色
      colors: {
        shell: skin.shell, label: skin.label,
        band: skin.band, ink: skin.ink, reel: skin.reel
      }
    });
    writeTapeBox(list);
    added = true;
  }
  if (added) {
    // 搬移语义：放进盒子后立刻从货架移除
    selectedShelfId = null;
    render();
    // 音频还没恢复到 map 里时，异步补一次（写入后会再通知 Godot 重读）
    hydrateTapeBoxAudio();
    if (track.hasAudio) {
      (async () => {
        let size = 0;
        try { const b = await loadAudioBlob(track.id); size = b ? b.size : 0; } catch (e) {}
        let fetchInfo = '未生成地址';
        if (addedAudio) {
          try {
            const r = await fetch(addedAudio);
            fetchInfo = 'fetch ' + r.status + (r.ok ? '' : ' 失败');
          } catch (e) { fetchInfo = 'fetch 失败:' + e.name; }
        }
        pushAudioDiag('[入盒] ' + track.title + ' · id=' + track.id + ' · IDB=' + (size ? size + 'B' : '无') + ' · 写入地址=' + String(addedAudio || '空').slice(0, 100) + ' · ' + fetchInfo);
      })();
    }
  }
  if (!opts || !opts.deferSwitch) gotoCassetteBox();
  return true;
}

// 切到磁带盒视图。Godot 只在整站首次加载时启动一次，切标签不重建 iframe
function gotoCassetteBox() {
  // 进盒前把 IndexedDB 音频恢复成本次会话可用的 blob URL，避免 Godot 读到过期地址
  hydrateTapeBoxAudio();
  const tab = document.querySelector('.view-tab[data-view="tape"]');
  if (tab) tab.click();
  // 每次进磁带盒都让 Godot 重读一次盒子数据（幂等），
  // 防止上次写入时它正处于装带/拖拽动画而错过刷新
  localStorage.setItem('ldk_box_rev', String(Date.now()));
}

// 首次启动 Godot 时的像素风加载提示
(function initGodotBoot() {
  const boot = document.getElementById('godotBoot');
  const frame = document.getElementById('cassetteGame');
  if (!boot || !frame) return;
  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
    boot.classList.add('hide');
    setTimeout(() => boot.remove(), 520);
  };
  // Godot 场景真正就绪后再撤掉站点加载遮罩（避免露出引擎自带的黑底启动页）
  window.addEventListener('message', e => {
    if (e.data && e.data.type === 'ldk-tape-ready') {
      pushAudioDiag('[引擎] Godot 已就绪');
      hide();
    }
  });
  frame.addEventListener('error', () => {
    pushAudioDiag('[引擎] iframe 加载失败');
    const tip = boot.querySelector('.gb-tip');
    if (tip) tip.textContent = '引擎加载失败：请刷新页面或检查网络';
  });
  // 兜底：迟迟没有就绪消息时把线索写进诊断面板
  setTimeout(() => {
    if (!done) {
      pushAudioDiag('[引擎] 45s 内未收到 Godot 就绪消息（可能加载失败或网络过慢）');
      const tip = boot.querySelector('.gb-tip');
      if (tip && tip.textContent.indexOf('引擎加载失败') < 0) tip.textContent = '引擎加载较慢，仍在尝试…';
    }
  }, 45000);
  // 兼容旧缓存场景：没有就绪消息时给一个较长的兜底
  setTimeout(hide, 20000);
})();

// ---------- 「放入磁带盒」过场动画 ----------
let tapeInsertBusy = false;

function insertTapeWithAnimation(track) {
  if (tapeInsertBusy) return false;
  if (!addToTapeBox(track, { deferSwitch: true })) return false;
  closeModal('detailModal');
  tapeInsertBusy = true;
  playTapeInsert(track);
  return true;
}

async function playTapeInsert(track) {
  const overlay = document.getElementById('tapeInsertOverlay');
  const tape = document.getElementById('tiTape');
  const lid = document.getElementById('tiLid');
  const caption = document.getElementById('tiCaption');
  const stage = overlay && overlay.querySelector('.ti-stage');
  const box = overlay && overlay.querySelector('.ti-box');

  if (!overlay || !tape || !lid || !stage || !box) {
    tapeInsertBusy = false;
    gotoCassetteBox();
    return;
  }

  const idx = state.currentTracks.findIndex(t => t.id === track.id);
  const skin = track.skin || TAPE_SKINS[(idx < 0 ? 0 : idx) % TAPE_SKINS.length];
  tape.style.setProperty('--shell', skin.shell);
  tape.style.setProperty('--label', skin.label);
  tape.style.setProperty('--band', skin.band);
  tape.style.setProperty('--ink', skin.ink);
  tape.style.setProperty('--reel', skin.reel);
  const labelEl = tape.querySelector('.st-label');
  if (labelEl) {
    if (track.doodle) {
      labelEl.style.backgroundImage = `url(${track.doodle})`;
      labelEl.style.backgroundSize = '100% 100%';
      labelEl.style.backgroundRepeat = 'no-repeat';
    } else {
      labelEl.style.backgroundImage = '';
    }
  }
  const titleEl = tape.querySelector('.st-title');
  const metaEl = tape.querySelector('.st-meta');
  if (titleEl) titleEl.textContent = track.title || 'UNTITLED';
  if (metaEl) metaEl.textContent = (track.author || '佚名') + (track.duration ? ' · ' + track.duration : '');

  const scale = Math.max(0.52, Math.min(1.25,
    (window.innerWidth - 48) / 520,
    (window.innerHeight - 160) / 420
  ));
  stage.style.transform = 'scale(' + scale + ')';

  tape.getAnimations().forEach(a => a.cancel());
  lid.getAnimations().forEach(a => a.cancel());
  box.getAnimations().forEach(a => a.cancel());
  tape.style.opacity = '0';
  lid.style.opacity = '0';
  if (caption) caption.textContent = '正在放入磁带盒…';

  overlay.classList.add('show');
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  try {
    await box.animate([
      { transform: 'translateY(22px) scale(.95)', opacity: 0 },
      { transform: 'translateY(0) scale(1)', opacity: 1 }
    ], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }).finished;

    await tape.animate([
      { opacity: 0 },
      { opacity: 1 }
    ], { duration: 180, easing: 'ease-out', fill: 'both' }).finished;

    // 从右前方横向滑入
    await tape.animate([
      { transform: 'translate(300px, -34px) rotate(6deg) scale(1.04)', offset: 0 },
      { transform: 'translate(70px, -32px) rotate(1.5deg) scale(1.01)', offset: 0.7 },
      { transform: 'translate(24px, -30px) rotate(0deg) scale(1)', offset: 1 }
    ], { duration: 780, easing: 'cubic-bezier(.25,.7,.2,1)', fill: 'both' }).finished;

    // 落进盒内
    await tape.animate([
      { transform: 'translate(24px, -30px) rotate(0deg) scale(1)' },
      { transform: 'translate(0px, 20px) rotate(0deg) scale(.9)' }
    ], { duration: 320, easing: 'cubic-bezier(.35,0,.85,.4)', fill: 'both' }).finished;

    box.animate([
      { transform: 'translateY(0)' },
      { transform: 'translateY(3px)' },
      { transform: 'translateY(0)' }
    ], { duration: 160, easing: 'ease-out' });

    if (caption) caption.textContent = '合上盒盖…';
    await lid.animate([
      { opacity: 0, transform: 'translate(-36px, -96px)' },
      { opacity: 1, transform: 'translate(0, 0)' }
    ], { duration: 480, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' }).finished;

    if (caption) caption.textContent = '已放入磁带盒';
    await new Promise(r => setTimeout(r, 240));
  } finally {
    gotoCassetteBox();
    overlay.classList.remove('show');
    tapeInsertBusy = false;
    setTimeout(() => {
      tape.style.opacity = '0';
      lid.style.opacity = '0';
    }, 360);
  }
}

function openDetail(track) {
  const modal = document.getElementById('detailModal');
  const content = document.getElementById('detailContent');
  const grad = COLORS[track.color] || COLORS.aurora;

  content.innerHTML = `
    <div class="modal-header">
      <h2>🎵 曲目详情</h2>
      <button class="close-btn" data-close="detailModal">×</button>
    </div>
    <div class="detail-hero" style="background: ${grad}">
      <div class="detail-hero-icon">🎵</div>
    </div>
    <div class="detail-body">
      <div class="detail-title">${escapeHTML(track.title)}</div>
      <div class="detail-meta">
        <span>🎤 ${escapeHTML(track.author || '佚名')}</span>
        ${track.album ? `<span>💿 ${escapeHTML(track.album)}</span>` : ''}
        <span>${getCatIcon(track.category)} ${track.category}</span>
        ${track.subCategory ? `<span>📂 ${escapeHTML(track.subCategory)}</span>` : ''}
        ${track.duration ? `<span>⏱ ${track.duration}</span>` : ''}
      </div>
      ${track.description ? `<div class="detail-desc">${escapeHTML(track.description)}</div>` : ''}
      ${track.tags && track.tags.length > 0 ? `
        <div class="detail-tags">
          <h4>🎨 风格标签</h4>
          <div class="card-tags">${track.tags.map(tag => `<span class="card-tag">${escapeHTML(tag)}</span>`).join('')}</div>
        </div>
      ` : ''}
    </div>
  `;

  content.querySelector('.close-btn').onclick = () => closeModal('detailModal');
  content.querySelectorAll('.close-btn').forEach(b => b.onclick = () => closeModal('detailModal'));

  openModal('detailModal');
}


// ===== 9. 播放器 =====
const audio = document.getElementById('audioPlayer');
const playerBar = document.getElementById('playerBar');
let currentPlayingIdx = -1;
let currentPlaylist = [];

async function playTrack(idx) {
  const tracks = state.currentTracks;
  if (idx < 0 || idx >= tracks.length) return;
  const track = tracks[idx];

  // 设置播放列表（当前分类下的所有曲目）
  if (state.playingIndex < 0) {
    currentPlaylist = tracks;
  }
  currentPlayingIdx = idx;
  state.playingIndex = idx;

  const url = await ensureAudioUrl(track);
  if (!url) {
    toast('这盘磁带还没有可播放的音频');
    return;
  }
  audio.src = url;
  audio.play().catch(err => {
    console.warn('自动播放失败：', err);
  });

  // 更新播放器 UI
  updatePlayerUI(track);
  playerBar.classList.add('active');
  render();
}

function updatePlayerUI(track) {
  const grad = COLORS[track.color] || COLORS.aurora;
  document.getElementById('playerCover').style.background = grad;
  document.getElementById('playerTitle').textContent = track.title;
  document.getElementById('playerAuthor').textContent = track.author || '佚名';
  document.title = `♪ ${track.title} - LDK 编曲宇宙`;
}

// 播放器事件
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('currentTime').textContent = formatTime(audio.currentTime);
});
audio.addEventListener('loadedmetadata', () => {
  document.getElementById('totalTime').textContent = formatTime(audio.duration);
});
audio.addEventListener('ended', () => {
  // 自动下一首
  const next = currentPlayingIdx + 1;
  if (next < state.currentTracks.length) playTrack(next);
});
audio.addEventListener('play', () => {
  document.getElementById('playBtn').textContent = '⏸';
});
audio.addEventListener('pause', () => {
  document.getElementById('playBtn').textContent = '▶';
});

function formatTime(s) {
  if (!s || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}

// 控件按钮
document.getElementById('playBtn').onclick = () => {
  if (!audio.src) { playTrack(0); return; }
  if (audio.paused) audio.play(); else audio.pause();
};
document.getElementById('prevBtn').onclick = () => {
  if (currentPlayingIdx > 0) playTrack(currentPlayingIdx - 1);
};
document.getElementById('nextBtn').onclick = () => {
  if (currentPlayingIdx < state.currentTracks.length - 1) playTrack(currentPlayingIdx + 1);
};
document.getElementById('closePlayer').onclick = () => {
  audio.pause(); audio.src = '';
  playerBar.classList.remove('active');
  state.playingIndex = -1;
  document.title = '🎵 LDK 编曲宇宙 - 探索无限曲风';
  render();
};
document.getElementById('progressBar').addEventListener('click', e => {
  if (!audio.duration) return;
  const rect = e.currentTarget.getBoundingClientRect();
  const pct = (e.clientX - rect.left) / rect.width;
  audio.currentTime = pct * audio.duration;
});
document.getElementById('downloadBtn').onclick = () => {
  if (state.playingIndex >= 0 && state.currentTracks[state.playingIndex]) {
    downloadTrack(state.currentTracks[state.playingIndex]);
  }
};


// ===== 10. 下载 =====
async function downloadTrack(track) {
  const url = await ensureAudioUrl(track);
  if (!url) { toast('这盘磁带还没有可下载的音频'); return; }
  const a = document.createElement('a');
  a.href = url;
  a.download = (track.fileName || track.title + '.mp3');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}


// ===== 11. 键盘快捷键 =====
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  switch (e.key) {
    case ' ': e.preventDefault(); document.getElementById('playBtn').click(); break;
    case 'ArrowRight': e.preventDefault(); document.getElementById('nextBtn').click(); break;
    case 'ArrowLeft': e.preventDefault(); document.getElementById('prevBtn').click(); break;
  }
});


// ===== 12. 初始化 =====
loadLibrary();

// 旧版磁带盒数据没有 colors，按货架顺序补上，保证盒内配色和货架一致
function migrateTapeBoxColors() {
  const list = readTapeBox();
  let changed = false;
  list.forEach(entry => {
    if (entry.colors) return;
    const idx = musicLibrary.findIndex(t => t.id === entry.id);
    if (idx < 0) return;
    const track = musicLibrary[idx];
    const skin = track.skin || TAPE_SKINS[idx % TAPE_SKINS.length];
    entry.colors = {
      shell: skin.shell, label: skin.label,
      band: skin.band, ink: skin.ink, reel: skin.reel
    };
    changed = true;
  });
  if (changed) writeTapeBox(list);
}
migrateTapeBoxColors();
hydrateTapeBoxAudio();
initTapeBoxPanel();

render();

console.log('%c🎵 LDK 编曲宇宙 已启动','color:#a855f7;font-size:18px;font-weight:bold;');
console.log('📂 内置示例曲目：', DEMO_TRACKS.length, '首');


// ===== 13. 曲风树（分层参考 Discogs，独立于「编曲分类.docx」体系） =====
(function initGenreTree() {
  const treeEl = document.getElementById('genreTree');
  if (!treeEl || typeof GENRE_TREE === 'undefined') return;

  const galleryEl = document.getElementById('genreGallery');
  const samplesEl = document.getElementById('genreSamples');
  const emptyEl = document.getElementById('genreEmpty');
  const welcomeEl = document.getElementById('genreWelcome');
  const titleEl = document.getElementById('genreTitle');
  const metaEl = document.getElementById('genreMeta');
  const searchEl = document.getElementById('genreSearch');
  const nodeCountEl = document.getElementById('genreNodeCount');

  // expanded 存完整 path（如 "4-5-2"），每一层独立折叠
  const expanded = new Set(['0']); // 默认展开第一个大类，避免整棵树全塌
  let selection = null;
  let searchQuery = '';
  let currentMatches = [];

  const norm = s => (s || '').toString().toLowerCase();

  function keywordsOf(node) {
    const list = [];
    (function walk(n) {
      if (n.zh) list.push(n.zh);
      if (n.en && n.en.length >= 4) list.push(n.en);
      (n.children || []).forEach(walk);
    })(node);
    return list;
  }

  function trackMatched(track, kws) {
    const hay = norm([
      track.title, track.subCategory, track.album,
      track.description, (track.tags || []).join(' '), track.author
    ].join(' '));
    return kws.some(k => k && hay.includes(k));
  }

  function matchesFor(node) {
    const kws = keywordsOf(node).map(norm);
    return musicLibrary.filter(t => trackMatched(t, kws));
  }

  function countOf(node) {
    const kws = keywordsOf(node).map(norm);
    return musicLibrary.filter(t => trackMatched(t, kws)).length;
  }

  function isActive(path) {
    return selection && selection.path === path;
  }

  // 从完整 path 向上逐层展开祖先（点击深层节点时自动展开整条路径）
  function expandAncestors(path) {
    const parts = path.split('-').map(Number);
    for (let i = 1; i <= parts.length; i++) {
      expanded.add(parts.slice(0, i).join('-'));
    }
  }

  function getByPath(path) {
    const parts = path.split('-').map(Number);
    const fam = GENRE_TREE[parts[0]];
    let node = fam, parent = fam;
    if (parts.length > 1) {
      parent = fam; node = fam.children[parts[1]];
    }
    if (parts.length > 2) {
      parent = node; node = node.children[parts[2]];
    }
    if (parts.length > 3) {
      parent = node; node = node.children[parts[3]];
    }
    return { fam, node, parent };
  }

  // 节点渲染：递归，统一结构（叶子/有 children 都输出 .tree-node + 可选 .tree-children）
  // kind: 'family'（大类，带 icon）/ 'sub'（二级及以下）
  function nodeHTML(node, path, depth, kind) {
    const q = norm(searchQuery);
    const hit = !q || norm(node.zh + ' ' + (node.en || '')).includes(q) ||
      (node.children || []).some(child => {
        const childName = norm(child.zh + ' ' + (child.en || ''));
        return childName.includes(q) || (child.children || []).some(g => norm(g.zh + ' ' + (g.en || '')).includes(q));
      });
    if (!hit) return '';

    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const open = !!q || expanded.has(path);
    const cnt = countOf(node);
    const activeCls = isActive(path) ? ' active' : '';
    const kindCls = kind === 'family' ? ' kind-family' : ' kind-sub';
    const hasCls = hasChildren ? ' has-children' : '';
    const openCls = hasChildren && open ? ' open' : '';

    let head = `<button class="tree-node${kindCls}${hasCls}${openCls}${activeCls}" data-path="${path}" data-has-children="${hasChildren ? '1' : '0'}">`;
    if (hasChildren) head += `<span class="tree-caret">▶</span>`;
    else head += `<span class="tree-caret tree-caret-empty"></span>`;
    if (kind === 'family') head += `<span class="tree-family-icon">${node.icon || '🎵'}</span>`;
    head += `<span class="tree-node-label">${escapeHTML(node.zh)}</span>`;
    if (node.en) head += `<span class="tree-node-en">${escapeHTML(node.en)}</span>`;
    head += `<span class="tree-node-count${cnt ? ' has' : ''}">${cnt}</span>`;
    head += `</button>`;

    let childrenHTML = '';
    if (hasChildren && open) {
      childrenHTML = `<div class="tree-children${kind === 'family' ? ' tree-children-family' : ''}" data-path="${path}">`;
      node.children.forEach((child, idx) => {
        childrenHTML += nodeHTML(child, `${path}-${idx}`, depth + 1, 'sub');
      });
      childrenHTML += `</div>`;
    }

    return `<div class="tree-node-wrap depth-${depth}">${head}${childrenHTML}</div>`;
  }

  function renderTree() {
    const q = norm(searchQuery);
    let html = '';
    let anyRendered = false;
    GENRE_TREE.forEach((fam, fi) => {
      const famPath = String(fi);
      // 大类本身的匹配（用于决定整个 family 是否渲染，避免搜索时出现空壳）
      const famHit = !q || norm(fam.zh + ' ' + (fam.en || '')).includes(q) ||
        (fam.children || []).some(c =>
          norm(c.zh + ' ' + (c.en || '')).includes(q) ||
          (c.children || []).some(g => norm(g.zh + ' ' + (g.en || '')).includes(q)));
      if (!famHit) return;
      anyRendered = true;
      html += nodeHTML(fam, famPath, 0, 'family');
    });
    treeEl.innerHTML = anyRendered ? html : '<div class="tree-empty">没有匹配的曲风</div>';
  }

  function cardHTML(track, idx) {
    const grad = COLORS[track.color] || COLORS.aurora;
    return `<div class="card" data-idx="${idx}">
      <div class="card-cat-badge">${getCatIcon(track.category)} ${escapeHTML(track.category)}</div>
      <div class="card-cover" style="background: ${grad}">
        <div class="card-cover-icon">🎵</div>
      </div>
      <div class="card-info">
        <div class="card-title">${escapeHTML(track.title)}</div>
        <div class="card-author">${escapeHTML(track.author || '佚名')}${track.duration ? ' · ' + track.duration : ''}</div>
        <div class="card-tags">
          ${(track.tags || []).slice(0, 3).map(tag => `<span class="card-tag">${escapeHTML(tag)}</span>`).join('')}
        </div>
      </div>
    </div>`;
  }

  const sampleAudio = new Audio();
  sampleAudio.preload = 'none';
  sampleAudio.addEventListener('ended', () => {
    if (samplesEl) samplesEl.querySelectorAll('.gs-play').forEach(b => (b.textContent = '▶'));
  });

  function renderSamples(famIdx) {
    if (!samplesEl) return;
    sampleAudio.pause();
    const fam = GENRE_TREE[Number(famIdx)];
    if (!fam) { samplesEl.innerHTML = ''; return; }
    const free = (typeof GENRE_SAMPLES !== 'undefined' && GENRE_SAMPLES[fam.id]) || [];
    const refs = (typeof GENRE_REFS !== 'undefined' && GENRE_REFS[fam.id]) || [];
    samplesEl.innerHTML = `
      <div class="gs-block">
        <div class="gs-label">🎧 免版权试听
          <span>CC0 / 公有领域 / CC BY · 音频来自 Wikimedia Commons</span>
        </div>
        ${free.length ? free.map(t => `
          <div class="gs-row">
            <span class="gs-play" data-src="${escapeHTML(t.url)}">▶</span>
            <span class="gs-title" title="${escapeHTML(t.title)}">${escapeHTML(t.title)}</span>
            <span class="gs-artist">${escapeHTML((t.artist || '').slice(0, 40))}</span>
            <span class="gs-lic">${escapeHTML(t.license || '')}</span>
            <a class="gs-src" href="${escapeHTML(t.source)}" target="_blank" rel="noopener">来源 ↗</a>
          </div>`).join('') : '<div class="gs-none">这个曲风暂未找到合规的免版权示例</div>'}
      </div>
      <div class="gs-block">
        <div class="gs-label">📀 代表曲目
          <span>仅标注名称 · 版权归原权利人 · 不提供音频与下载</span>
        </div>
        ${refs.map(r => `<div class="gs-ref">${escapeHTML(r)}</div>`).join('')}
      </div>`;

    samplesEl.querySelectorAll('.gs-play').forEach(btn => {
      btn.onclick = () => {
        const src = btn.dataset.src;
        if (sampleAudio.dataset.key !== src) {
          sampleAudio.src = src;
          sampleAudio.dataset.key = src;
        }
        if (sampleAudio.paused) {
          samplesEl.querySelectorAll('.gs-play').forEach(b => (b.textContent = '▶'));
          sampleAudio.play().then(() => { btn.textContent = '❚❚'; }).catch(() => { btn.textContent = '×'; });
        } else {
          sampleAudio.pause();
          btn.textContent = '▶';
        }
      };
    });
  }

  function renderResults() {
    if (!selection) {
      welcomeEl.style.display = 'block';
      galleryEl.innerHTML = '';
      emptyEl.style.display = 'none';
      titleEl.textContent = '🌳 曲风树';
      metaEl.textContent = '';
      if (samplesEl) samplesEl.innerHTML = '';
      return;
    }
    const { fam, node, parent } = getByPath(selection.path);
    renderSamples(selection.path.split('-')[0]);
    currentMatches = matchesFor(node);
    state.currentTracks = currentMatches;   // 让播放器的上一首/下一首跟随当前曲风
    state.playingIndex = -1;

    const gap = parent && parent !== fam ? ' / ' : '';
    titleEl.textContent = `${fam.icon || '🎵'} ${parent && parent !== fam ? parent.zh + gap : ''}${node.zh}`;
    metaEl.textContent = `${node.en || ''} · 站内 ${currentMatches.length} 首`;

    welcomeEl.style.display = 'none';
    if (currentMatches.length === 0) {
      galleryEl.innerHTML = '';
      emptyEl.style.display = 'block';
      return;
    }
    emptyEl.style.display = 'none';
    galleryEl.innerHTML = currentMatches.map((t, i) => cardHTML(t, i)).join('');
    galleryEl.querySelectorAll('.card').forEach(card => {
      card.onclick = () => {
        const idx = parseInt(card.dataset.idx, 10);
        openDetail(currentMatches[idx]);
      };
    });
  }

  function selectPath(path) {
    selection = { path };
    expandAncestors(path);   // 自动展开整条祖先链
    renderTree();
    renderResults();
  }

  // 树内事件：统一事件委托到稳定父容器
  treeEl.addEventListener('click', e => {
    const node = e.target.closest('.tree-node');
    if (!node) return;
    const path = node.dataset.path;
    const hasChildren = node.dataset.hasChildren === '1';
    const clickedCaret = e.target.closest('.tree-caret');

    if (hasChildren && clickedCaret) {
      // 只点箭头 → 仅折叠/展开
      if (expanded.has(path)) expanded.delete(path); else expanded.add(path);
      renderTree();
    } else {
      // 点节点主体 → 选中；如果有 children 同时展开（但不会关掉）
      if (hasChildren) expanded.add(path);
      selectPath(path);
    }
  });

  searchEl.addEventListener('input', e => {
    searchQuery = e.target.value.trim();
    renderTree();
  });

  // 视图切换
  document.querySelectorAll('.view-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      LDK_SFX.click();
      document.querySelectorAll('.view-tab').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      const panels = { library: 'libraryView', genre: 'genreView', tape: 'tapeView', studio: 'studioView' };
      Object.keys(panels).forEach(key => {
        const el = document.getElementById(panels[key]);
        if (el) el.classList.toggle('active', key === view);
      });
      if (view === 'library') {
        render();                 // 回到 docx 分类体系
        if (typeof window.__mindMapRefresh === 'function') window.__mindMapRefresh();
      } else if (view === 'genre') {
        renderTree();
        renderResults();
      } else if (view === 'tape') {
        if (typeof window.__tapeRefresh === 'function') window.__tapeRefresh();
        // 进入磁带盒时让 Godot 重读一次盒子数据，补偿它忙碌时错过的热更新
        localStorage.setItem('ldk_box_rev', String(Date.now()));
      } else if (view === 'studio' && typeof window.__studioRefresh === 'function') {
        window.__studioRefresh();
      }
    });
  });

  // 支持 #studio 等深链接，直接进入对应视图
  const hashView = (location.hash || '').replace('#', '');
  if (['tape', 'studio', 'library', 'genre'].includes(hashView)) {
    const hashTab = document.querySelector(`.view-tab[data-view="${hashView}"]`);
    if (hashTab) hashTab.click();
  }

  nodeCountEl.textContent = countGenreNodes(GENRE_TREE);
  renderTree();
})();


// ===== 14. 磁带盒 + 磁带播放器（像素界面） =====
(function initTapeBox() {
  const view = document.getElementById('tapeView');
  if (!view) return;

  const gridEl = document.getElementById('tapeGrid');
  const previewEl = document.getElementById('tapePreview');
  const dataEl = document.getElementById('tapeData');
  const countEl = document.getElementById('tapeCount');
  const recTitle = document.getElementById('recTitle');
  const recCassette = document.getElementById('recCassette');
  const recFill = document.getElementById('recFill');
  const recCur = document.getElementById('recCur');
  const recTotal = document.getElementById('recTotal');
  const recBar = document.getElementById('recBar');
  const recPlayIcon = document.getElementById('recPlayIcon');
  const recStatus = document.getElementById('recStatus');
  const recD1 = document.getElementById('recD1');
  const recD2 = document.getElementById('recD2');
  const recD3 = document.getElementById('recD3');
  const recMeterL = document.getElementById('recMeterL');
  const recMeterR = document.getElementById('recMeterR');
  const audio = document.getElementById('audioPlayer');

  // 机械音效（Web Audio 合成，默认轻音量，可静音）
  let sfxMuted = localStorage.getItem('ldk_sfx_muted') === '1';
  let actx = null;
  function ac() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, type, vol, delay) {
    if (sfxMuted) return;
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function noiseBurst(dur, vol, freq, delay) {
    if (sfxMuted) return;
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 900;
    filter.Q.value = 1.2;
    const g = c.createGain();
    g.gain.value = vol || 0.08;
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t0);
  }
  const sfxClick = () => { tone(1600, 0.025, 'square', 0.035); noiseBurst(0.02, 0.03, 1400); };
  const sfxClack = () => { noiseBurst(0.05, 0.09, 800); tone(120, 0.07, 'sine', 0.075); };
  const sfxEject = () => {
    noiseBurst(0.06, 0.1, 700);
    tone(90, 0.12, 'sine', 0.09, 0.03);
    tone(240, 0.18, 'sawtooth', 0.025, 0.06);
    noiseBurst(0.05, 0.07, 1100, 0.22);
  };
  const sfxInsert = () => {
    noiseBurst(0.04, 0.08, 900);
    tone(140, 0.1, 'sine', 0.09, 0.04);
    tone(1100, 0.03, 'square', 0.035, 0.12);
  };



  const SHELL = {
    cosmic: ['#5b4fa8', '#3d356f'], sunset: ['#c9557e', '#8f3557'],
    ocean: ['#3f7fa8', '#2a5a79'], forest: ['#4f9c6b', '#356e4a'],
    fire: ['#c9714a', '#8f4a2c'], night: ['#3b4a70', '#25314d'],
    retro: ['#b08a86', '#7d5c59'], aurora: ['#8d7fc4', '#5f5490']
  };
  // 限定色板：白 / 黑 / 蓝 三种磁带
  const GRID_PALETTE = [
    ['#e6e1d3', '#b9b3a2'],
    ['#24242c', '#101014'],
    ['#2f5f9e', '#1d3f6d']
  ];

  let index = 0;
  let loadedIndex = -1;
  let dragIndex = -1;
  let sortMode = 'AZ';

  const ROT = [-6, 4, -3, 6, -5, 3, -4, 5];
  const DX = [-12, 10, -4, 14, -10, 8, -14, 11];

  const tracks = () => {
    const list = musicLibrary.slice();
    if (sortMode === 'CAT') list.sort((a, b) => String(a.category || '').localeCompare(String(b.category || '')));
    if (sortMode === 'TAG') list.sort((a, b) => String((a.tags || [])[0] || '').localeCompare(String((b.tags || [])[0] || '')));
    return list;
  };

  function clampIndex() {
    const n = tracks().length;
    if (!n) { index = 0; return; }
    if (index < 0) index = n - 1;
    if (index >= n) index = 0;
  }

  function tapeHTML(track, i, size, selected, total) {
    const p = GRID_PALETTE[i % GRID_PALETTE.length];
    if (size === 'grid') {
      const n = total || 8;
      const perRow = Math.ceil(n / 2);
      const row = i < perRow ? 0 : 1;
      const col = i % perRow;
      const inRow = row === 0 ? perRow : n - perRow;
      const x = 50 + (col - (inRow - 1) / 2) * 16 + (row ? 5 : -5);
      const jitter = ((i * 37) % 7 - 3) * 0.9;
      const y = (row ? 58 : 38) + jitter;
      const rot = [-7, -3, 2, 6, -5, -1, 4, 8][i % 8];
      const scale = row ? 1 : 0.9;
      const z = row * 10 + col;
      const idx = String(i + 1).padStart(2, '0');
      const raw = String(track.title || '');
      const title = raw.length > 10 ? raw.slice(0, 10) + '…' : raw;
      return `<button class="tape iso-tape" data-idx="${i}" draggable="true" style="--x:${x}%;--y:${y}%;--rot:${rot}deg;--scale:${scale};z-index:${z};--shell:${p[0]}" title="${escapeHTML(raw)}">
        <svg viewBox="0 0 200 126">
          <polygon points="6,60 100,114 100,124 6,70" fill="#241d28"/>
          <polygon points="100,114 194,60 194,70 100,124" fill="#171320"/>
          <polygon class="shell" points="100,6 194,60 100,114 6,60" fill="${p[0]}" stroke="#0a0b0d" stroke-width="3"/>
          <polygon points="100,15 182,60 100,105 18,60" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2"/>
          <polygon points="100,19 166,57 100,95 34,57" fill="#e7e0c9" stroke="#0a0b0d" stroke-width="2"/>
          <text x="100" y="45" text-anchor="middle" font-family="'Courier New',monospace" font-size="10" font-weight="700" fill="#4a4433">#${idx}</text>
          <text x="100" y="57" text-anchor="middle" font-family="'Courier New',monospace" font-size="9" font-weight="700" fill="#241f18">${escapeHTML(title)}</text>
          <polygon points="100,60 139,79 100,98 61,79" fill="#0e0d11" stroke="#0a0b0d" stroke-width="2"/>
          <path d="M87 79 L113 79" stroke="#3b362e" stroke-width="4"/>
          <ellipse cx="86" cy="79" rx="12" ry="7" fill="#1a191d" stroke="#5b5664" stroke-width="2"/>
          <ellipse cx="114" cy="79" rx="12" ry="7" fill="#1a191d" stroke="#5b5664" stroke-width="2"/>
          <ellipse cx="86" cy="79" rx="4.5" ry="2.6" fill="#6d6777"/>
          <ellipse cx="114" cy="79" rx="4.5" ry="2.6" fill="#6d6777"/>
          <polygon points="70,102 81,108 70,114 59,108" fill="#141016"/>
          <polygon points="130,102 141,108 130,114 119,108" fill="#141016"/>
          <circle cx="100" cy="25" r="2.2" fill="#0a0b0d"/>
          <circle cx="100" cy="101" r="2.2" fill="#0a0b0d"/>
          <circle cx="42" cy="60" r="2.2" fill="#0a0b0d"/>
          <circle cx="158" cy="60" r="2.2" fill="#0a0b0d"/>
          <text x="72" y="70" text-anchor="middle" font-family="monospace" font-size="7" fill="#8a3b2c" font-weight="700">A</text>
          <text x="133" y="70" text-anchor="middle" font-family="monospace" font-size="8" fill="#8a3b2c" font-weight="700">90</text>
        </svg>
      </button>`;
    }
    const staticView = size === 'lg' || size === 'slot';
    const tag = staticView ? 'div' : 'button';
    const cls = 'tape' + (size === 'lg' ? ' lg' : '') + (selected ? ' selected' : '');
    return `<${tag} class="${cls}" data-idx="${i}" style="--shell:${p[0]};--shell-d:${p[1]}">
      <span class="tape-label"><b>#${String(i + 1).padStart(2, '0')}</b><i>${escapeHTML(track.title)}</i></span>
      <span class="tape-window"><span class="reel"></span><span class="reel"></span></span>
      <span class="tape-screw" style="left:3px;top:3px"></span>
      <span class="tape-screw" style="right:3px;top:3px"></span>
    </${tag}>`;
  }

  function isPlaying() {
    return !!audio.src && !audio.paused && !audio.ended;
  }

  function renderGrid() {
    const list = tracks();
    if (!list.length) {
      gridEl.innerHTML = `<div class="box-empty" style="grid-column:1/-1;text-align:center;padding:36px 10px;color:#8a8474;font-family:'Courier New',monospace;line-height:1.9">
        <div style="font-family:'Press Start 2P',monospace;font-size:9px;letter-spacing:2px;color:#6f6a5c">NO TAPE</div>
        <div style="font-size:12px;margin-top:10px">盒子里还没有磁带</div>
        <div style="font-size:11px;opacity:.8">点击右上角「上传作品」，放入第一盘磁带</div>
      </div>`;
      return;
    }
    gridEl.innerHTML = list.map((t, i) => tapeHTML(t, i, 'grid', i === index, list.length)).join('');
    gridEl.querySelectorAll('.tape').forEach(el => {
      const i = parseInt(el.dataset.idx, 10);
      el.onclick = () => select(i);
      el.ondblclick = () => { select(i); load(); };
      el.addEventListener('dragstart', e => {
        dragIndex = i;
        try {
          e.dataTransfer.setData('text/plain', String(i));
          e.dataTransfer.effectAllowed = 'move';
        } catch (err) {}
        el.classList.add('dragging');
      });
      el.addEventListener('dragend', () => {
        el.classList.remove('dragging');
        dragIndex = -1;
      });
    });
  }

  function renderPreview() {
    const list = tracks();
    if (!list.length) {
      previewEl.innerHTML = '<span class="slot-empty">NO TAPE</span>';
      previewEl.classList.remove('reels-spin');
      return;
    }
    previewEl.innerHTML = tapeHTML(list[index], index, 'lg', false);
    previewEl.classList.toggle('reels-spin', loadedIndex === index && isPlaying());
  }

  function renderData() {
    const list = tracks();
    countEl.textContent = list.length
      ? `TRACKS: ${String(index + 1).padStart(2, '0')}/${String(list.length).padStart(2, '0')}`
      : 'TRACKS: 00/00';
    const t = list[index];
    if (!t) {
      dataEl.innerHTML = '<div class="d-row"><span class="d-key">STATUS</span><span class="d-val">NO DATA</span></div>';
      return;
    }
    const inserted = loadedIndex === index;
    let statusTxt = 'READY';
    if (inserted) statusTxt = isPlaying() ? 'PLAYING' : (audio.src ? 'PAUSED' : 'READY');
    const rows = [
      ['CASSETTE_NAME', t.title],
      ['INDEX', '#' + String(index + 1).padStart(2, '0')],
      ['CATEGORY', t.category || '—'],
      ['CAPACITY', t.duration || '90 MIN'],
      ['FILES', `${(t.tags || []).length || 1} FILES`],
      ['STATUS', statusTxt]
    ];
    dataEl.innerHTML = rows.map(([k, v]) =>
      `<div class="d-row"><span class="d-key">${k}</span><span class="d-val">${escapeHTML(String(v))}</span></div>`
    ).join('');
  }

  let vuTimer = null;
  function setMeter(el, pct) { el.style.setProperty('--lvl', pct + '%'); }
  function startVU() {
    if (vuTimer) return;
    vuTimer = setInterval(() => {
      setMeter(recMeterL, 32 + Math.random() * 62);
      setMeter(recMeterR, 28 + Math.random() * 66);
    }, 140);
  }
  function stopVU() {
    if (vuTimer) { clearInterval(vuTimer); vuTimer = null; }
    setMeter(recMeterL, 6);
    setMeter(recMeterR, 6);
  }

  function renderDeck() {
    const list = tracks();
    const t = loadedIndex >= 0 ? list[loadedIndex] : null;
    const playing = isPlaying();
    recCassette.classList.toggle('empty', !t);
    recCassette.classList.toggle('playing', playing);
    recTitle.textContent = t ? t.title : 'NO TAPE';
    const n = String(t ? loadedIndex + 1 : 1).padStart(3, '0');
    recD1.textContent = n[0];
    recD2.textContent = n[1];
    recD3.textContent = n[2];
    let status = 'EMPTY';
    if (t) {
      if (playing) status = 'PLAY ▶';
      else if (audio.ended) status = 'END ■';
      else if (!audio.currentTime) status = 'STOP ■';
      else status = 'PAUSE ❚❚';
    }
    recStatus.textContent = status;
    recPlayIcon.textContent = playing ? '❚❚' : '▶';
    document.getElementById('recPlay').classList.toggle('active', playing);
    document.getElementById('recStop').classList.toggle('active', !!t && !playing);
    if (playing) startVU(); else stopVU();
  }

  function updateLCD() {
    const dur = audio.duration || 0;
    const cur = audio.currentTime || 0;
    recCur.textContent = formatTime(cur);
    recTotal.textContent = formatTime(dur);
    recFill.style.width = (dur ? (cur / dur) * 100 : 0) + '%';
  }

  function renderAll() {
    clampIndex();
    renderGrid();
    renderPreview();
    renderData();
    renderDeck();
    updateLCD();
  }

  function select(i) {
    if (!tracks().length) return;
    index = i;
    clampIndex();
    sfxClick();
    renderAll();
  }

  let swapTimer = null;
  let loadingTimer = null;
  function insertTape(nextIndex, autoplay) {
    loadedIndex = nextIndex;
    if (autoplay) {
      state.currentTracks = tracks();
      playTrack(nextIndex);
    }
    renderAll();
    recCassette.classList.remove('ejecting');
    recCassette.classList.add('inserting');
    sfxInsert();
    setTimeout(() => recCassette.classList.remove('inserting'), 520);
  }

  function swapTape(nextIndex, autoplay) {
    if (loadedIndex < 0) { insertTape(nextIndex, autoplay); return; }
    sfxEject();
    recCassette.classList.remove('inserting');
    recCassette.classList.add('ejecting');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      recCassette.classList.remove('ejecting');
      insertTape(nextIndex, autoplay);
    }, 280);
  }

  function step(dir) {
    if (!tracks().length) return;
    sfxClick();
    index += dir;
    clampIndex();
    if (loadedIndex >= 0) swapTape(index, true);
    else renderAll();
  }

  function load() {
    if (!tracks().length) return;
    swapTape(index, true);
  }

  function stop() {
    audio.pause();
    try { audio.currentTime = 0; } catch (err) {}
    renderAll();
  }

  function switchToLibrary() {
    const tab = document.querySelector('.view-tab[data-view="library"]');
    if (tab) tab.click();
  }

  // 点击事件
  document.getElementById('tapePrev').onclick = () => step(-1);
  document.getElementById('tapeNext').onclick = () => step(1);
  document.getElementById('tapePrev2').onclick = () => step(-1);
  document.getElementById('tapeNext2').onclick = () => step(1);
  document.getElementById('tapeLoad').onclick = () => load();
  document.getElementById('tapeClose').onclick = () => switchToLibrary();
  document.getElementById('tapeDownload').onclick = () => {
    const t = tracks()[index];
    if (t) downloadTrack(t);
  };

  // 收录机机械按键
  document.getElementById('recLoad').onclick = () => { sfxClick(); load(); };
  document.getElementById('recPlay').onclick = () => {
    sfxClick();
    if (loadedIndex < 0) { load(); return; }
    if (isPlaying()) audio.pause();
    else audio.play();
  };
  document.getElementById('recStop').onclick = () => { sfxClick(); stop(); };
  document.getElementById('recPrev').onclick = () => step(-1);
  document.getElementById('recNext').onclick = () => step(1);
  document.getElementById('recEject').onclick = () => {
    sfxClick();
    if (loadedIndex < 0) return;
    sfxEject();
    recCassette.classList.remove('inserting');
    recCassette.classList.add('ejecting');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      audio.pause();
      loadedIndex = -1;
      recCassette.classList.remove('ejecting');
      renderAll();
    }, 280);
  };

  // 音效开关（顶部绿框 + 底部小钮同步）
  const sfxBtn = document.getElementById('sfxToggle');
  const sfxTop = document.getElementById('sfxTop');
  function refreshSfxBtn() {
    if (sfxBtn) {
      sfxBtn.textContent = sfxMuted ? '🔇' : '🔊';
      sfxBtn.classList.toggle('muted', sfxMuted);
    }
    if (sfxTop) {
      sfxTop.textContent = sfxMuted ? 'SFX: OFF' : 'SFX: ON';
      sfxTop.classList.toggle('off', sfxMuted);
    }
  }
  function toggleSfx() {
    sfxMuted = !sfxMuted;
    localStorage.setItem('ldk_sfx_muted', sfxMuted ? '1' : '0');
    refreshSfxBtn();
    if (!sfxMuted) sfxClick();
  }
  if (sfxBtn) sfxBtn.onclick = toggleSfx;
  if (sfxTop) sfxTop.onclick = toggleSfx;
  refreshSfxBtn();

  // 排序切换（A-Z / 类型 / 标签）
  document.querySelectorAll('.tf-chip').forEach(chip => {
    chip.onclick = () => {
      sortMode = chip.dataset.mode || 'AZ';
      document.querySelectorAll('.tf-chip').forEach(c => c.classList.toggle('active', c === chip));
      sfxClick();
      index = 0;
      loadedIndex = -1;
      audio.pause();
      renderAll();
    };
  });
  recBar.onclick = e => {
    if (!audio.duration) return;
    const rect = recBar.getBoundingClientRect();
    audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
  };
  recCassette.onclick = () => {
    if (loadedIndex < 0) { load(); return; }
    if (isPlaying()) audio.pause(); else audio.play();
  };

  // 从盒子里把磁带拖到播放器上装入
  const deckEl = document.getElementById('tapeDeck');
  deckEl.addEventListener('dragover', e => {
    if (dragIndex < 0) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    deckEl.classList.add('drop-target');
  });
  deckEl.addEventListener('dragleave', e => {
    if (!deckEl.contains(e.relatedTarget)) deckEl.classList.remove('drop-target');
  });
  deckEl.addEventListener('drop', e => {
    e.preventDefault();
    deckEl.classList.remove('drop-target');
    let i = dragIndex;
    const raw = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
    if (raw !== '' && !isNaN(parseInt(raw, 10))) i = parseInt(raw, 10);
    if (i < 0 || i >= tracks().length) return;
    select(i);
    load();
    deckEl.classList.add('just-loaded');
    setTimeout(() => deckEl.classList.remove('just-loaded'), 520);
  });

  ['play', 'pause', 'ended'].forEach(ev => {
    audio.addEventListener(ev, () => { renderDeck(); renderData(); renderPreview(); });
  });
  audio.addEventListener('timeupdate', updateLCD);
  audio.addEventListener('loadedmetadata', updateLCD);

  // 键盘：方向键翻选、空格播放/暂停、Esc 退出
  document.addEventListener('keydown', e => {
    if (!view.classList.contains('active')) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); step(-1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); step(1); }
    else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); document.getElementById('recPlay').click(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); switchToLibrary(); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); load(); }
  }, true);

  window.__tapeRefresh = () => {
    if (index >= tracks().length) index = 0;
    renderAll();
  };

  renderAll();
})();

// ===== 15. 编曲库 · 思维导图（docx 分类体系，纯节点） =====
(function initMindMap() {
  const host = document.getElementById('mindMap');
  if (!host) return;

  const CATS = ['风格', '场景', '情绪', '地理', '功能', '季节', '实验'];
  const expanded = new Set(['风格', '情绪']);

  function renderMap() {
    host.innerHTML = `
      <div class="mm-root">
        <span class="mm-root-label">📚 编曲库</span>
        <span class="mm-root-sub">${musicLibrary.length} 首 · ${CATS.length} 类</span>
      </div>
      <div class="mm-branch-wrap">
        ${CATS.map(cat => {
          const open = expanded.has(cat);
          const items = SUBCATEGORIES[cat] || [];
          const active = state.activeCat === cat;
          return `<div class="mm-branch ${open ? 'open' : ''} ${active ? 'active' : ''}">
            <div class="mm-node" data-cat="${cat}">
              <span class="mm-caret">${open ? '−' : '+'}</span>
              <span class="mm-ico">${getCatIcon(cat)}</span>
              <span class="mm-name">${cat}</span>
              <span class="mm-count">${items.length}</span>
            </div>
            <div class="mm-leaves">
              ${items.map(s => `<span class="mm-leaf ${active && state.activeSub === s ? 'active' : ''}" data-cat="${cat}" data-sub="${escapeHTML(s)}">${escapeHTML(s)}</span>`).join('')}
            </div>
          </div>`;
        }).join('')}
        <div class="mm-branch ${state.activeCat === '全部' ? 'active' : ''}">
          <div class="mm-node" data-cat="全部">
            <span class="mm-caret"></span>
            <span class="mm-ico">🌟</span>
            <span class="mm-name">全部作品</span>
            <span class="mm-count">${musicLibrary.length}</span>
          </div>
        </div>
      </div>`;
  }

  host.addEventListener('click', e => {
    const leaf = e.target.closest('.mm-leaf');
    if (leaf) {
      state.activeCat = leaf.dataset.cat;
      state.activeSub = leaf.dataset.sub;
      renderMap();
      render();
      return;
    }
    const node = e.target.closest('.mm-node');
    if (!node) return;
    const cat = node.dataset.cat;
    if (cat === '全部') {
      state.activeCat = '全部';
      state.activeSub = null;
    } else if (state.activeCat === cat && expanded.has(cat)) {
      expanded.delete(cat);
    } else {
      expanded.add(cat);
      state.activeCat = cat;
      state.activeSub = null;
    }
    renderMap();
    render();
  });

  renderMap();
  window.__mindMapRefresh = renderMap;
})();



