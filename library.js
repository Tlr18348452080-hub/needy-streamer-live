/* =========================================================
 *  NEEDY STUDIO · library.js
 *  作品库（仓库）：把剧本 + 表情映射存进 localStorage，随时翻出来重播。
 *  纯前端、零依赖，供 shell.html / index.html / editor.html 共用。
 *
 *  存储键：
 *    ns_library     —— 作品库本体 { v, items:[Work] }
 *    ns_play_work   —— 「仓库 → 直播台」的一次性投递（index.html 启动时读取）
 *
 *  Work 结构：
 *    { id, name, note, source, script, faces, createdAt, updatedAt }
 * ========================================================= */
(function () {
  "use strict";

  var KEY_LIB = "ns_library";
  var KEY_PLAY = "ns_play_work";
  var VERSION = 1;

  /* ---------------- 存储读写 ---------------- */

  function blank() {
    return { v: VERSION, items: [] };
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY_LIB);
      if (!raw) return blank();
      var o = JSON.parse(raw);
      if (!o || !Array.isArray(o.items)) return blank();
      return o;
    } catch (e) {
      return blank();
    }
  }

  function write(o) {
    try {
      localStorage.setItem(KEY_LIB, JSON.stringify(o));
      return true;
    } catch (e) {
      // 多半是配额爆了
      return false;
    }
  }

  function uid() {
    return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function stamp(t) {
    var d = new Date(t || Date.now());
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  /* ---------------- 体积估算 ---------------- */

  function sizeOf(item) {
    try {
      return JSON.stringify(item).length;
    } catch (e) {
      return 0;
    }
  }

  function usage() {
    var o = read();
    var n = 0;
    for (var i = 0; i < o.items.length; i++) n += sizeOf(o.items[i]);
    return { bytes: n, count: o.items.length, pretty: (n / 1024).toFixed(1) + " KB" };
  }

  /* ---------------- 主对象 ---------------- */

  var NS_LIB = {
    VERSION: VERSION,
    KEY: KEY_LIB,
    PLAY_KEY: KEY_PLAY,

    /* --- 查询 --- */
    list: function () {
      var items = read().items.slice();
      items.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      return items;
    },

    count: function () {
      return read().items.length;
    },

    get: function (id) {
      var items = read().items;
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === id) return items[i];
      }
      return null;
    },

    /* --- 写入 --- */
    //  opt: { id?, name?, note?, source?, script, faces }
    save: function (opt) {
      opt = opt || {};
      var o = read();
      var now = Date.now();
      var id = opt.id || uid();
      var item = {
        id: id,
        name: opt.name || ("未命名作品 " + stamp(now)),
        note: opt.note || "",
        source: opt.source || "manual",
        script: opt.script || null,
        faces: opt.faces || null,
        createdAt: now,
        updatedAt: now
      };

      var idx = -1;
      for (var i = 0; i < o.items.length; i++) {
        if (o.items[i].id === id) { idx = i; break; }
      }
      if (idx >= 0) {
        item.createdAt = o.items[idx].createdAt || now;
        o.items[idx] = item;
      } else {
        o.items.unshift(item);
      }
      if (o.items.length > 200) o.items.length = 200; // 防手滑存爆
      write(o);
      return item;
    },

    rename: function (id, name) {
      var o = read();
      for (var i = 0; i < o.items.length; i++) {
        if (o.items[i].id === id) {
          o.items[i].name = name;
          o.items[i].updatedAt = Date.now();
        }
      }
      return write(o);
    },

    setNote: function (id, note) {
      var o = read();
      for (var i = 0; i < o.items.length; i++) {
        if (o.items[i].id === id) {
          o.items[i].note = note;
          o.items[i].updatedAt = Date.now();
        }
      }
      return write(o);
    },

    remove: function (id) {
      var o = read();
      var out = [];
      for (var i = 0; i < o.items.length; i++) {
        if (o.items[i].id !== id) out.push(o.items[i]);
      }
      o.items = out;
      return write(o);
    },

    clear: function () {
      return write(blank());
    },

    /* --- 从「当前页面」抓一份剧本 --- */
    //  index.html 装着 STREAM_SCRIPT / STREAM_ASSETS.faces；
    //  editor.html 会把当前编辑结果写进 ns_live_bundle，这里做兜底。
    capture: function () {
      var script = null, faces = null, source = "file";

      try {
        if (window.STREAM_SCRIPT) { script = window.STREAM_SCRIPT; source = "live"; }
        if (window.STREAM_ASSETS && window.STREAM_ASSETS.faces) {
          faces = window.STREAM_ASSETS.faces;
        }
      } catch (e) {}

      if (!script) {
        try {
          var raw = localStorage.getItem("ns_live_bundle");
          if (raw) {
            var b = JSON.parse(raw);
            if (b && b.script) { script = b.script; source = "editor"; }
            if (b && b.faces) faces = b.faces;
          }
        } catch (e) {}
      }
      return { script: script, faces: faces, source: source };
    },

    /* --- 存「当前页面」的东西进仓库 --- */
    saveCurrent: function (name) {
      var c = this.capture();
      if (!c.script) return null;
      return this.save({
        name: name || (c.script.meta && c.script.meta.title) || null,
        source: c.source,
        script: c.script,
        faces: c.faces
      });
    },

    /* --- 仓库 → 直播台：投递并让调用方跳转 --- */
    play: function (id) {
      var it = this.get(id);
      if (!it) return false;
      try {
        localStorage.setItem(KEY_PLAY, JSON.stringify({
          id: it.id,
          name: it.name,
          script: it.script,
          faces: it.faces,
          at: Date.now()
        }));
        return true;
      } catch (e) {
        return false;
      }
    },

    takePlay: function () {
      try {
        var raw = localStorage.getItem(KEY_PLAY);
        if (!raw) return null;
        localStorage.removeItem(KEY_PLAY);
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },

    peekPlay: function () {
      try {
        var raw = localStorage.getItem(KEY_PLAY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },

    /* --- 导入 / 导出 --- */
    exportAll: function () {
      return JSON.stringify({ v: VERSION, exportedAt: Date.now(), items: read().items }, null, 2);
    },

    importAll: function (jsonText, merge) {
      var o = read();
      var incoming;
      try {
        incoming = JSON.parse(jsonText);
      } catch (e) {
        return { ok: false, error: "JSON 解析失败" };
      }
      var arr = null;
      if (Array.isArray(incoming)) arr = incoming;
      else if (incoming && Array.isArray(incoming.items)) arr = incoming.items;
      else if (incoming && incoming.script) arr = [incoming]; // 单份 config.js 也能吃
      if (!arr) return { ok: false, error: "没找到作品数据" };

      var added = 0;
      var base = merge ? o.items : [];
      var seen = {};
      for (var i = 0; i < base.length; i++) seen[base[i].id] = 1;

      for (var j = 0; j < arr.length; j++) {
        var w = arr[j];
        if (!w || !w.script) continue;
        var id = w.id && !seen[w.id] ? w.id : uid();
        var now = Date.now();
        if (!seen[id]) {
          base.unshift({
            id: id,
            name: w.name || (w.script.meta && w.script.meta.title) || ("导入作品 " + stamp(now)),
            note: w.note || "",
            source: "import",
            script: w.script,
            faces: w.faces || null,
            createdAt: w.createdAt || now,
            updatedAt: now
          });
          seen[id] = 1;
          added++;
        }
      }
      write({ v: VERSION, items: base });
      return { ok: true, added: added };
    },

    /* --- 杂项 --- */
    usage: usage,
    stamp: stamp,

    version1Migrate: function () {
      // 预留：以后结构升级时在这里搬数据
      return read().v;
    }
  };

  window.NS_LIB = NS_LIB;
})();
