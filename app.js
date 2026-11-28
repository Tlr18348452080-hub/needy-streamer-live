/* =========================================================
 *  NEEDY STREAMER LIVE · app.js
 *  像素直播画面重演引擎
 * ========================================================= */
(function () {
  'use strict';

  /* =========================================================
   * 0. 小工具
   * ========================================================= */
  const $ = (s, r) => (r || document).querySelector(s);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pick = a => a[(Math.random() * a.length) | 0];
  const pad2 = n => (n < 10 ? '0' : '') + n;

  const clock = sec => {
    sec = Math.max(0, Math.floor(sec));
    const h = (sec / 3600) | 0, m = ((sec % 3600) / 60) | 0, s = sec % 60;
    return (h ? h + ':' + pad2(m) : pad2(m)) + ':' + pad2(s);
  };
  const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = s => String(s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '"', "'": '&#39;' }[c]
  ));

  const NAME_COLORS = ['#8fd8ff', '#ffd166', '#b9a7ff', '#7cf5c4', '#ff9ec4',
                       '#b6e86a', '#ffb08a', '#9ec9ff', '#f79ce0'];
  const nameColor = n => {
    let h = 0;
    for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    return NAME_COLORS[h % NAME_COLORS.length];
  };

  /* =========================================================
   * 1. 像素角色（Canvas 64×64 → 放大 4×）
   * ========================================================= */
  const Char = (function () {
    const PX = 64, ZOOM = 4;

    const cv = $('#uiChar');
    cv.width = cv.height = PX * ZOOM;
    const out = cv.getContext('2d');
    out.imageSmoothingEnabled = false;

    const tmp = document.createElement('canvas');
    tmp.width = tmp.height = PX;
    const c = tmp.getContext('2d');

    const BASE = {
      hair: '#ffd9ec', hairDark: '#e5a3c8', skin: '#ffe7d8', line: '#3d2840',
      cloth: '#241a35', clothLight: '#4a3568', accent: '#ff3d8b', eye: '#7a4bd6',
      blush: '#ff9dc4', tear: '#8fd8ff', mouth: '#7a2f52', tongue: '#ff7aa8'
    };
    let L = Object.assign({}, BASE);

    /* --- 画笔 --- */
    const E = (x, y, rx, ry, col) => {
      c.fillStyle = col;
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.2832); c.fill();
    };
    const RC = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const A = (x, y, r, a0, a1, col, w) => {
      c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke();
    };

    /* --- 部件 --- */
    function backHair() { E(32, 33, 19, 21, L.hairDark); }

    function sideHair() {
      E(14, 34, 5.2, 13.5, L.hair);
      E(50, 34, 5.2, 13.5, L.hair);
    }

    function body() {
      RC(29, 33, 6, 9, L.skin);              // 脖子
      c.fillStyle = L.cloth;                 // 衣服
      c.beginPath();
      c.moveTo(14, 64); c.lineTo(20, 48);
      c.quadraticCurveTo(32, 42, 44, 48);
      c.lineTo(50, 64); c.closePath(); c.fill();
      c.fillStyle = L.clothLight;            // 领口
      c.beginPath();
      c.moveTo(25, 46); c.lineTo(32, 55); c.lineTo(39, 46);
      c.quadraticCurveTo(32, 50, 25, 46);
      c.closePath(); c.fill();
      E(32, 51, 3.2, 2.4, L.accent);         // 蝴蝶结
    }

    function faceBase() {
      E(32, 26, 13, 14, L.skin);
      E(19.5, 27, 2.6, 3.6, L.skin);
      E(44.5, 27, 2.6, 3.6, L.skin);
    }

    function hairFront() {
      c.fillStyle = L.hair;
      c.beginPath();
      c.moveTo(18.5, 29);
      c.quadraticCurveTo(16.5, 9.5, 32, 9.5);
      c.quadraticCurveTo(47.5, 9.5, 45.5, 29);
      c.quadraticCurveTo(43.5, 20, 38.5, 22.5);
      c.quadraticCurveTo(35, 17, 30, 22.5);
      c.quadraticCurveTo(24, 19, 18.5, 29);
      c.closePath(); c.fill();
      // 呆毛
      c.strokeStyle = L.hair; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(32, 11);
      c.quadraticCurveTo(34, 4, 39, 5.5); c.stroke();
    }

    /* --- 眼睛 --- */
    function eye(cx, cy, kind, side) {
      const W = L.line, EY = L.eye;
      if (kind === 'wink') kind = side < 0 ? 'happy' : 'closed';

      if (kind === 'happy') {
        A(cx, cy + 1.6, 3.4, Math.PI * 1.08, Math.PI * 1.92, W, 1.6);
        return;
      }
      if (kind === 'closed') {
        c.strokeStyle = W; c.lineWidth = 1.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx - 3.2, cy); c.lineTo(cx + 3.2, cy); c.stroke();
        return;
      }
      if (kind === 'dead') {
        c.strokeStyle = W; c.lineWidth = 1.4; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx - 2.6, cy - 2.6); c.lineTo(cx + 2.6, cy + 2.6);
        c.moveTo(cx + 2.6, cy - 2.6); c.lineTo(cx - 2.6, cy + 2.6);
        c.stroke();
        return;
      }
      if (kind === 'angry') {
        c.strokeStyle = W; c.lineWidth = 1.9; c.lineCap = 'round';
        c.beginPath();
        if (side < 0) { c.moveTo(cx - 3, cy - 2); c.lineTo(cx + 3, cy + 1); }
        else { c.moveTo(cx + 3, cy - 2); c.lineTo(cx - 3, cy + 1); }
        c.stroke();
        c.lineWidth = 1.5;
        c.beginPath();
        if (side < 0) { c.moveTo(cx - 3.6, cy - 5.6); c.lineTo(cx + 2.4, cy - 3.2); }
        else { c.moveTo(cx + 3.6, cy - 5.6); c.lineTo(cx - 2.4, cy - 3.2); }
        c.stroke();
        return;
      }
      if (kind === 'glare') {
        E(cx, cy + 0.8, 3.1, 3.5, '#ffffff');
        E(cx, cy + 1.4, 2.1, 2.2, EY);
        RC(cx - 3.6, cy - 4, 7.2, 4.4, L.skin);
        c.strokeStyle = W; c.lineWidth = 1.5; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx - 3.4, cy - 1.3); c.lineTo(cx + 3.4, cy - 1.3);
        c.stroke();
        return;
      }
      if (kind === 'surprise') {
        E(cx, cy, 3.2, 3.9, '#ffffff');
        E(cx, cy, 1.5, 1.8, EY);
        return;
      }
      if (kind === 'heart') {
        c.fillStyle = L.accent;
        c.beginPath();
        c.moveTo(cx, cy + 3.4);
        c.bezierCurveTo(cx - 5, cy - 1, cx - 2.6, cy - 4.6, cx, cy - 1.4);
        c.bezierCurveTo(cx + 2.6, cy - 4.6, cx + 5, cy - 1, cx, cy + 3.4);
        c.fill();
        return;
      }
      // normal
      E(cx, cy, 3.1, 3.7, '#ffffff');
      E(cx, cy + 0.3, 2.2, 2.9, EY);
      E(cx - 1.1, cy - 1.4, 0.9, 1.1, '#ffffff');
    }

    /* --- 嘴 --- */
    function mouth(cx, cy, kind) {
      const W = L.line, M = L.mouth;
      c.lineCap = 'round';
      switch (kind) {
        case 'grin':
          c.fillStyle = M;
          c.beginPath(); c.ellipse(cx, cy - 0.4, 4.4, 2.8, 0, 0, Math.PI); c.fill();
          break;
        case 'open':
          E(cx, cy, 2.6, 3.2, M);
          E(cx, cy + 1.4, 1.6, 1.4, L.tongue);
          break;
        case 'flat':
          c.strokeStyle = W; c.lineWidth = 1.4;
          c.beginPath(); c.moveTo(cx - 2.6, cy); c.lineTo(cx + 2.6, cy); c.stroke();
          break;
        case 'frown':
          A(cx, cy + 2, 3, Math.PI * 1.15, Math.PI * 1.85, W, 1.4);
          break;
        case 'wavy':
          c.strokeStyle = W; c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(cx - 3.4, cy);
          c.quadraticCurveTo(cx - 1.7, cy - 2.4, cx, cy);
          c.quadraticCurveTo(cx + 1.7, cy + 2.4, cx + 3.4, cy);
          c.stroke();
          break;
        case 'cat':
          c.strokeStyle = W; c.lineWidth = 1.3;
          c.beginPath(); c.arc(cx - 1.5, cy + 0.6, 1.6, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
          c.beginPath(); c.arc(cx + 1.5, cy + 0.6, 1.6, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
          break;
        case 'smirk':
          c.strokeStyle = W; c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(cx - 2.4, cy + 0.8);
          c.quadraticCurveTo(cx + 0.5, cy + 2.4, cx + 2.8, cy - 1.4);
          c.stroke();
          break;
        default: // smile
          A(cx, cy - 1, 3.2, Math.PI * 0.15, Math.PI * 0.85, W, 1.4);
      }
    }

    /* --- 装饰特效 --- */
    function star(x, y) {
      c.fillStyle = '#ffe9a8';
      c.beginPath();
      c.moveTo(x, y - 4); c.lineTo(x + 1.2, y - 1.2); c.lineTo(x + 4, y);
      c.lineTo(x + 1.2, y + 1.2); c.lineTo(x, y + 4); c.lineTo(x - 1.2, y + 1.2);
      c.lineTo(x - 4, y); c.lineTo(x - 1.2, y - 1.2);
      c.closePath(); c.fill();
    }

    function features(f) {
      const ey = 27;
      eye(26, ey, f.eyes, -1);
      eye(38, ey, f.eyes, 1);

      if (f.blush) { E(23.5, 32, 3.4, 2, L.blush); E(40.5, 32, 3.4, 2, L.blush); }
      mouth(32, 36.5, f.mouth);

      if (f.tears) { E(22.5, 32.5, 1.2, 2, L.tear); E(41.5, 32.5, 1.2, 2, L.tear); }
      if (f.sweat) E(47.5, 15, 1.7, 2.4, L.tear);
      if (f.anger) {
        c.strokeStyle = '#ff4d6a'; c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(44, 12); c.lineTo(48.5, 12);
        c.moveTo(44, 15); c.lineTo(48.5, 15);
        c.moveTo(45.2, 9.5); c.lineTo(45.2, 17.5);
        c.moveTo(47.3, 9.5); c.lineTo(47.3, 17.5);
        c.stroke();
      }
      if (f.sparkle) { star(12, 20); star(52, 17); star(46, 41); }
    }

    /* --- 二值化 + 放大（真像素味） --- */
    function flush() {
      const img = c.getImageData(0, 0, PX, PX);
      const d = img.data;
      for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 105 ? 255 : 0;
      c.putImageData(img, 0, 0);
      out.clearRect(0, 0, PX * ZOOM, PX * ZOOM);
      out.drawImage(tmp, 0, 0, PX * ZOOM, PX * ZOOM);
    }

    /* --- 表情预设 --- */
    const PRESET = {
      normal:   { eyes: 'normal',   mouth: 'smile' },
      smile:    { eyes: 'happy',    mouth: 'smile',  blush: 1 },
      laugh:    { eyes: 'happy',    mouth: 'grin',   blush: 1 },
      surprise: { eyes: 'surprise', mouth: 'open' },
      panic:    { eyes: 'surprise', mouth: 'wavy',   sweat: 1 },
      angry:    { eyes: 'angry',    mouth: 'frown',  anger: 1 },
      sad:      { eyes: 'cry',      mouth: 'frown',  tears: 1 },
      cry:      { eyes: 'closed',   mouth: 'wavy',   tears: 1 },
      love:     { eyes: 'heart',    mouth: 'smile',  blush: 1 },
      wink:     { eyes: 'wink',     mouth: 'smirk',  blush: 1 },
      dead:     { eyes: 'dead',     mouth: 'flat' },
      thinking: { eyes: 'glare',    mouth: 'flat' },
      smug:     { eyes: 'glare',    mouth: 'smirk' },
      sparkle:  { eyes: 'happy',    mouth: 'grin',   blush: 1, sparkle: 1 },
      scared:   { eyes: 'surprise', mouth: 'open',   sweat: 1, tears: 1 },
      serious:  { eyes: 'normal',   mouth: 'flat' }
    };

    function resolve(face) {
      if (!face) return Object.assign({}, PRESET.normal);
      if (typeof face === 'string') return Object.assign({}, PRESET[face] || PRESET.normal);
      return Object.assign({}, PRESET.normal, face);
    }

    let cacheKey = '';
    function render(face, look) {
      const f = resolve(face);
      if (look) L = Object.assign({}, BASE, look);
      const key = JSON.stringify(f) + '|' + JSON.stringify(L);
      if (key === cacheKey) return;
      cacheKey = key;

      c.clearRect(0, 0, PX, PX);
      backHair();
      body();
      faceBase();
      hairFront();
      sideHair();
      features(f);
      flush();
    }

    return { render, resolve, PRESET };
  })();

  /* =========================================================
   * 1.5 真实立绘（从游戏本体提取的帧动画）
   *  素材清单在 assets.js（window.STREAM_ASSETS）里：
   *    faces[表情] → 动画名，backgrounds[名字] → 背景图
   *  改那个文件就能换表情映射 / 换背景，这里不用动。
   *  没有 assets.js 时整体停用，自动回退到上面的手绘 Char。
   * ========================================================= */
  const RealChar = (function () {
    const A = window.STREAM_ASSETS;
    const imgEl = $('#uiCharImg');
    const bgEl = $('.stage-bg');
    const cvEl = $('#uiChar');
    if (!A || !imgEl || !bgEl) return { on: false, setFace() {}, setBg() {}, setScene() {}, tick() {} };

    const FPS = A.animFps || 6;   // 每秒切几帧
    const cache = {};             // 动画名 → 已加载的 Image[]
    let curName = '', cur = null, idx = 0, acc = 0, lastTS = 0, holdLeft = 0;
    /* 按动画覆盖帧率（可选）：A.animFpsByName[name] */
    const fpsOf = n => Number(A.animFpsByName && A.animFpsByName[n]) || FPS;
    /* loop 动画「一轮播完后的停顿秒数」（可选）：A.animHold[name]；缺省 0 = 旧的连续循环 */
    const holdOf = n => Number(A.animHold && A.animHold[n]) || 0;

    const countOf = n => (A.anims && A.anims[n]) || 1;

    /* anims[动画名] 现在是“真实存在的帧编号数组”，缺帧也不会 404 */
    function frames(name) {
      if (cache[name]) return cache[name];
      const spec = (A.anims && A.anims[name]);
      let ids;
      if (Array.isArray(spec)) ids = spec;
      else { const n = spec || 1; ids = []; for (let i = 0; i < n; i++) ids.push(i); }
      const arr = ids.map(id => {
        const im = new Image();
        im.src = A.base + name + '/' + String(id).padStart(3, '0') + '.png';
        return im;
      });
      cache[name] = arr;
      return arr;
    }

    /* 换表情 → 换动画（表情名由 assets.js 的 faces 映射到真实动画目录）
       ★升级：faces[表情] 可以是字符串（旧格式），也可以是 { src, anim } 对象。
         src 支持素材动画名（cho/xxx）或导入贴图（nsimg:xxx，静态展示）。
         anim 为 CSS 动画 key（none/float/bounce/...），直接加类名到立绘 img。 */
    const STK = window.NS_STK || null;
    let curSig = '', curAnim = '';
    function setAnim(anim) {
      anim = anim || 'none';
      if (anim === curAnim) return;
      if (curAnim && curAnim !== 'none') imgEl.classList.remove('sa-' + curAnim);
      curAnim = anim;
      if (anim !== 'none') imgEl.classList.add('sa-' + anim);
    }
    function setFace(face) {
      const raw = A.faces && A.faces[face];
      const spec = STK ? STK.normFace(raw) : { src: (raw || ''), anim: 'none' };
      const src = spec.src;
      if (!src) return;
      const sig = src + '|' + (spec.anim || 'none');
      if (sig === curSig) return;
      curSig = sig;
      idx = 0; acc = 0; holdLeft = 0;   /* 换表情：从头播、停顿时长清零 */
      setAnim(spec.anim || 'none');
      if (STK && STK.isImported(src)) { /* 导入贴图当立绘：静态展示，不跑帧动画 */
        cur = null; curName = '';
        imgEl.src = STK.urlOf(src);
        return;
      }
      curName = src;
      cur = frames(src);
      if (cur[0]) imgEl.src = cur[0].src;
    }

    /* 换舞台背景（timeline 里加 {t,type:"bg",bg:"horror"} 即可切换） */
    function setBg(name) {
      const rel = (A.backgrounds && A.backgrounds[name]) ||
                  (A.backgrounds && A.backgrounds[A.bgDefault]);
      if (!rel) return;
      bgEl.style.background = '#fff8ff center/100% 100% no-repeat url("' + A.base + rel + '")';
    }

    /* ③ 全屏演出：把一张「全屏不透明帧」（FULL 集合里的动画名）铺满舞台背景
       timeline 里加 { t, type:"scene", scene:"cho/xxx" } 即可；下一条 bg 事件恢复背景。
       只作用于 .stage-bg，绝不接进 faces —— 安全底线不动。 */
    function setScene(name) {
      if (!name) return false;
      bgEl.style.background = '#fff8ff center/100% 100% no-repeat url("' + A.base + name + '/000.png")';
      return true;
    }

    /* 按 FPS 逐帧播放；暂停时定格；配了 animHold 的动画「播完一轮 → 停一会儿」再从头播 */
    function tick(ts, playing) {
      if (!cur || cur.length < 2 || !playing) { lastTS = ts; return; }
      if (!lastTS) { lastTS = ts; return; }
      let dt = (ts - lastTS) / 1000;
      lastTS = ts;
      if (dt > 0.5) dt = 0.5;                        /* 切后台/卡顿回来别一口气补完所有帧 */
      if (holdLeft > 0) { holdLeft -= dt; return; }  /* 停顿期：定格在首帧 */
      acc += dt;
      const step = 1 / fpsOf(curName);
      let guard = 0;
      while (acc >= step && guard++ < 8) {
        acc -= step;
        idx++;
        if (idx >= cur.length) {
          idx = 0;                                   /* 回到首帧（基础姿态）再停 */
          const h = holdOf(curName);
          if (h > 0) { holdLeft = h; acc = 0; break; }
        }
      }
      const im = cur[idx];
      if (im && imgEl.getAttribute('src') !== im.getAttribute('src')) imgEl.src = im.src;
    }

    // 启用真素材：隐藏手绘 canvas，显示立绘层
    if (cvEl) cvEl.style.display = 'none';
    imgEl.style.display = 'block';   // ← 必须显式打开：CSS 里 #uiCharImg 默认 none
    if (A.faces) Object.keys(A.faces).forEach(function (f) {   // 预热素材表情帧（导入贴图按需加载）
      const s = STK ? STK.normFace(A.faces[f]).src : A.faces[f];
      if (s && !(STK && STK.isImported(s))) frames(s);
    });

    return { on: true, setFace, setBg, setScene, tick };
  })();

  /* =========================================================
   * 2. 剧本 & 状态
   * ========================================================= */
  const Script = {
    data: { meta: {}, pools: {}, users: [], timeline: [] },
    timeline: [],
    duration: 0,
    load(d) {
      d = d || {};
      this.data = {
        meta: d.meta || {},
        pools: d.pools || {},
        users: (d.users && d.users.length) ? d.users : ['名無し'],
        timeline: d.timeline || []
      };
      const tl = this.data.timeline.slice();
      tl.sort((a, b) => (a.t || 0) - (b.t || 0));
      this.timeline = tl;
      const last = tl.length ? (tl[tl.length - 1].t || 0) : 0;
      this.duration = +this.data.meta.duration || (last + 6);
    }
  };

  const S = {
    t: 0,
    playing: false,
    speed: 1,
    cursor: 0,
    ended: false,
    chatCount: 0,
    face: 'normal',
    speechUntil: -1,
    bursts: [],
    viewers: 0, viewersTo: 0,
    likes: 0, likesTo: 0,
    money: 0,
    mood: 50, moodTo: 50,
    stress: 20, stressTo: 20
  };

  /* =========================================================
   * 3. DOM
   * ========================================================= */
  const DOM = {
    stream: $('#stream'),
    time: $('#uiTime'),
    title: $('#uiTitle'),
    viewers: $('#uiViewers'),
    likes: $('#uiLikes'),
    money: $('#uiMoney'),
    mood: $('#uiMood'),
    stress: $('#uiStress'),
    chat: $('#uiChat'),
    chatCount: $('#uiChatCount'),
    speech: $('#uiSpeech'),
    nameTag: $('#uiNameTag'),
    fx: $('#uiFx'),
    bg: $('.stage-bg'),
    scBanner: $('#uiScBanner'),
    result: $('#uiResult'),
    resultBody: $('#uiResultBody'),
    play: $('#btnPlay'),
    reset: $('#btnReset'),
    scrub: $('#scrub'),
    tc: $('#tc'),
    editor: $('#editor'),
    ta: $('#taJson'),
    editorMsg: $('#editorMsg'),
    file: $('#fileJson'),
    speeds: $('#speeds')
  };

  /* =========================================================
   * 4. 小音效（默认关闭）
   * ========================================================= */
  const Sfx = (function () {
    let ctx = null;
    function beep(freq, dur, type, gain) {
      try {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'square';
        o.frequency.value = freq;
        g.gain.value = gain == null ? 0.05 : gain;
        o.connect(g); g.connect(ctx.destination);
        const now = ctx.currentTime;
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.start(now); o.stop(now + dur);
      } catch (e) { /* 忽略 */ }
    }
    return {
      comment() { if (Sfx.on) beep(880, 0.04, 'square', 0.02); },
      sc() { if (Sfx.on) { beep(1046, 0.12, 'triangle', 0.06); setTimeout(() => beep(1568, 0.18, 'triangle', 0.06), 90); } },
      on: false,
      toggle() { Sfx.on = !Sfx.on; return Sfx.on; }
    };
  })();

  /* =========================================================
   * 5. 事件应用
   * ========================================================= */
  /* --- 5.0 录制画面：双轨（canvas 竖屏合成 / getDisplayMedia 屏幕录制） ---
   *  轨 A（优先）「合成录制」：把 顶栏 + 背景 + 立绘 + 名字牌 + 对话框 + 评论区
   *        合成到一张 720×1280（9:16）的离屏 canvas，再用 canvas.captureStream(60) 录，
   *        录出来就是短视频平台能直接用的竖屏比例。
   *        ⚠ 旧版只画了舞台那 5 层，评论区整个没画 → 录出来「只有本体、评论全掉」。
   *        现在 #uiChat 会合成成"下 1/3 字幕带"，见 drawSubtitleBand()；7 起整体躲进平台安全区（SAFE_T/B/R）。
   *  轨 B（兜底）「屏幕录制」：若浏览器不支持 canvas 录制，则退回 getDisplayMedia。
   *  两者都不可用时才禁用按钮。停止后自动下载 .webm。
   *  注：file:// 下画布可能被浏览器安全策略污染，推荐用 http(s) 打开。 */
  const Rec = (function () {
    const btn = $('#btnRec');
    const btnX = $('#btnRecExport');
    const msg = $('#recMsg');
    if (!btn) return { toggle() {} };

    function say(t, cls) { if (msg) { msg.textContent = t; msg.className = cls || ''; } }

    const hasRec = !!window.MediaRecorder;
    const canCanvas = hasRec && typeof document.createElement('canvas').captureStream === 'function';
    const canScreen = hasRec && !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    if (!canCanvas && !canScreen) {
      btn.disabled = true; btn.title = '当前浏览器不支持录制';
      if (btnX) { btnX.disabled = true; btnX.title = '当前浏览器不支持录制'; }
      say('当前浏览器不支持录制（需要 MediaRecorder）', 'err');
      return { toggle() {} };
    }

    let rec = null, stream = null, chunks = [], t0 = 0, timer = null, mode = '';
    let hookStartedAt = 0;
    /* ⏩ 一键导出：auto=正在自动导出；autoWatch=结束轮询；autoDeadline=超时兜底 */
    let auto = false, autoTimer = 0, autoWatch = 0, autoDeadline = 0;
    let cc = null, cctx = null, raf = 0, bgImg = null, bgUrl = '', bgWash = null;

    /* ② 短视频优化：mp4(H.264) 优先 —— B站等平台只吃 mp4；设备不支持时自动回退 webm */
    const REC_BPS = 12e6;              /* 视频码率 6Mbps -> 12Mbps */
    /* ④ 音频提质：不设 audioBitsPerSecond 时 WebView 只给 ~64-96kbps，听感就是「闷/糊/齿音丢」。
       256k 对 AAC-LC / Opus 都接近透明。 */
    const REC_ABPS = 256e3;
    const REC_MP4_BLOCKED = (function () {
      try { return localStorage.getItem('ns_rec_nomp4') === '1'; } catch (e) { return false; }
    })();
    function mime(wantAudio) {
      const mp4 = wantAudio
        ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4']
        : ['video/mp4;codecs=avc1.42E01E', 'video/mp4'];
      const webm = wantAudio
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const c = REC_MP4_BLOCKED ? webm : mp4.concat(webm);
      for (let i = 0; i < c.length; i++) {
        if (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(c[i])) return c[i];
      }
      return '';
    }
    function visible(el) { return el && getComputedStyle(el).display !== 'none'; }

    /* ---------- 轨 A：竖屏舞台合成（9:16，短视频直接能发） ---------- */
    const CW = 720, CH = 1280;              /* 720x1280 = 9:16 竖屏（短视频平台唯一推荐比例） */
    /* ---------- 7 竖屏安全区（"录了却被平台 UI 盖掉" = 没录） ----------
     * 竖屏播放时平台会往画面上面叠自己的东西：
     *   底部 约 10%   文案 / @账号 / 音乐条 / 进度条
     *   右侧 约 13%   头像 + 点赞 + 评论 + 分享 竖排按钮列
     *   顶部 约 5%    状态栏留白
     * 于是所有"必须被看到"的文字都塞进 SAFE_* 框里，边角留给平台。 */
    const SAFE_T = 60;                      /* 顶部安全区高度 */
    const SAFE_B = Math.round(CH * 0.10);   /* 底部安全区高度 = 128 */
    const SAFE_R = 96;                      /* 右侧安全区宽度（竖向按钮列） */
    const PAD = 24;                         /* 内容左右边距 */
    const HEAD_Y = SAFE_T + 12;             /* 顶栏基线 y = 72 */
    const TITLE_Y = HEAD_Y + 40;            /* 标题基线 y = 112 */
    const STAGE_W = CW - PAD * 2;           /* 672 */
    const STAGE_H = Math.round(STAGE_W / (348 / 227)); /* 438，锁死舞台原始比例 348x227 */
    const STAGE_Y = TITLE_Y + 44;           /* 舞台卡顶部 y = 156 */
    /* ---------- 下 1/3 字幕安全区 ----------
     * 录屏二创没有真人脸，画面里唯一能当"主画面"看的就是文字。
     * 所以把评论区整块改成一条字幕带，压在下 1/3（0.62 起，比 1/3 略高，给最新几条留位），
     * 并且整体躲进 SAFE_B / SAFE_R —— 发到抖音 / B站 不会被平台 UI 压掉。 */
    const SUB_TOP = Math.round(CH * 0.62);  /* 字幕带顶部 y = 794 */
    const SUB_BOT = CH - SAFE_B - 16;       /* 字幕带底部 y = 1136（再往下是平台文案区） */
    const SUB_X = PAD;                      /* 字幕带左上角 x */
    const SUB_W = CW - PAD - SAFE_R;        /* 字幕带宽度 = 600（右侧 96px 让给按钮列） */
    const CHAT_FONT = '700 30px "DotGothic16","Noto Sans SC",sans-serif'; /* 30px 粗体，手机上才算"字幕" */
    const CHAT_LH = 44;                     /* 字幕行高 */
    const CHAT_MAXROWS = Math.min(5, Math.max(3, Math.floor((SUB_BOT - SUB_TOP - 20) / CHAT_LH))); /* 字幕最多 5 行 */
    const CHAT_INNER = SUB_W - 36;          /* 单行文本可用宽度 = 564 */

    function ensureCanvas() {
      if (!cc) {
        cc = document.createElement('canvas');
        cc.width = CW; cc.height = CH;
        cctx = cc.getContext('2d');
        cctx.imageSmoothingEnabled = false;
      }
      const bgEl = document.querySelector('.stage-bg');
      if (bgEl) {
        const raw = getComputedStyle(bgEl).backgroundImage || '';
        const m = raw.match(/url\(["']?(.*?)["']?\)/);
        const url = m && m[1];
        if (url && url !== 'none' && url !== bgUrl) {
          bgUrl = url;
          const im = new Image();
          im.onload = () => { bgImg = im; bgWash = null; };
          im.onerror = () => { bgImg = null; };
          im.src = url;
        }
      }
    }

    /* 背景 wash：舞台背景以 cover 铺满整张竖屏，再压低透明度当底纹（单独起一张离屏图，不每帧现算） */
    function rebuildWash() {
      if (!bgImg || !bgImg.complete || !bgImg.naturalWidth) { bgWash = null; return; }
      try {
        const w = document.createElement('canvas');
        w.width = CW; w.height = CH;
        const wc = w.getContext('2d');
        const s = Math.max(CW / bgImg.naturalWidth, CH / bgImg.naturalHeight);
        const dw = bgImg.naturalWidth * s, dh = bgImg.naturalHeight * s;
        wc.drawImage(bgImg, (CW - dw) / 2, (CH - dh) / 2, dw, dh);
        bgWash = w;
      } catch (e) { bgWash = null; }
    }

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function wrapText(ctx, text, maxW) {
      const out = [];
      let line = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; }
        else line += ch;
      }
      if (line) out.push(line);
      return out.length ? out : [''];
    }

    /* ---------- 文字宽度缓存（每帧要量几百个字符，缓存一下更稳） ---------- */
    const cwCache = new Map();
    function cw(ch, font) {
      const k = font + '\u0000' + ch;
      let v = cwCache.get(k);
      if (v === undefined) { cctx.font = font; v = cctx.measureText(ch).width; cwCache.set(k, v); }
      return v;
    }

    /* ---------- 顶栏：LIVE / 时间 / 标题 / 观众数 ---------- */
    function drawHeader() {
      cctx.textBaseline = 'middle';
      cctx.textAlign = 'left';
      cctx.fillStyle = '#ff3b6b';
      cctx.beginPath(); cctx.arc(PAD + 7, HEAD_Y, 7, 0, Math.PI * 2); cctx.fill();
      cctx.font = '600 20px "DotGothic16","Noto Sans SC",sans-serif';
      cctx.fillText('LIVE', PAD + 22, HEAD_Y);

      const tm = $('#uiTime'), vw = $('#uiViewers'), lk = $('#uiLikes');
      cctx.fillStyle = 'rgba(74,58,104,.78)';
      if (tm) cctx.fillText(tm.textContent || '', PAD + 78, HEAD_Y);

      cctx.textAlign = 'right';
      cctx.fillText('观众 ' + (vw ? vw.textContent : '0') + ' · 赞 ' + (lk ? lk.textContent : '0'), CW - PAD, HEAD_Y);
      cctx.textAlign = 'left';

      /* 标题（一行，超宽裁掉尾巴） */
      const tEl = $('#uiTitle');
      const title = tEl ? (tEl.textContent || '') : '';
      if (title) {
        cctx.font = '600 24px "DotGothic16","Noto Sans SC",sans-serif';
        cctx.fillStyle = '#4020c0';
        let s = title;
        while (s.length > 1 && cctx.measureText(s).width > CW - PAD * 2 - 40) s = s.slice(0, -1);
        if (s !== title) s += '…';
        cctx.textAlign = 'center';
        cctx.fillText(s, CW / 2, TITLE_Y);
        cctx.textAlign = 'left';
      }
    }

    /* ---------- 舞台卡：背景 + 立绘 + 名字牌 + 对话框（整体裁进圆角里） ---------- */
    function drawStageCard() {
      cctx.save();
      roundRect(cctx, PAD, STAGE_Y, STAGE_W, STAGE_H, 14);
      cctx.clip();

      cctx.fillStyle = '#fff8ff';
      cctx.fillRect(PAD, STAGE_Y, STAGE_W, STAGE_H);
      if (bgImg && bgImg.complete) { try { cctx.drawImage(bgImg, PAD, STAGE_Y, STAGE_W, STAGE_H); } catch (e) {} }

      const el = $('#uiCharImg');
      if (visible(el) && el.complete && el.naturalWidth) {
        try { cctx.drawImage(el, PAD, STAGE_Y, STAGE_W, STAGE_H); } catch (e) {}
      } else if (visible($('#uiChar'))) {
        const s = STAGE_H * 0.9;
        try { cctx.drawImage($('#uiChar'), PAD + (STAGE_W - s) / 2, STAGE_Y + STAGE_H - s, s, s); } catch (e) {}
      }

      drawNameTag();
      drawSpeech();
      cctx.restore();

      roundRect(cctx, PAD, STAGE_Y, STAGE_W, STAGE_H, 14);
      cctx.strokeStyle = 'rgba(160,130,220,.55)'; cctx.lineWidth = 3; cctx.stroke();
    }

    function drawNameTag() {
      const nt = $('#uiNameTag');
      if (!nt || !nt.textContent) return;
      cctx.font = '600 20px "DotGothic16","Noto Sans SC",sans-serif';
      cctx.textBaseline = 'middle';
      const tw = cctx.measureText(nt.textContent).width;
      const x = PAD + 16, y = STAGE_Y + 14;
      cctx.fillStyle = 'rgba(255,255,255,.86)';
      roundRect(cctx, x, y, tw + 26, 34, 8); cctx.fill();
      cctx.strokeStyle = '#cbb2ea'; cctx.lineWidth = 3; cctx.stroke();
      cctx.fillStyle = '#4020c0';
      cctx.fillText(nt.textContent, x + 13, y + 17);
    }

    function drawSpeech() {
      const sp = $('#uiSpeech');
      if (!sp || !sp.classList.contains('show')) return;
      const span = sp.querySelector('span');
      const txt = span ? span.textContent : '';
      if (!txt) return;
      cctx.font = '600 24px "DotGothic16","Noto Sans SC",sans-serif';
      cctx.textBaseline = 'middle';
      const lines = wrapText(cctx, txt, STAGE_W - 72);
      let maxLine = 0;
      lines.forEach(w => { maxLine = Math.max(maxLine, cctx.measureText(w).width); });
      const bw = Math.min(STAGE_W - 40, maxLine + 48), bh = lines.length * 32 + 28;
      const bx = PAD + (STAGE_W - bw) / 2, by = STAGE_Y + STAGE_H - bh - 18;
      cctx.fillStyle = 'rgba(84,60,180,.95)';
      roundRect(cctx, bx, by, bw, bh, 12); cctx.fill();
      cctx.strokeStyle = '#6a4fd0'; cctx.lineWidth = 4; cctx.stroke();
      cctx.fillStyle = '#fff';
      lines.forEach((w, i) => cctx.fillText(w, bx + 24, by + 26 + i * 32));
    }

    /* ---------- 评论区：富文本自动折行 ----------
     * 传进来的是 [{t:文本, c:颜色, b:粗}] 片段数组，按宽度逐字折行，
     * 返回「每行的片段数组」。 */
    function flowSegs(segs, maxW) {
      cctx.font = CHAT_FONT;
      const rows = [[]];
      let w = 0;
      for (let s = 0; s < segs.length; s++) {
        const sg = segs[s];
        const cs = String(sg.t == null ? '' : sg.t);
        for (let i = 0; i < cs.length; i++) {
          const ch = cs[i];
          const cwd = cw(ch, CHAT_FONT);
          let cur = rows[rows.length - 1];
          if (w + cwd > maxW && cur.length) { rows.push([]); cur = rows[rows.length - 1]; w = 0; }
          const last = cur[cur.length - 1];
          if (last && last.c === sg.c && last.b === sg.b && last.br === sg.br) last.t += ch;
          else cur.push({ t: ch, c: sg.c, b: sg.b, br: sg.br });
          w += cwd;
        }
        if (sg.br) { rows.push([]); w = 0; }
      }
      return rows;
    }

    /* 字幕带是深底白字：评论名颜色取自聊天栏（深色主题里偏亮），但仍有偏暗的，
       直接搬到深底上会糊成一团 -> 往白色方向混，保证可读（旧版是反过来"亮底压暗"）。 */
    function inkify(c) {
      const m = /^\s*#([0-9a-f]{6})\s*$/i.exec(String(c || ''));
      if (!m) return c || '#7fd0ff';
      const r = parseInt(m[1].slice(0, 2), 16), g = parseInt(m[1].slice(2, 4), 16), b = parseInt(m[1].slice(4, 6), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (lum >= 0.62) return c;
      const t = Math.min(1, (0.62 - lum) / 0.62);
      const mx = v => Math.round(v + (255 - v) * t), h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
      return '#' + h(mx(r)) + h(mx(g)) + h(mx(b));
    }
    /* 把一条 DOM 评论翻译成「行 + 颜色」 */
    function chatRows(el) {
      if (!el || el.nodeType !== 1 || !el.textContent) return null;

      if (el.classList.contains('cmt-sc')) {                    /* 醒目留言 */
        const top = el.querySelector('.sc-top b');
        const money = el.querySelector('.sc-money');
        const body = el.querySelector('.sc-body');
        const rows = flowSegs([
          { t: (top ? top.textContent : '') + ' ', c: '#ffd24a', b: 1 },
          { t: money ? money.textContent : '', c: '#ffb057' }
        ], CHAT_INNER).concat(
          flowSegs([{ t: body ? body.textContent : '', c: '#ffe9b0' }], CHAT_INNER));
        return { kind: 'sc', rows: rows };
      }

      if (el.classList.contains('cmt-sys')) {                   /* 系统消息 */
        return { kind: 'sys', rows: flowSegs([{ t: '⚙ ' + el.textContent, c: '#c3b6ff' }], CHAT_INNER) };
      }

      const b = el.querySelector('b');                          /* 普通评论 */
      const name = b ? b.textContent : '';
      const rest = el.textContent.slice(name.length);
      const col = inkify((b && b.style && b.style.color) || '#7fd0ff');
      return { kind: 'cmt', rows: flowSegs([{ t: name, c: col }, { t: rest, c: '#f3eeff' }], CHAT_INNER) };
    }

    function paintRows(rows, x, yTop, kind) {
      if (kind === 'sc') {
        cctx.fillStyle = 'rgba(255,190,60,.30)';
        roundRect(cctx, SUB_X + 4, yTop - 6, SUB_W - 8, rows.length * CHAT_LH + 10, 10);
        cctx.fill();
      }
      for (let i = 0; i < rows.length; i++) {
        let x0 = x;
        const cy = yTop + i * CHAT_LH + CHAT_LH / 2;
        const segs = rows[i];
        for (let s = 0; s < segs.length; s++) {
          const sg = segs[s];
          cctx.font = CHAT_FONT;
          cctx.fillStyle = sg.c;
          cctx.fillText(sg.t, x0, cy);
          x0 += cctx.measureText(sg.t).width;
        }
      }
    }

    /* ---------- 评论区面板（旧版完全没有这一层，所以录出来「评论全掉」） ---------- */
    /* ---------- 下 1/3 字幕带 ----------
     * 旧版是一整块"COMMENTS 评论"面板，从评论区顶部一直铺到画面最底下 ->
     * 竖屏播放时底部文案条 + 右侧按钮列会把最后几行直接盖掉，等于白录。
     * 现在只保留下 1/3 的一条字幕带，整体躲进 SAFE_B / SAFE_R。 */
    function drawSubtitleBand() {
      const list = $('#uiChat');
      if (!list) return;

      /* 从最新一条往上排（真实聊天栏也是最新在最下面），装不下就停 */
      const kids = list.children;
      const blocks = [];
      let y = SUB_BOT, drawn = 0;
      for (let i = kids.length - 1; i >= 0 && drawn < CHAT_MAXROWS; i--) {
        const info = chatRows(kids[i]);
        if (!info || !info.rows.length) continue;
        const h = info.rows.length * CHAT_LH;
        if (y - h < SUB_TOP + 8) break;
        y -= h;
        blocks.push({ rows: info.rows, kind: info.kind, y: y });
        drawn += info.rows.length;
      }
      if (!blocks.length) return;

      /* 一条整体深底板：白字在浅色背景上也能看清（旧版半透明紫底 + 深色字，浅背景直接糊） */
      const top = blocks[blocks.length - 1].y - 14;
      const bh = (SUB_BOT + 14) - top;
      cctx.fillStyle = 'rgba(20,12,44,.66)';
      roundRect(cctx, SUB_X - 8, top, SUB_W + 16, bh, 16);
      cctx.fill();

      /* 左侧一根高亮竖条 —— 一眼看出"这里有话" */
      cctx.fillStyle = 'rgba(255,120,180,.95)';
      roundRect(cctx, SUB_X - 8, top, 6, bh, 3);
      cctx.fill();

      for (let i = 0; i < blocks.length; i++) {
        paintRows(blocks[i].rows, SUB_X + 16, blocks[i].y, blocks[i].kind);
      }
    }

    /* ---------- 录制专用：前三秒留人钩子 ---------- */
    function drawHook() {
      if (!hookStartedAt) return;
      const age = (performance.now() - hookStartedAt) / 1000;
      if (age >= 3.4) return;
      const fade = age < 0.35 ? age / 0.35 : (age > 2.55 ? (3.4 - age) / 0.85 : 1);
      cctx.save(); cctx.globalAlpha = Math.max(0, Math.min(1, fade));
      const x=PAD+18,y=STAGE_Y+STAGE_H+30,w=STAGE_W-36,h=74;
      cctx.fillStyle='rgba(25,12,52,.92)'; roundRect(cctx,x,y,w,h,18); cctx.fill();
      cctx.fillStyle='#ff70b5'; roundRect(cctx,x,y,8,h,4); cctx.fill();
      cctx.textBaseline='middle'; cctx.textAlign='left';
      cctx.font='700 30px "DotGothic16","Noto Sans SC",sans-serif'; cctx.fillStyle='#fff'; cctx.fillText('刚刚发生了什么？',x+24,y+31);
      cctx.font='600 18px "DotGothic16","Noto Sans SC",sans-serif'; cctx.fillStyle='#ffd2ea'; cctx.fillText('先别划走，看完这一段',x+25,y+57);
      cctx.restore();
    }
    /* ---------- 主合成：一帧竖屏画面 ---------- */
    function drawStage() {
      if (!cctx) return;
      const g = cctx.createLinearGradient(0, 0, 0, CH);
      g.addColorStop(0, '#fff8ff');
      g.addColorStop(1, '#efe2fb');
      cctx.fillStyle = g;
      cctx.fillRect(0, 0, CW, CH);

      /* 7 底纹：把舞台背景以 cover 淡化铺满整张竖屏，填掉"舞台卡 -> 字幕带"之间的空白 */
      if (!bgWash && bgImg) rebuildWash();
      if (bgWash) {
        cctx.globalAlpha = 0.16;
        cctx.drawImage(bgWash, 0, 0);
        cctx.globalAlpha = 1;
      }

      drawHeader();
      drawStageCard();
      drawSubtitleBand();
      drawHook();
      raf = requestAnimationFrame(drawStage);
    }

    /* ---------- 公共 ---------- */
    function finish() {
      const wasAuto = auto;
      auto = false;
      if (autoWatch) { clearInterval(autoWatch); autoWatch = 0; }
      clearTimeout(autoTimer);
      /* ④ 共享音频总线轨（__nsShared）不能 stop —— 停了下次录制就再也录不到声音 */
      if (stream) stream.getTracks().forEach(tr => { if (!tr.__nsShared) tr.stop(); });
      const type = (rec && rec.mimeType) || 'video/webm';
      const blob = new Blob(chunks, { type: type });
      const name = 'needy-stream-' + Date.now() + (/mp4/i.test(type) ? '.mp4' : '.webm');
      const mb = (blob.size / 1048576).toFixed(1);
      btn.textContent = '⏺ 录制画面';
      if (btnX) btnX.textContent = '⏩ 一键导出';
      btn.classList.remove('rec-on');
      clearInterval(timer);
      say('正在保存 ' + mb + ' MB（' + mode + '）…', 'ok');
      /* 壳内分块写下载目录（录屏体积大，走 beginFile/appendChunk/endFile）；浏览器回落 <a download> */
      NS_IO.saveBlob(name, type, blob).then(function (r) {
        say(r.ok
          ? ((wasAuto ? '一键导出完成 ' : '已保存 ') + mb + ' MB → ' + (r.where || NS_IO.where()))
          : ('保存失败：' + name + '（' + mb + ' MB）'), r.ok ? 'ok' : 'err');
      });
    }
    function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }

    function tick() {
      t0 = performance.now();
      btn.textContent = '⏹ 停止录制';
      btn.classList.add('rec-on');
      if (btnX) btnX.textContent = auto ? '⏩ 导出中…' : '⏩ 一键导出';
      timer = setInterval(() => {
        const s = (performance.now() - t0) / 1000;
        const ts = s < 60 ? Math.floor(s) + 's' : (s / 60 | 0) + 'm' + Math.floor(s % 60) + 's';
        say((auto ? '一键导出中 ' : '录制中 ') + ts + '（' + mode + '）');
      }, 500);
    }

    /* 个别 WebView 声称支持 mp4 但实际录制失败 -> 打标记，下次自动回退 webm */
    function onRecError(e) {
      if (auto) { auto = false; if (autoWatch) { clearInterval(autoWatch); autoWatch = 0; } clearTimeout(autoTimer); }
      const mt = (rec && rec.mimeType) || '';
      if (/mp4/i.test(mt)) {
        try { localStorage.setItem('ns_rec_nomp4', '1'); } catch (err) {}
        say('mp4 录制在本机不可用 -> 下次自动回退 webm（本次文件可能不完整）', 'err');
      } else {
        say('录制出错：' + ((e && e.error && e.error.name) || '未知错误'), 'err');
      }
    }
    /* ④ 音频：把 NS_AUDIO 录制出口的音轨并进任意录制流（canvas 合成 / 屏幕录制通用）。
       注意给共享轨打 __nsShared 标记：这条轨属于全局音频总线，绝不能随录制一起 stop。 */
    function attachAudio(st) {
      try {
        if (!st || !window.NS_AUDIO) return 0;
        NS_AUDIO.ensure(); NS_AUDIO.resume();
        const at = NS_AUDIO.recordStream();
        if (!at) return 0;
        let n = 0;
        at.getAudioTracks().forEach(t => {
          try { t.__nsShared = 1; } catch (e3) {}
          st.addTrack(t); n++;
        });
        return n;
      } catch (err) { return 0; }
    }
    function startCanvas() {

      ensureCanvas();
      hookStartedAt = performance.now();
      drawStage();
      stream = cc.captureStream(60);   /* ② 30 -> 60fps（画布本来就是 rAF 驱动） */
      /* ③ 短视频优化：把音频总线（BGM + 音效）并进录制音轨，不再只有画面没声音 */
      attachAudio(stream);
      const mt = mime(true);
      rec = new MediaRecorder(stream, mt ? { mimeType: mt, videoBitsPerSecond: REC_BPS, audioBitsPerSecond: REC_ABPS } : undefined);
      rec.onerror = onRecError;
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => { cancelAnimationFrame(raf); hookStartedAt = 0; finish(); };
      chunks = [];
      mode = '竖屏字幕版';
      rec.start(1000);
      tick();
    }

    async function startScreen() {
      hookStartedAt = 0;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false });
      } catch (e) { say('已取消录制', 'err'); return; }
      stream.getVideoTracks()[0].addEventListener('ended', stop);
      attachAudio(stream);   /* ④ 屏幕录制也带上 BGM/音效 */
      const mt = mime(true);
      rec = new MediaRecorder(stream, mt ? { mimeType: mt, videoBitsPerSecond: REC_BPS, audioBitsPerSecond: REC_ABPS } : undefined);
      rec.onerror = onRecError;
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => { hookStartedAt = 0; finish(); };
      chunks = [];
      mode = '屏幕录制/兜底';
      rec.start(1000);
      tick();
    }

    /* ---------- ⏩ 一键导出：归零 → 自动开播 → 自动录制 → 播完自动停 → 自动落盘 ----------
     * 为什么不能「凭空导出」：录制抓的是实时合成画面（canvas.captureStream），
     * 架构上不存在「跳过时间直接生成视频」这条路；chunks 也只在录制期间驻留。
     * 所以「一键」= 把「归零 + 开播 + 开录 + 等播完 + 停止 + 保存」自动串成一条链，
     * 用户点一次就走完全程，不用自己再手动录一遍。
     * 注意：导出期间强制 1× —— captureStream 抓的是真实时间，倍速只会让画面变快。 */
    function oneClick() {
      if (rec && rec.state !== 'inactive') { say('正在录制中，等这次录完再点', 'err'); return; }
      if (S.playing) setPlaying(false);
      S.speed = 1;
      try {
        const sp = document.querySelectorAll('#speeds button');
        for (let i = 0; i < sp.length; i++) sp[i].classList.toggle('on', sp[i].getAttribute('data-sp') === '1');
      } catch (e) {}
      seek(0);
      auto = true;
      say('一键导出：已归零，马上自动开播…', 'ok');
      clearTimeout(autoTimer);
      autoTimer = setTimeout(function () {
        if (!auto) return;
        start();
        if (!(rec && rec.state !== 'inactive')) { auto = false; say('一键导出启动失败：录制没能起来', 'err'); return; }
        setPlaying(true);
        autoDeadline = Date.now() + (Script.duration || 60) * 1000 + 30000;
        clearInterval(autoWatch);
        autoWatch = setInterval(function () {
          if (!auto) { clearInterval(autoWatch); autoWatch = 0; return; }
          if (S.ended) { clearInterval(autoWatch); autoWatch = 0; stop(); return; }
          if (Date.now() > autoDeadline) {
            clearInterval(autoWatch); autoWatch = 0;
            say('一键导出：超时兜底，停止录制并保存', 'err');
            stop();
          }
        }, 250);
      }, 700);
    }
    function start() {
      if (canCanvas) {
        try { startCanvas(); return; }
        catch (err) { /* 合成失败（如 file:// 污染画布），落到屏幕录制 */ }
      }
      if (canScreen) startScreen();
      else say('录制启动失败：请改用 http(s) 打开页面（file:// 下无法录制）', 'err');
    }

    function toggle() {
      if (rec && rec.state !== 'inactive') { stop(); return; }
      start();
    }
    btn.addEventListener('click', toggle);
    if (btnX) btnX.addEventListener('click', oneClick);
    return { toggle: toggle, oneClick: oneClick };
  })();

  function randUser() { return pick(Script.data.users || ['名無し']); }

  function pickPool(name) {
    const pools = Script.data.pools || {};
    const p = pools[name] || pools.hype || ['……'];
    return pick(p);
  }

  function setFace(face) {
    if (!face) return;
    S.face = face;
    Char.render(face, Script.data.meta.look);  // 手绘兜底
    RealChar.setFace(face);                    // 真实立绘（有素材时）
  }

  function setSpeech(text, dur) {
    DOM.speech.querySelector('span').textContent = text;
    DOM.speech.classList.add('show');
    S.speechUntil = S.t + (dur || Math.max(2, (text || '').length * 0.16));
  }

  function addComment(o) {
    const el = document.createElement('div');
    el.className = 'cmt';
    const name = o.user || randUser();
    const b = document.createElement('b');
    b.textContent = name + '：';
    b.style.color = o.color || nameColor(name);
    el.appendChild(b);
    el.appendChild(document.createTextNode(o.text || ''));
    pushChat(el);
    Sfx.comment();
  }

  function addSystem(text) {
    const el = document.createElement('div');
    el.className = 'cmt cmt-sys';
    el.textContent = text || '';
    pushChat(el);
  }

  /* ⑥ 给 bili.js 用：让评论源能往弹幕里塞一条系统提示 */
  window.NS_SYS = addSystem;

  function pushChat(el) {
    // 只有「用户本来就在底部附近」时才自动跟随滚动；
    // 他手动往上翻看历史时，新评论不再把他拽回底部（之前是无条件 scrollTop=scrollHeight）。
    const NEAR_BOTTOM = 48; // px
    const atBottom = DOM.chat.scrollHeight - DOM.chat.scrollTop - DOM.chat.clientHeight <= NEAR_BOTTOM;
    DOM.chat.appendChild(el);
    while (DOM.chat.children.length > 140) DOM.chat.removeChild(DOM.chat.firstChild);
    if (atBottom) DOM.chat.scrollTop = DOM.chat.scrollHeight;
    S.chatCount++;
    DOM.chatCount.textContent = S.chatCount;
  }

  function addSC(ev, silent) {
    const amt = +ev.amount || 500;
    const user = ev.user || randUser();
    const text = ev.text || pickPool('sc');

    const el = document.createElement('div');
    el.className = 'cmt cmt-sc';
    el.innerHTML =
      '<div class="sc-top"><b style="color:' + (ev.color || '#ffcb3d') + '">' + esc(user) + '</b>' +
      '<span class="sc-money">¥' + num(amt) + '</span></div>' +
      '<div class="sc-body">' + esc(text) + '</div>';
    pushChat(el);

    S.money += amt;
    if (!silent) Sfx.sc();
    if (!silent && window.NS_BGM) NS_BGM.duck(0.55, 500);   /* 打赏提示音出现时把 BGM 压低，别盖住 */
    if (!silent) showScBanner(user, amt, text);
  }

  let bannerTimer = null;
  function showScBanner(user, amt, text) {
    const b = DOM.scBanner;
    b.querySelector('.sc-user').textContent = user;
    b.querySelector('.sc-amt').textContent = '¥' + num(amt);
    b.querySelector('.sc-text').textContent = text;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), 4200);
  }

  function startBurst(ev, silent) {
    const count = Math.max(1, ev.count || 8);
    const dur = Math.max(0.4, ev.dur || 4);
    const gap = dur / count;
    const b = { pool: ev.pool || 'hype', left: 0, gap: gap, next: 0 };

    if (silent) {
      const done = Math.min(count, Math.max(0, Math.floor((S.t - (ev.t || 0)) / gap)));
      for (let i = 0; i < done; i++) emitBurst(b);
      b.left = count - done;
      b.next = S.t;
    } else {
      b.left = count;
      b.next = S.t;
    }
    if (b.left > 0) S.bursts.push(b);
  }

  function emitBurst(b) {
    /* ⑥ 真评论优先：NS_BILI 有货就滚 B站真人评论，没有就回落本地假评论池 */
    var real = (window.NS_BILI && typeof window.NS_BILI.take === 'function')
      ? window.NS_BILI.take(b.pool) : null;
    if (real) { addComment({ user: real.user, text: real.text }); return; }
    addComment({ user: randUser(), text: pickPool(b.pool) });
  }

  function nudge(cur, to, v, min, max) {
    if (v === undefined || v === null) return [cur, to];
    if (typeof v === 'string' && /^[+-]/.test(v.trim())) {
      return [cur, clamp(to + parseFloat(v), min, max)];
    }
    return [cur, clamp(+v, min, max)];
  }

  function applyStat(ev) {
    [S.viewers, S.viewersTo] = nudge(S.viewers, S.viewersTo, ev.viewers, 0, 1e9);
    [S.likes, S.likesTo] = nudge(S.likes, S.likesTo, ev.likes, 0, 1e9);
    [S.mood, S.moodTo] = nudge(S.mood, S.moodTo, ev.mood, 0, 100);
    [S.stress, S.stressTo] = nudge(S.stress, S.stressTo, ev.stress, 0, 100);
    if (ev.money !== undefined) S.money += +ev.money || 0;
    /* BGM 跟着情绪线走：紧张→dark、高扬→hype、平和→calm（内部自带 0.7s 节流 + 二次确认防抖） */
    if (window.NS_BGM) NS_BGM.setMood(S.moodTo, S.stressTo);
  }

  function playFx(kind) {
    const k = kind || 'flash';
    if (k === 'shake') {
      DOM.stream.classList.remove('shake');
      void DOM.stream.offsetWidth;
      DOM.stream.classList.add('shake');
      setTimeout(() => DOM.stream.classList.remove('shake'), 420);
      return;
    }
    DOM.fx.className = 'fx';
    void DOM.fx.offsetWidth;
    DOM.fx.classList.add('fx-' + k);
    setTimeout(() => { DOM.fx.className = 'fx'; }, 700);
  }

  function apply(ev, silent) {
    switch (ev.type) {
      case 'say':
        if (!silent) {
          if (ev.face) setFace(ev.face);
          setSpeech(ev.text || '', ev.dur);
        }
        break;
      case 'face':
        setFace(ev.face);
        break;
      case 'comment':
        addComment(ev);
        break;
      case 'burst':
        startBurst(ev, silent);
        break;
      case 'sc':
        addSC(ev, silent);
        break;
      case 'stat':
        applyStat(ev);
        break;
      case 'system':
        addSystem(ev.text);
        break;
      case 'fx':
        if (!silent) playFx(ev.kind);
        break;
      case 'bg':
        RealChar.setBg(ev.bg);
        break;
      case 'scene':
        RealChar.setScene(ev.scene || ev.bg);
        break;
      case 'sticker':   /* 舞台贴纸：可调 xy / 宽度 / 动画 / 持续时长 */
        if (!silent && window.NS_STK) window.NS_STK.showSticker(ev);
        break;
      case 'clearSticker':  /* 手动清空所有贴纸 */
        if (!silent && window.NS_STK) window.NS_STK.clearStickers();
        break;
      case 'title':
        DOM.title.textContent = ev.text || '';
        break;
      case 'end':
        if (!silent) finish();
        break;
      default:
        break;
    }
  }

  /* =========================================================
   * 6. 主循环
   * ========================================================= */
  let lastTS = 0;

  function tick(dt) {
    S.t += dt * S.speed;

    const tl = Script.timeline;
    while (S.cursor < tl.length && (tl[S.cursor].t || 0) <= S.t) {
      apply(tl[S.cursor++]);
    }

    for (let i = S.bursts.length - 1; i >= 0; i--) {
      const b = S.bursts[i];
      let guard = 0;
      while (b.left > 0 && S.t >= b.next && guard++ < 20) {
        emitBurst(b);
        b.left--;
        b.next = S.t + b.gap;
      }
      if (b.left <= 0) S.bursts.splice(i, 1);
    }

    if (S.t > S.speechUntil) DOM.speech.classList.remove('show');

    if (!S.ended && S.t >= Script.duration) finish();
  }

  function lerpStats(dt) {
    const k = 1 - Math.pow(0.015, dt);
    S.viewers += (S.viewersTo - S.viewers) * k;
    S.likes += (S.likesTo - S.likes) * k;
    S.mood += (S.moodTo - S.mood) * k;
    S.stress += (S.stressTo - S.stress) * k;
  }

  function paint() {
    DOM.time.textContent = clock(S.t);
    DOM.viewers.textContent = num(S.viewers);
    DOM.likes.textContent = num(S.likes);
    DOM.money.textContent = num(S.money);
    DOM.mood.style.width = clamp(S.mood, 0, 100) + '%';
    DOM.stress.style.width = clamp(S.stress, 0, 100) + '%';
    DOM.scrub.value = Math.round(clamp(S.t / (Script.duration || 1), 0, 1) * 1000);
    DOM.tc.textContent = clock(S.t) + ' / ' + clock(Script.duration);
  }

  function loop(ts) {
    const dt = Math.min(0.12, lastTS ? (ts - lastTS) / 1000 : 0);
    lastTS = ts;
    if (S.playing) tick(dt);
    RealChar.tick(ts, S.playing);
    lerpStats(Math.max(dt, 0.0001));
    paint();
    requestAnimationFrame(loop);
  }

  /* =========================================================
   * 7. 控制
   * ========================================================= */
  /* --- BGM 与播放状态联动（放在 setPlaying 前，保证声明已就位） --- */
  let bgmEnabled = true, bgmTimer = 0;
  function bgmSync() {
    if (!window.NS_BGM) return;
    try { console.warn('[NS] bgmSync enabled=' + bgmEnabled + ' playing=' + S.playing + ' ended=' + S.ended + ' on=' + (NS_BGM.isOn ? NS_BGM.isOn() : '?')); } catch (e) {}
    if (bgmEnabled && S.playing && !S.ended) {
      clearTimeout(bgmTimer);
      if (!NS_BGM.isOn()) NS_BGM.play('auto');   /* 立即执行：留在用户手势链里 → 允许创建/恢复 AudioContext */
      return;
    }
    clearTimeout(bgmTimer);
    bgmTimer = setTimeout(() => {
      if (window.NS_BGM && NS_BGM.isOn() && !(bgmEnabled && S.playing && !S.ended)) NS_BGM.stop();
    }, 220);                                     /* 暂停/拖动进度条时防抖，避免 BGM 反复淡入淡出 */
  }

  function setPlaying(v) {
    S.playing = !!v && !S.ended;
    DOM.play.textContent = S.playing ? '❚❚ 暂停' : '▶ 播放';
    bgmSync();
  }

  function resetView() {
    DOM.chat.innerHTML = '';
    DOM.chatCount.textContent = '0';
    DOM.speech.classList.remove('show');
    DOM.result.hidden = true;
    DOM.scBanner.classList.remove('show');
    S.bursts = [];
    S.chatCount = 0;
    S.speechUntil = -1;
    S.ended = false;
    setPlaying(false);
  }

  function seek(t) {
    resetView();
    S.t = clamp(t, 0, Script.duration);
    S.cursor = 0;
    S.money = 0;
    S.viewers = S.viewersTo = 0;
    S.likes = S.likesTo = 0;
    S.mood = S.moodTo = 50;
    S.stress = S.stressTo = 20;

    const tl = Script.timeline;
    for (let i = 0; i < tl.length; i++) {
      const ev = tl[i];
      if ((ev.t || 0) > S.t) { S.cursor = i; break; }
      if (ev.type === 'burst') {
        startBurst(ev, true);
      } else if (ev.type === 'say') {
        if (ev.face) setFace(ev.face);
      } else if (ev.type !== 'fx') {
        apply(ev, true);
      }
      if (i === tl.length - 1) S.cursor = tl.length;
    }

    S.viewers = S.viewersTo;
    S.likes = S.likesTo;
    S.mood = S.moodTo;
    S.stress = S.stressTo;
    paint();
  }

  function finish() {
    S.ended = true;
    setPlaying(false);
    DOM.speech.classList.remove('show');
    DOM.resultBody.innerHTML =
      '<div><dt>最终观众</dt><dd>' + num(S.viewersTo) + '</dd></div>' +
      '<div><dt>点赞</dt><dd>' + num(S.likesTo) + '</dd></div>' +
      '<div><dt>打赏</dt><dd>¥' + num(S.money) + '</dd></div>' +
      '<div><dt>心情</dt><dd>' + Math.round(S.moodTo) + '%</dd></div>' +
      '<div><dt>压力</dt><dd>' + Math.round(S.stressTo) + '%</dd></div>' +
      '<div><dt>直播时长</dt><dd>' + clock(Script.duration) + '</dd></div>';
    DOM.result.hidden = false;
  }

  function boot(data) {
    Script.load(data);

    DOM.title.textContent = Script.data.meta.title || '无题';
    DOM.nameTag.textContent = Script.data.meta.handle || '@ame';
    DOM.ta.value = JSON.stringify(Script.data, null, 2);

    resetView();
    S.t = 0;
    S.cursor = 0;
    RealChar.setBg(Script.data.meta.bg ||
      (window.STREAM_ASSETS && window.STREAM_ASSETS.bgDefault));  // 真实背景
    setFace('normal');
    paint();
    Char.render('normal', Script.data.meta.look);
  }

  /* --- 绑定 --- */
  DOM.play.addEventListener('click', () => {
    try { console.warn('[NS] clicked #btnPlay'); } catch (e) {}
    if (S.ended) { seek(0); setPlaying(true); return; }
    setPlaying(!S.playing);
  });

  DOM.reset.addEventListener('click', () => { seek(0); });

  $('#uiReplay').addEventListener('click', () => { seek(0); setPlaying(true); });

  DOM.scrub.addEventListener('input', () => {
    const wasPlaying = S.playing;
    setPlaying(false);
    seek(+DOM.scrub.value / 1000 * Script.duration);
    if (wasPlaying) setPlaying(true);
  });

  DOM.speeds.addEventListener('click', e => {
    const btn = e.target.closest('button[data-sp]');
    if (!btn) return;
    S.speed = parseFloat(btn.dataset.sp) || 1;
    Array.from(DOM.speeds.children).forEach(b => b.classList.toggle('on', b === btn));
  });

  $('#btnEditor').addEventListener('click', () => {
    DOM.editor.hidden = !DOM.editor.hidden;
    if (!DOM.editor.hidden) DOM.ta.value = JSON.stringify(Script.data, null, 2);
  });

  $('#btnApply').addEventListener('click', () => {
    try {
      const obj = JSON.parse(DOM.ta.value);
      boot(obj);
      DOM.editorMsg.textContent = '已应用 ✓';
      DOM.editorMsg.className = 'ok';
    } catch (err) {
      DOM.editorMsg.textContent = 'JSON 错误：' + err.message;
      DOM.editorMsg.className = 'err';
    }
  });

  /* 导入：继续用 <input type=file>（#fileJson）；壳里由 WebChromeClient.onShowFileChooser 弹系统选择器 */
  DOM.file.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (!f) { e.target.value = ""; return; }
    const rd = new FileReader();
    rd.onload = () => {
      try {
        boot(JSON.parse(rd.result));
        DOM.editorMsg.textContent = '已载入 ' + f.name;
        DOM.editorMsg.className = 'ok';
      } catch (err) {
        DOM.editorMsg.textContent = 'JSON 错误：' + err.message;
        DOM.editorMsg.className = 'err';
      }
    };
    rd.onerror = () => {
      DOM.editorMsg.textContent = '读取失败：' + f.name;
      DOM.editorMsg.className = 'err';
    };
    rd.readAsText(f, 'utf-8');
    e.target.value = "";
  });

  $('#btnExport').addEventListener('click', () => {
    const text = JSON.stringify(Script.data, null, 2);
    /* 壳内直写下载目录，浏览器回落 <a download> */
    NS_IO.saveText('stream.json', 'application/json', text).then(r => {
      if (DOM.editorMsg) {
        DOM.editorMsg.textContent = r.ok ? ('已导出 stream.json → ' + r.where) : '导出失败';
        DOM.editorMsg.className = r.ok ? 'ok' : 'err';
      }
    });
  });

  /* --- BGM 控制条绑定 --- */
  const bgmVolEl = $('#bgmVol'), bgmNowEl = $('#bgmNow'), btnBgmEl = $('#btnBgm');
  if (btnBgmEl && window.NS_BGM) {
    NS_BGM.boot({ volume: bgmVolEl ? (+bgmVolEl.value / 100) : 0.55, mode: 'auto' });
    /* 原作 BGM：游戏本体 FSB5 解包转码而来的真实音轨（主题 -> 文件），自动模式下随心情/压力切歌 */
    if (NS_BGM.useTracks) NS_BGM.useTracks({
      calm: 'assets/bgm/calm.mp3',
      idol: 'assets/bgm/idol.mp3',
      dark: 'assets/bgm/dark.mp3',
      hype: 'assets/bgm/hype.mp3',
      end:  'assets/bgm/end.mp3'
    }, {
      calm: '静·日常', idol: '闪·快乐', dark: '暗·闇',
      hype: '燃·OVERDOSE', end: '余韵·结尾'
    });
    const paintBgm = () => {
      btnBgmEl.textContent = bgmEnabled ? '♪ 配乐 开' : '♪ 配乐 关';
      btnBgmEl.classList.toggle('on', !!bgmEnabled);
      if (bgmNowEl) {
        bgmNowEl.textContent = (bgmEnabled && NS_BGM.isOn())
          ? '♪ ' + NS_BGM.themeName(NS_BGM.theme) + (NS_BGM.auto ? '·自动' : '')
          : '—';
      }
    };
    paintBgm();
    btnBgmEl.addEventListener('click', () => { try { console.warn('[NS] clicked #btnBgm'); } catch (e) {} bgmEnabled = !bgmEnabled; bgmSync(); paintBgm(); });
    if (bgmVolEl) bgmVolEl.addEventListener('input', () => NS_BGM.setVolume(+bgmVolEl.value / 100));
    setInterval(paintBgm, 500);
  }

  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!S.playing); }
    if (e.code === 'ArrowLeft') seek(S.t - 5);
    if (e.code === 'ArrowRight') seek(S.t + 5);
  });

  /* =========================================================
   * 8. 启动
   * ========================================================= */
  const boot_data = window.STREAM_SCRIPT || {};
  boot(boot_data);
  requestAnimationFrame(loop);

})();