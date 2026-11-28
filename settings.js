/* =========================================================
 *  NEEDY STUDIO · settings.js
 *  全局设置：一处存、多处读（shell.html / index.html / editor.html 共用）
 *  存储键：ns_settings
 * ========================================================= */
(function () {
  "use strict";

  var KEY = "ns_settings";

  var DEFAULTS = {
    bgmOn: true,        // 进直播台自动起 BGM
    bgmVol: 55,         // 0-100
    animFps: 0,         // 0 = 用 assets.js 的默认值
    keepScreenOn: true,
    autoPlay: false,    // 打开直播台是否自动 PLAY
    lastView: "live",   // 上次停留的页签
    firstRun: true,

    /* —— ⑥ B站弹幕源（方案A：真人评论当弹幕） —— */
    biliBv: "",        // B站视频 BV / AV 号；留空 = 用本地假评论池
    biliMix: 100       // 真评论占比 0-100（调试用）
  };

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return {};
      var o = JSON.parse(raw);
      return (o && typeof o === "object") ? o : {};
    } catch (e) {
      return {};
    }
  }

  function write(o) {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
      return true;
    } catch (e) {
      return false;
    }
  }

  var NS_SET = {
    KEY: KEY,
    defaults: DEFAULTS,

    all: function () {
      var o = read();
      var out = {};
      var k;
      for (k in DEFAULTS) if (DEFAULTS.hasOwnProperty(k)) out[k] = DEFAULTS[k];
      for (k in o) if (o.hasOwnProperty(k)) out[k] = o[k];
      return out;
    },

    get: function (k) {
      var o = read();
      if (o.hasOwnProperty(k)) return o[k];
      return DEFAULTS.hasOwnProperty(k) ? DEFAULTS[k] : undefined;
    },

    set: function (k, v) {
      var o = read();
      o[k] = v;
      return write(o);
    },

    patch: function (obj) {
      var o = read();
      for (var k in obj) if (obj.hasOwnProperty(k)) o[k] = obj[k];
      return write(o);
    },

    reset: function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      return true;
    },

    /* 把设置落到「当前页面」上：帧率覆盖 + BGM 音量
     * index.html 在 app.js 启动后调用它即可生效。 */
    apply: function () {
      var s = this.all();

      try {
        if (s.animFps && window.STREAM_ASSETS && window.STREAM_ASSETS.animFps !== undefined) {
          window.STREAM_ASSETS.animFps = Number(s.animFps) || window.STREAM_ASSETS.animFps;
        }
      } catch (e) {}

      try {
        if (window.NS_BGM && typeof window.NS_BGM.setVolume === "function") {
          window.NS_BGM.setVolume((Number(s.bgmVol) || 0) / 100);
        }
      } catch (e) {}

      try {
        document.documentElement.setAttribute("data-animfps", String(s.animFps || ""));
      } catch (e) {}

      return s;
    },

    /* 给设置页用的「设置项清单」描述（shell.html 渲染用） */
    schema: function () {
      return [
        {
          key: "bgmOn", type: "bool", label: "进直播台自动起 BGM",
          hint: "浏览器策略要求一次用户手势；这里只决定「PLAY 时要不要一起响」"
        },
        {
          key: "bgmVol", type: "range", min: 0, max: 100, label: "BGM 音量",
          hint: "0 = 静音；也可在直播台用滑杆临时调"
        },
        {
          key: "animFps", type: "select", label: "立绘帧率",
          options: [
            { v: 0, t: "跟随素材默认（6）" },
            { v: 4, t: "4 帧/秒 · 省电" },
            { v: 6, t: "6 帧/秒" },
            { v: 8, t: "8 帧/秒" },
            { v: 10, t: "10 帧/秒 · 顺滑" },
            { v: 12, t: "12 帧/秒 · 最急" }
          ],
          hint: "数值越大越顺，越费电"
        },
        {
          key: "autoPlay", type: "bool", label: "打开直播台自动 PLAY",
          hint: "省一次点击；但会直接烧性能"
        },
        {
          key: "keepScreenOn", type: "bool", label: "演出时保持屏幕常亮",
          hint: "套壳 App 内有效"
        },
        {
          key: "biliBv", type: "text", group: "bili",
          label: "B站视频 BV / AV 号",
          placeholder: "BV1GJ411x7h7 或 av80433022",
          hint: "填了就启用真人评论弹幕；留空 = 本地假评论池"
        },
        {
          key: "biliMix", type: "range", min: 0, max: 100, group: "bili",
          label: "真人评论占比 %",
          hint: "100 = 全真。0 = 全假（调试用）"
        }
      ];
    }
  };

  window.NS_SET = NS_SET;
})();