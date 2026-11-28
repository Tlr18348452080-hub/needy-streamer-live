/* =========================================================
 * NEEDY STREAMER LIVE · bgm.js
 *   window.NS_AUDIO  : 共享音频总线（AudioContext + 主增益 + 录制用音轨出口）
 *   window.NS_BGM    : 程序化 BGM（纯 WebAudio 合成，不需要任何音频文件）
 *
 * 为什么用合成而不是放音乐文件：
 *   本项目所有素材都提取自游戏本体，仓库里一个音频文件都没有，
 *   所以 BGM 用振荡器现场演奏 —— 零素材、零版权、零加载。
 *   现在默认已换成原作音轨：NS_BGM.useTracks({calm:'assets/bgm/calm.mp3', ...})
 *   （素材来自游戏本体 FSB5 解包转码；每个主题一首，自动模式照样按心情/压力切换）
 *   也可以调 NS_BGM.playFile('assets/bgm/xxx.mp3') 手动指定单曲覆盖一切。
 *
 * 主题：calm 静 / idol 闪 / dark 暗 / hype 燃 / end 余韵
 * 自动模式（默认）：按 心情(mood) 与 压力(stress) 实时换曲。
 * ========================================================= */
(function (global) {
  'use strict';

  /* ================= 音频总线 ================= */
  var NS_AUDIO = (function () {
    var ctx = null, master = null, recDest = null, recStream = null;

    function ensure() {
      if (ctx) return ctx;
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      /* ④ 音频提质：显式 48kHz + interactive，避免设备重采样/大缓冲把 BGM 弄糊 */
      try { ctx = new AC({ sampleRate: 48000, latencyHint: 'interactive' }); }
      catch (e0) { try { ctx = new AC(); } catch (e) { ctx = null; return null; } }
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      return ctx;
    }
    function get() { ensure(); return { ctx: ctx, master: master }; }
    function resume() {
      try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) {}
    }
    /* 录制用：主增益再分一路给 MediaStreamDestination，
       这样 BGM 和音效都能被 MediaRecorder 录进音轨。 */
    function recordStream() {
      if (!ensure()) return null;
      if (!recDest) {
        recDest = ctx.createMediaStreamDestination();
        master.connect(recDest);
        recStream = recDest.stream;
      }
      return recStream;
    }
    return {
      ensure: ensure, get: get, resume: resume, recordStream: recordStream,
      hasCtx: function () { return !!ctx; },
      get context() { return ctx; }
    };
  })();

  /* ================= 音乐数据 ================= */
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function clamp01(v) { v = +v; return isNaN(v) ? 0 : (v < 0 ? 0 : v > 1 ? 1 : v); }

  var THEMES = {
    calm: { name: '静谧之夜', bpm: 74,  root: 57, pad: 'sine',
            prog: [[0, 4, 7, 11], [-3, 0, 4, 7], [-5, -1, 2, 7], [-7, -3, 0, 4]],
            arp: true,  kick: 0.18, hat: 0.10 },
    idol: { name: '闪闪发光', bpm: 104, root: 60, pad: 'triangle',
            prog: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]],
            arp: true,  kick: 0.62, hat: 0.40 },
    dark: { name: '嘈杂', bpm: 66,  root: 53, pad: 'sawtooth',
            prog: [[0, 3, 7], [0, 3, 7], [-2, 3, 5], [-4, 1, 5]],
            arp: false, kick: 0.38, hat: 0.20 },
    hype: { name: '燃爆', bpm: 130, root: 62, pad: 'square',
            prog: [[0, 4, 7, 12], [5, 9, 12], [7, 11, 14], [-3, 0, 4]],
            arp: true,  kick: 1.0,  hat: 0.85 },
    end:  { name: '余韵',     bpm: 72,  root: 55, pad: 'sine',
            prog: [[0, 4, 7, 12], [0, 4, 7, 11], [-2, 2, 5, 9], [-4, 0, 3, 7]],
            arp: true,  kick: 0.22, hat: 0.14 }
  };

  /* ================= BGM 引擎 ================= */
  var S = {
    on: false, mode: 'auto', theme: 'calm',
    vol: 0.45, intensity: 0.5,
    next: 0, step: 0, evalAt: 0, cand: null, candN: 0
  };
  var ctx = null, dest = null, musicGain = null, timer = null;
  var fileEl = null, fileNode = null, noise = null;
  /* 原作音轨：设置了 TRACKS，程序化合成器就让位给真实音乐文件 */
  var TRACKS = null;      /* { calm:'assets/bgm/calm.mp3', ... } */
  var TRACK_TITLE = {};   /* { calm:'静·日常', ... } 仅用于显示 */

  function ensureCtx() {
    if (!NS_AUDIO.ensure()) return false;
    var g = NS_AUDIO.get();
    ctx = g.ctx; dest = g.master;
    if (!musicGain) {
      musicGain = ctx.createGain();
      musicGain.gain.value = S.vol;
      musicGain.connect(dest);
    }
    return true;
  }
  function noiseBuf() {
    if (noise) return noise;
    var len = Math.floor(ctx.sampleRate * 0.5);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noise.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }

  /* ---------- 音色 ---------- */
  function pad(t, freq, dur, wave, g) {
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    var gn = ctx.createGain(), lp = ctx.createBiquadFilter();
    o1.type = wave; o2.type = wave;
    o1.frequency.value = freq; o2.frequency.value = freq * 1.005;
    lp.type = 'lowpass'; lp.frequency.value = Math.min(7000, freq * 6); lp.Q.value = 0.7;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(Math.max(0.001, g), t + 0.6);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(lp); o2.connect(lp); lp.connect(gn); gn.connect(musicGain);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  function pluck(t, freq, wave, g, dur) {
    var o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = wave; o.frequency.value = freq;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(Math.max(0.001, g), t + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(musicGain);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function bass(t, freq, dur) {
    var o = ctx.createOscillator(), gn = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'sine'; o.frequency.value = freq;
    lp.type = 'lowpass'; lp.frequency.value = 380;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(gn); gn.connect(musicGain);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function kick(t, v) {
    var o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    gn.gain.setValueAtTime(Math.max(0.001, v), t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(gn); gn.connect(musicGain);
    o.start(t); o.stop(t + 0.25);
  }
  function hat(t, v) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf();
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    var gn = ctx.createGain();
    gn.gain.setValueAtTime(Math.max(0.001, v), t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(hp); hp.connect(gn); gn.connect(musicGain);
    s.start(t); s.stop(t + 0.07);
  }

  /* ---------- 步进 ---------- */
  function playStep(s, t, th) {
    var si = s % 16, bar = Math.floor(s / 16);
    var chord = th.prog[bar % th.prog.length];
    var inten = S.intensity;

    if (si === 0) {
      var barLen = (60 / th.bpm) * 4;
      for (var i = 0; i < chord.length; i++) {
        pad(t, midi(th.root + chord[i]), barLen * 0.98, th.pad, 0.055 - i * 0.007);
      }
      bass(t, midi(th.root - 12), (60 / th.bpm) * 2);
    }
    if (si === 10) bass(t, midi(th.root - 5), (60 / th.bpm) * 1.2);

    if (th.arp && (si % 2 === 1)) {
      var n = chord[(s >> 1) % chord.length] + 12;
      pluck(t, midi(th.root + n), th.pad === 'sawtooth' ? 'triangle' : th.pad, 0.05, 0.16);
    }
    if (si === 0 || si === 8 || (inten > 0.82 && si === 12)) kick(t, 0.22 * th.kick * (0.6 + inten));
    if (th.hat > 0 && si % 2 === 0) hat(t, 0.05 * th.hat * (0.5 + inten));
  }

  function sched() {
    if (!ctx) return;
    var th = THEMES[S.theme] || THEMES.calm;
    var stepDur = 60 / th.bpm / 4;
    if (S.next < ctx.currentTime) S.next = ctx.currentTime + 0.05;  /* 挂了太久，重新对齐 */
    var guard = 0;
    while (S.next < ctx.currentTime + 0.12 && guard++ < 64) {
      playStep(S.step, S.next, th);
      S.next += stepDur;
      S.step++;
    }
  }

  function startTimer() {
    if (timer) return;
    S.next = ctx.currentTime + 0.1;
    sched();
    timer = setInterval(sched, 25);
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  /* ---------- 换主题（带淡出淡入） ---------- */
  /* ---------- 真实音轨模式：按主题切歌（压低 -> 换源 -> 淡入） ---------- */
  function ensureFileEl() {
    if (fileEl) return true;
    if (!ensureCtx()) return false;
    try {
      fileEl = new Audio();
      fileEl.preload = 'auto';
      fileEl.loop = true;
      /* file:// 同源资源：绝不能设 crossOrigin，否则请求变 CORS 模式而加载失败 */
      fileNode = ctx.createMediaElementSource(fileEl);
      fileNode.connect(musicGain);
      fileEl.addEventListener('error', function () {
        try { console.warn('[NS] BGM audio error code=' + (fileEl.error && fileEl.error.code) + ' src=' + fileEl.src); } catch (e) {}
      });
      return true;
    } catch (e) {
      fileEl = null; fileNode = null;
      try { console.warn('[NS] BGM no MediaElementSource: ' + e); } catch (e2) {}
      return false;
    }
  }

  function switchTrack(name, force) {
    var url = TRACKS && TRACKS[name];
    if (!url) return false;
    if (!ensureFileEl()) return false;
    var same = fileEl.getAttribute('src') === url;
    if (!force && same && !fileEl.paused) return true;
    S.mode = 'file';
    S.on = true;
    stopTimer();
    NS_AUDIO.resume();
    var start = function () {
      if (fileEl.getAttribute('src') !== url) fileEl.src = url;
      if (force) { try { fileEl.currentTime = 0; } catch (e) {} }   /* 每次 play 都从头重放 */
      var p = fileEl.play();
      if (p && p.catch) p.catch(function (e) { try { console.warn('[NS] BGM play() rejected ' + e); } catch (e2) {} });
      try { console.warn('[NS] BGM track=' + name + ' src=' + url); } catch (e3) {}
      if (musicGain && ctx) {
        var t2 = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(t2);
        musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), t2);
        musicGain.gain.linearRampToValueAtTime(S.vol, t2 + 0.45);
      }
    };
    if (musicGain && ctx && !fileEl.paused) {   /* 正在放，先压低再换源 */
      var n = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(n);
      musicGain.gain.setValueAtTime(musicGain.gain.value, n);
      musicGain.gain.linearRampToValueAtTime(0.0001, n + 0.15);
      setTimeout(start, 180);
    } else {
      start();
    }
    return true;
  }

  function applyTheme(name) {
    if (!THEMES[name]) name = 'calm';
    if (name === S.theme) return;
    S.theme = name;
    S.step = 0;
    if (TRACKS && TRACKS[name]) { switchTrack(name, false); return; }
    if (!ctx || !musicGain) return;
    var now = ctx.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(musicGain.gain.value, now);
    musicGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    setTimeout(function () {
      if (!ctx || !musicGain) return;
      var t2 = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(t2);
      musicGain.gain.setValueAtTime(0.0001, t2);
      musicGain.gain.linearRampToValueAtTime(S.vol, t2 + 0.5);
    }, 270);
  }

  /* ---------- 按心情/压力自动选曲 ---------- */
  function setMood(mood, stress) {
    mood = +mood || 0; stress = +stress || 0;
    S.intensity = clamp01((mood * 0.55 + stress * 0.45) / 100);
    if (!S.on) return;
    if (S.mode === 'manual') return;              /* 手动锁定主题：不自动切 */
    if (S.mode === 'file' && !TRACKS) return;     /* playFile 指定单曲：不自动切 */

    var t = ctx ? ctx.currentTime : 0;
    if (t - S.evalAt < 0.7) return;   /* 0.7s 才评估一次，避免来回横跳 */
    S.evalAt = t;

    var want = stress >= 72 ? 'dark'
             : (mood >= 68 && stress < 45) ? 'hype'
             : (mood >= 55) ? 'idol' : 'calm';
    if (want === S.theme) { S.cand = null; S.candN = 0; return; }
    if (want === S.cand) S.candN++; else { S.cand = want; S.candN = 1; }
    if (S.candN >= 2) { S.candN = 0; S.cand = null; applyTheme(want); }
  }

  /* ---------- 对外 API ---------- */
  var BGM = {
    THEMES: THEMES,
    themeList: function () { return Object.keys(THEMES); },
    themeName: function (k) { return (TRACKS && TRACK_TITLE[k]) || (THEMES[k] || {}).name || k; },
    isOn: function () { return S.on; },
    get mode() { return S.mode; },
    get theme() { return S.theme; },
    get volume() { return S.vol; },
    get isTracks() { return !!TRACKS; },
    get auto() { return S.mode === 'auto' || (!!TRACKS && S.mode === 'file'); },
    get track() { return (TRACKS && TRACKS[S.theme]) || null; },

    /* 只设参数，不创建 AudioContext（避免自动播放限制） */
    boot: function (opt) {
      opt = opt || {};
      if (opt.volume != null) S.vol = clamp01(opt.volume);
      if (opt.mode) S.mode = opt.mode;
      if (opt.theme && THEMES[opt.theme]) { S.theme = opt.theme; }
      if (opt.tracks) BGM.useTracks(opt.tracks, opt.titles);
      return S;
    },

    play: function (name) {
      var manual = !!(name && name !== 'auto' && THEMES[name]);
      if (manual) S.mode = 'manual';
      else if (name === 'auto') S.mode = 'auto';
      if (!ensureCtx()) return false;
      NS_AUDIO.resume();
      S.on = true;
      if (S.mode === 'auto') S.evalAt = 0;
      S.step = 0;   /* 合成器模式也从第一拍开始 */
      if (TRACKS) {          /* 真实音轨模式：只切音乐文件，不跑合成器 */
        if (manual) S.theme = name;
        switchTrack(S.theme, true);   /* true = 每次 play 都从头重放 */
        return true;
      }
      if (manual) applyTheme(name);
      try { console.warn('[NS] BGM.play mode=' + S.mode + ' theme=' + S.theme + ' ctx=' + (ctx ? ctx.state : 'null')); } catch (e) {}
      if (fileEl) { try { fileEl.pause(); } catch (e) {} }
      startTimer();
      if (musicGain) {
        var n = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(n);
        musicGain.gain.setValueAtTime(musicGain.gain.value, n);
        musicGain.gain.linearRampToValueAtTime(S.vol, n + 0.4);
      }
      return true;
    },

    stop: function () {
      S.on = false;
      stopTimer();
      if (fileEl) { try { fileEl.pause(); } catch (e) {} }
      if (musicGain && ctx) {
        var n = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(n);
        musicGain.gain.setValueAtTime(musicGain.gain.value, n);
        musicGain.gain.linearRampToValueAtTime(0.0001, n + 0.18);
      }
    },

    toggle: function () {
      if (S.on) { BGM.stop(); return false; }
      BGM.play(S.mode === 'manual' ? S.theme : 'auto');
      return true;
    },

    setVolume: function (v) {
      S.vol = clamp01(v);
      if (musicGain && ctx) {
        var n = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(n);
        musicGain.gain.setValueAtTime(S.vol, n);
      }
    },

    /* 触发提示音/醒目留言时，把 BGM 短暂压低一点，别盖住音效 */
    duck: function (amt, ms) {
      if (!musicGain || !ctx || !S.on) return;
      amt = amt == null ? 0.5 : clamp01(amt);
      var n = ctx.currentTime;
      var low = Math.max(0.0001, S.vol * (1 - amt));
      musicGain.gain.cancelScheduledValues(n);
      musicGain.gain.setValueAtTime(musicGain.gain.value, n);
      musicGain.gain.linearRampToValueAtTime(low, n + 0.06);
      musicGain.gain.linearRampToValueAtTime(S.vol, n + 0.06 + (ms || 350) / 1000);
    },

    /* 启用原作音轨：map = { calm:'assets/bgm/calm.mp3', ... }，titles 可选（仅显示） */
    useTracks: function (map, titles) {
      TRACKS = (map && typeof map === 'object') ? map : null;
      TRACK_TITLE = (titles && typeof titles === 'object') ? titles : {};
      try { console.warn('[NS] BGM.useTracks ' + (TRACKS ? Object.keys(TRACKS).join(',') : 'off')); } catch (e) {}
      return !!TRACKS;
    },

    setMood: setMood,

    /* 现成的音频文件（可选）：一旦用了它，程序化 BGM 就让位 */
    playFile: function (url, loop) {
      if (!ensureCtx()) return false;
      if (!fileEl) {
        fileEl = new Audio();
        fileEl.loop = true;
        try {
          fileNode = ctx.createMediaElementSource(fileEl);
          fileNode.connect(musicGain);
        } catch (e) { return false; }
      }
      fileEl.loop = loop !== false;
      if (fileEl.getAttribute('src') !== url) fileEl.src = url;
      S.mode = 'file';
      S.on = true;
      stopTimer();
      NS_AUDIO.resume();
      var p = fileEl.play();
      if (p && p.catch) p.catch(function () {});
      return true;
    }
  };

  /* 自动播放策略兜底：首次任意手势时解锁 AudioContext。
     （壳的 iframe 与顶层各持一份 document，各自解锁自己那份） */
  (function () {
    function unlock() {
      try { if (NS_AUDIO.ensure()) NS_AUDIO.resume(); } catch (e) {}
      var c = NS_AUDIO.context;
      try { console.warn('[NS] gesture-unlock ctx=' + (c ? c.state : 'null')); } catch (e) {}
      if (!c || c.state === 'running') {
        ['pointerdown', 'touchstart', 'mousedown', 'click', 'keydown'].forEach(function (ev) {
          try { document.removeEventListener(ev, unlock, true); } catch (e) {}
        });
      }
    }
    ['pointerdown', 'touchstart', 'mousedown', 'click', 'keydown'].forEach(function (ev) {
      try { document.addEventListener(ev, unlock, true); } catch (e) {}
    });
  })();

  try { console.warn('[NS] bgm.js ready, AudioContext=' + !!(global.AudioContext || global.webkitAudioContext)); } catch (e) {}
  try {
    document.addEventListener('click', function (e) {
      var t = e.target || {};
      console.warn('[NS] click <' + (t.tagName || '?') + '> id=' + (t.id || '') + ' cls=' + (t.className || '') + ' xy=' + Math.round(e.clientX) + ',' + Math.round(e.clientY));
    }, true);
  } catch (e) {}
  global.NS_AUDIO = NS_AUDIO;
  global.NS_BGM = BGM;
})(window);
