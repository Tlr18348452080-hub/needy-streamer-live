/* =========================================================
 *  ns_stickers.js —— 贴图 / 图库（编辑器 + 直播页共用）
 *  全局：window.NS_STK
 *
 *  · 图库：导入的图片等比压到 ≤512px，转 PNG dataURL 存 localStorage
 *      键 ns_img_v1 → { "img_xxx": "data:image/png;base64,..." }
 *      引用格式："nsimg:img_xxx"
 *      （file:// 下 IndexedDB 不可用，只能走 localStorage，5MB 量级）
 *  · faces 归一化：兼容三种写法
 *      "cho/idle"                            旧：字符串＝素材动画目录
 *      { src:"cho/smile", anim:"float" }     新：素材动画 + 可选 CSS 动效
 *      { src:"nsimg:img_ab12", anim:"float" } 新：导入贴图 + CSS 动效
 *  · 舞台贴纸层：在 .sb-stage 里生成 .sb-stickers（z-index:3，立绘之上、特效之下）
 *      xy 百分比定位 / w 宽度百分比 / anim 动效名 / dur 秒后自动消失（留空＝一直在）
 * ========================================================= */
(function (root) {
  "use strict";

  var KEY_LIB = "ns_img_v1";
  var PREFIX  = "nsimg:";
  var MAXW    = 512;
  var ANIMS   = ["none", "float", "bounce", "sway", "pulse", "shake", "fadeIn"];
  var ANIM_CN = { none: "不动", float: "飘浮", bounce: "弹跳", sway: "摇摆",
                  pulse: "心跳", shake: "抖动", fadeIn: "淡入（只播一次）" };

  /* ---------------- 1. 图库 ---------------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY_LIB) || "{}") || {}; }
    catch (e) { return {}; }
  }
  function save(o) {
    try { localStorage.setItem(KEY_LIB, JSON.stringify(o)); return true; }
    catch (e) { return false; }
  }
  function list() {
    var lib = load();
    return Object.keys(lib).map(function (k) { return { id: k, url: lib[k] }; });
  }
  function count() { return list().length; }
  function get(id) { var lib = load(); return lib[id] || ""; }
  function exists(id) { return !!get(id); }
  function addImg(url) {
    if (!url) return "";
    var lib = load();
    var id = "img_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    lib[id] = url;
    return save(lib) ? id : "";
  }
  function remove(id) {
    var lib = load();
    if (!(id in lib)) return false;
    delete lib[id];
    return save(lib);
  }
  /* 导入一个 File：等比缩到 ≤MAXW，转 PNG dataURL（像素风，关闭平滑） */
  function importFile(file, cb) {
    if (!file) { cb(""); return; }
    var fr = new FileReader();
    fr.onerror = function () { cb(""); };
    fr.onload = function () {
      var im = new Image();
      im.onerror = function () { cb(""); };
      im.onload = function () {
        try {
          var w = im.naturalWidth || 1, h = im.naturalHeight || 1;
          var k = Math.min(1, MAXW / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
          var cv = document.createElement("canvas");
          cv.width = cw; cv.height = ch;
          var g = cv.getContext("2d");
          g.imageSmoothingEnabled = false;
          g.drawImage(im, 0, 0, cw, ch);
          cb(cv.toDataURL("image/png"));
        } catch (e) { cb(""); }
      };
      im.src = String(fr.result || "");
    };
    fr.readAsDataURL(file);
  }

  /* ---------------- 2. faces 归一化 ---------------- */
  function isImported(src) { return String(src == null ? "" : src).indexOf(PREFIX) === 0; }

  function normFace(v) {
    if (v == null || v === "") return null;
    if (typeof v === "string") return { src: v, anim: "none" };
    if (typeof v === "object") {
      return { src: String(v.src || v.img || ""), anim: String(v.anim || "none") };
    }
    return null;
  }
  function faceSrc(v)  { var s = normFace(v); return s ? s.src : ""; }
  function faceAnim(v) { var s = normFace(v); return s ? (s.anim || "none") : "none"; }
  /* lint 用：这个表情是否指向「全屏不透明帧」 */
  function isFullFace(v, FULL) {
    var s = faceSrc(v);
    return !!(s && FULL && FULL.has && FULL.has(s));
  }
  /* 导出用：把三种形态写回最简形式（anim 为空就退回字符串，保持向后兼容） */
  function packFace(v) {
    var s = normFace(v);
    if (!s || !s.src) return "";
    if (!s.anim || s.anim === "none") return s.src;
    return { src: s.src, anim: s.anim };
  }

  /* ---------------- 3. 资源 → 可用 URL ---------------- */
  function baseOf() {
    var A = root.STREAM_ASSETS;
    return (A && A.base) || "assets/";
  }
  function urlOf(src) {
    src = String(src == null ? "" : src);
    if (!src) return "";
    if (isImported(src)) return get(src.slice(PREFIX.length));
    if (/^(data:|https?:|blob:)/.test(src)) return src;
    if (src.charAt(0) === "/" || src.indexOf("../") === 0) return src;
    return baseOf() + src + "/000.png";
  }

  /* ---------------- 4. 舞台贴纸层 ---------------- */
  var layer = null;
  function ensureLayer() {
    if (layer && layer.parentNode) return layer;
    var st = document.querySelector(".sb-stage");
    if (!st) return null;
    layer = st.querySelector(".sb-stickers");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "sb-stickers";
      var fx = st.querySelector(".fx");
      if (fx && fx.parentNode === st) st.insertBefore(layer, fx);
      else st.appendChild(layer);
    }
    return layer;
  }
  function numOr(v, dflt) {
    if (v == null || v === "") return dflt;
    var n = Number(v);
    return isNaN(n) ? dflt : n;
  }
  function showSticker(stk) {
    if (!stk) return null;
    var L = ensureLayer();
    if (!L) return null;
    var url = urlOf(stk.src);
    if (!url) return null;
    var el = document.createElement("div");
    var a = String(stk.anim || "none");
    /* 动效类必须挂在 <img> 上：外层 .sb-sticker 用 transform:translate(-50%,-50%) 定位，
       keyframes 里的 transform 会把它顶掉，挂外层贴纸会跑偏半个身位 */
    el.className = "sb-sticker";
    el.style.left  = numOr(stk.x, 50) + "%";
    el.style.top   = numOr(stk.y, 70) + "%";
    el.style.width = numOr(stk.w, 22) + "%";
    var im = document.createElement("img");
    im.alt = "";
    if (a !== "none" && ANIMS.indexOf(a) > -1) im.className = "sa-" + a;
    im.src = url;
    el.appendChild(im);
    L.appendChild(el);
    var d = numOr(stk.dur, 0);
    if (d > 0) {
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, Math.max(120, d * 1000));
    }
    return el;
  }
  function clearStickers() {
    var L = ensureLayer();
    if (L) while (L.firstChild) L.removeChild(L.firstChild);
  }

  root.NS_STK = {
    KEY_LIB: KEY_LIB, PREFIX: PREFIX, MAXW: MAXW,
    ANIMS: ANIMS, ANIM_CN: ANIM_CN,
    load: load, save: save, list: list, count: count, get: get, exists: exists,
    addImg: addImg, remove: remove, importFile: importFile,
    isImported: isImported, normFace: normFace, faceSrc: faceSrc, faceAnim: faceAnim,
    isFullFace: isFullFace, packFace: packFace,
    baseOf: baseOf, urlOf: urlOf,
    ensureLayer: ensureLayer, showSticker: showSticker, clearStickers: clearStickers
  };
})(typeof window !== "undefined" ? window : this);
