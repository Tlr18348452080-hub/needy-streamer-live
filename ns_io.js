/* =========================================================
 * ns_io.js —— 跨页面文件 IO 助手
 *
 * 壳 App（Android WebView）里没有下载管理器：
 *   · <a download> + URL.createObjectURL 点了没反应
 *   · <input type=file> 不弹选择器（除非实现 onShowFileChooser）
 * 所以统一走这里：
 *   · 导出 → window.NSIO 桥直接落盘（下载/NeedyStreamer）
 *   · 导入 → 直接沿用 <input type=file>，由壳的 onShowFileChooser 弹系统选择器
 * 浏览器/调试环境里 NSIO 不存在，自动回落 <a download>，行为不变。
 *
 * 暴露：window.NS_IO
 *   NS_IO.ready()                          -> 是否原生壳
 *   NS_IO.saveText(name, mime, text)       -> Promise<{ok, where}>
 *   NS_IO.saveBlob(name, mime, blob)       -> Promise<{ok, where}>  （分块，适合录屏）
 *   NS_IO.where()                          -> 落点描述文案
 * ========================================================= */
(function (g) {
  "use strict";

  var CHUNK = 512 * 1024; // 每块 512KB，base64 后约 700KB，安全
  var WHERE_NATIVE = "下载/NeedyStreamer";

  /* 是否处于原生壳 */
  function ready() {
    try {
      return !!(g.NSIO && typeof g.NSIO.platform === "function");
    } catch (e) {
      return false;
    }
  }

  /* 浏览器回落：老式 <a download> */
  function fallback(name, blob) {
    var a = document.createElement("a");
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 2000);
  }

  function where() {
    return ready() ? WHERE_NATIVE : "浏览器下载";
  }

  /* ---- 文本落盘 ---- */
  function saveText(name, mime, text) {
    var s = (text == null) ? "" : String(text);
    mime = mime || "text/plain;charset=utf-8";
    if (ready()) {
      var ok = false;
      try {
        ok = !!g.NSIO.saveText(name, mime, s);
      } catch (e) {
        ok = false;
      }
      if (ok) return Promise.resolve({ ok: true, where: WHERE_NATIVE });
    }
    fallback(name, new Blob([s], { type: mime }));
    return Promise.resolve({ ok: true, where: "浏览器下载" });
  }

  /* ---- 二进制分块落盘（录屏 webm 走这条） ---- */
  function saveBlob(name, mime, blob) {
    mime = mime || "application/octet-stream";
    if (!ready()) {
      fallback(name, blob);
      return Promise.resolve({ ok: true, where: "浏览器下载" });
    }
    return new Promise(function (resolve) {
      var h = 0;
      try {
        h = g.NSIO.beginFile(name, mime);
      } catch (e) {
        h = 0;
      }
      if (!h || h <= 0) {
        // 桥开不了文件：回落浏览器下载，别让用户白录一场
        fallback(name, blob);
        resolve({ ok: true, where: "浏览器下载（回落）" });
        return;
      }

      var off = 0;
      function abort() {
        try { g.NSIO.endFile(h); } catch (e) {}
        resolve({ ok: false, where: "" });
      }
      function next() {
        if (off >= blob.size) {
          var w = "";
          try { w = g.NSIO.endFile(h) || ""; } catch (e) { w = ""; }
          resolve({ ok: true, where: w || WHERE_NATIVE });
          return;
        }
        var slice = blob.slice(off, off + CHUNK);
        off += CHUNK;
        var fr = new FileReader();
        fr.onload = function () {
          var s = String(fr.result);
          var i = s.indexOf(",");
          var ok = false;
          try {
            ok = !!g.NSIO.appendChunk(h, i >= 0 ? s.slice(i + 1) : s);
          } catch (e) {
            ok = false;
          }
          if (!ok) { abort(); return; }
          next();
        };
        fr.onerror = abort;
        fr.readAsDataURL(slice);
      }
      next();
    });
  }

  g.NS_IO = {
    ready: ready,
    where: where,
    saveText: saveText,
    saveBlob: saveBlob
  };
})(window);
