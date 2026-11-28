/* ============================================================
 *  bgm_ui.js —— 直播台「选曲 / 导入」扩展面板
 *  ── 只读 window.NS_BGM 的现成 API（play / playFile / themeList /
 *     themeName / boot / mode / theme / auto），不改动 bgm.js / app.js。
 *
 *  · 选曲：把某主题设为 manual 模式（锁定，不再随心情自动切）
 *  · 自动：恢复 mode='auto'（随心情/压力切歌）
 *  · 导入：本地音频 → objectURL → playFile 覆盖播放（本次会话有效）
 *  · 记住上次选曲：localStorage['ns_bgm_pref']
 * ============================================================ */
(function () {
  var B = window.NS_BGM;
  if (!B || !B.themeList) return;

  var PREF_KEY = 'ns_bgm_pref';
  var picker = document.getElementById('bgmPicker');
  var btnPick = document.getElementById('btnBgmPick');
  var fileIn = document.getElementById('bgmFile');
  var nowEl = document.getElementById('bgmNow');
  if (!picker || !btnPick) return;

  var custom = null; /* { name, url } —— 本次会话导入的曲目（objectURL 不持久化） */

  function readPref() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY) || 'null') || {}; }
    catch (e) { return {}; }
  }
  function writePref(o) {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(o)); } catch (e) {}
  }
  function setNow(txt) { if (nowEl) nowEl.textContent = txt || '—'; }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '"' }[c];
    });
  }

  function render() {
    var themes = B.themeList();
    var cur = B.theme;
    var auto = !!B.auto;
    var h = '<div class="bgm-picker-head">背景音乐</div>';
    h += '<button class="bgm-item' + (auto ? ' on' : '') + '" data-auto="1">🔄 自动跟随剧情</button>';
    themes.forEach(function (k) {
      var on = (!auto && cur === k && B.mode !== 'file');
      h += '<button class="bgm-item' + (on ? ' on' : '') + '" data-theme="' + k + '">♪ ' + esc(B.themeName(k)) + '</button>';
    });
    if (custom) {
      h += '<button class="bgm-item' + (B.mode === 'file' ? ' on' : '') + '" data-custom="1">📁 ' + esc(custom.name) + '</button>';
    }
    h += '<div class="bgm-picker-tip">选一首 = 锁定；「自动」= 随心情/压力切歌</div>';
    picker.innerHTML = h;
  }
  function open() { picker.hidden = false; render(); }
  function close() { picker.hidden = true; }

  btnPick.addEventListener('click', function (e) {
    e.stopPropagation();
    if (picker.hidden) open(); else close();
  });

  picker.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button.bgm-item') : null;
    if (!b) return;
    e.stopPropagation();
    if (b.getAttribute('data-auto')) {
      B.play('auto');
      writePref({ mode: 'auto', theme: '' });
      setNow('自动');
    } else if (b.getAttribute('data-theme')) {
      var k = b.getAttribute('data-theme');
      B.play(k);
      writePref({ mode: 'manual', theme: k });
      setNow(B.themeName(k));
    } else if (b.getAttribute('data-custom') && custom) {
      B.playFile(custom.url, true);
      setNow(custom.name);
    }
    close();
  });

  /* 点面板外收起 */
  document.addEventListener('click', function (e) {
    if (picker.hidden) return;
    if (picker.contains(e.target) || e.target === btnPick) return;
    close();
  });

  if (fileIn) {
    fileIn.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (custom && custom.url) { try { URL.revokeObjectURL(custom.url); } catch (er) {} }
      custom = { name: f.name.replace(/\.[^.]+$/, '') || '导入曲目', url: URL.createObjectURL(f) };
      B.playFile(custom.url, true);
      setNow(custom.name);
      render();
      close();
    });
  }

  /* 启动：恢复上次选曲（只预置模式，不强制出声，避开自动播放限制） */
  function applyPref() {
    var p = readPref();
    if (p && p.mode === 'manual' && p.theme && B.themeList().indexOf(p.theme) > -1) {
      try { B.boot({ mode: 'manual', theme: p.theme }); } catch (e) {}
      setNow(B.themeName(p.theme));
    }
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(applyPref, 300);
  } else {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(applyPref, 300); });
  }
})();
