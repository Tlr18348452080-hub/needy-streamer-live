/* =========================================================
 *  NEEDY STUDIO · bili.js
 *  ⑥ 方案 A：B站真人评论 → 直播间弹幕流
 *
 *  性质：只读 / 匿名 / 不需要 cookie / 不需要 wbi 签名 / 不需要 Referer
 *  依赖：XMLHttpRequest（file:// 页面已由 MainActivity 打开 universal access）
 *  不依赖：任何 Java 侧改动、任何新的原生权限
 *
 *  接法：
 *    1) 设置页填「B站视频 BV / AV 号」
 *    2) app.js 的 emitBurst() 会先问 NS_BILI.take(pool)
 *       —— 有真评论就用真的，没有就静默回落本地假评论池（离线兜底）
 *
 *  实测通过的接口（curl 十发全 code:0）：
 *    稿件信息  https://api.bilibili.com/x/web-interface/view?bvid=<BV>
 *    评论区    https://api.bilibili.com/x/v2/reply?type=1&oid=<aid>&pn=<页>&ps=20&sort=2
 *
 *  安全：文字一律走 textContent 注入，不碰 innerHTML；表情码 / 换行 / 超长全部清洗。
 * ========================================================= */
(function () {
  "use strict";

  var API_REPLY = "https://api.bilibili.com/x/v2/reply";
  var API_VIEW  = "https://api.bilibili.com/x/web-interface/view";
  var CACHE_KEY = "ns_bili_cache_v1";
  var PAGE_SIZE = 20;
  var MAX_PAGE  = 50;      /* 只在前 50 页（≈1000 条）里随机取，避开深页空页 */
  var CACHE_MAX = 150;

  var S = {
    on: false, bv: "", aid: 0, title: "",
    queue: [], used: {}, total: 0, page: 0,
    fetching: false, served: 0, err: ""
  };

  /* ---------- 0. bvid → aid（纯本地算法，不联网） ---------- */
  var B58 = "fZodR9XQDSUm21yCkr6zBqiveYah8bt4xsWpHnJE7jL5VG3guMTKNPAwcF";
  var B58I = {};
  for (var i0 = 0; i0 < B58.length; i0++) B58I[B58.charAt(i0)] = i0;
  var XOR = 177451812, ADD = 8728348608, POS = [11, 10, 3, 8, 4, 6];

  function bv2av(s) {
    if (!/^BV[0-9A-Za-z]{10}$/.test(s)) return 0;
    var r = 0;
    for (var i = 0; i < 6; i++) {
      var c = B58I[s.charAt(POS[i])];
      if (c === undefined) return 0;
      r += c * Math.pow(58, i);
    }
    var av = (r - ADD) ^ XOR;
    return av > 0 ? av : 0;
  }

  function parseId(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return null;
    var m = s.match(/BV[0-9A-Za-z]{10}/);
    if (m) return { bv: m[0], aid: bv2av(m[0]) };
    var m2 = s.match(/(?:av|AV)(\d{3,})/);
    if (m2) return { bv: "av" + m2[1], aid: parseInt(m2[1], 10) };
    if (/^\d{3,}$/.test(s)) return { bv: "av" + s, aid: parseInt(s, 10) };
    return null;
  }

  /* ---------- 1. 底层请求（XHR，file:// 下已验证可行） ---------- */
  function xhrGet(url, cb) {
    var x;
    try { x = new XMLHttpRequest(); } catch (e) { cb("无法发起请求"); return; }
    try {
      x.open("GET", url, true);
      x.timeout = 12000;
      try { x.overrideMimeType("text/plain; charset=utf-8"); } catch (e1) {}
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if (x.status < 200 || x.status >= 300) { cb("HTTP " + x.status); return; }
        var j = null;
        try { j = JSON.parse(x.responseText); } catch (e2) { j = null; }
        if (!j) { cb("返回不是 JSON"); return; }
        if (j.code !== 0) { cb("B站 code=" + j.code + " " + (j.message || "")); return; }
        cb(null, j.data || {});
      };
      x.ontimeout = function () { cb("请求超时"); };
      x.onerror = function () { cb("网络错误（检查联网 / INTERNET 权限）"); };
      x.send(null);
    } catch (e3) { cb("请求异常：" + e3.message); }
  }

  /* ---------- 2. 清洗：表情码 / 换行 / 超长 / 空 ---------- */
  var RX_EMO = /\[[^\[\]]{1,14}\]/g;

  function clean(t) {
    return String(t == null ? "" : t)
      .replace(RX_EMO, "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function normalize(r) {
    if (!r || !r.content) return null;
    var t = clean(r.content.message);
    if (t.length < 2) return null;                 /* 过滤「？」「签到」这类 */
    if (t.length > 60) t = t.slice(0, 59) + "…";
    var m = r.member || {};
    var u = String(m.uname || m.name || "").trim();
    if (!u) u = "路人";                            /* 名字缺失回落 */
    if (u.length > 14) u = u.slice(0, 13) + "…";
    return {
      user: u, text: t,
      key: String(r.rpid_str || r.rpid || (u + "|" + t))
    };
  }

  function push(n) {
    if (!n || S.used[n.key]) return 0;
    S.used[n.key] = 1;
    S.queue.push({ user: n.user, text: n.text });
    return 1;
  }

  function ingest(data) {
    var added = 0, reps = (data && data.replies) || [], i, k, n, sub;
    for (i = 0; i < reps.length; i++) {
      n = normalize(reps[i]);
      if (n) added += push(n);
      sub = reps[i].replies || [];                 /* 楼中楼也薅一把，量更足 */
      for (k = 0; k < sub.length; k++) {
        n = normalize(sub[k]);
        if (n) added += push(n);
      }
    }
    if (data && data.page && data.page.count) S.total = data.page.count;
    return added;
  }

  /* ---------- 3. 抓页 / 补货 ---------- */
  function randPage() {
    var tp = Math.ceil((S.total || PAGE_SIZE) / PAGE_SIZE);
    var cap = Math.min(MAX_PAGE, Math.max(1, tp));
    return 1 + Math.floor(Math.random() * cap);
  }

  function fetchPage(pn, cb) {
    if (!S.aid) { if (cb) cb("没有 aid"); return; }
    var url = API_REPLY + "?type=1&oid=" + S.aid +
              "&pn=" + pn + "&ps=" + PAGE_SIZE + "&sort=2&nohot=0";
    xhrGet(url, function (err, data) {
      if (err) { S.err = err; if (cb) cb(err); return; }
      var n = ingest(data);
      S.page = pn;
      if (n > 0) S.err = "";
      if (cb) cb(null, n);
    });
  }

  function refill(need, done) {
    if (S.fetching || !S.aid) { if (done) done(); return; }
    S.fetching = true;
    var tries = 0;
    (function loop() {
      if (S.queue.length >= need || tries >= 4) {
        S.fetching = false;
        if (done) done();
        return;
      }
      tries++;
      fetchPage(randPage(), function () { loop(); });
    })();
  }

  /* ---------- 4. 缓存（下次秒出 + 断网兜底） ---------- */
  function saveCache() {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        aid: S.aid, bv: S.bv, title: S.title, total: S.total, ts: Date.now(),
        q: S.queue.slice(0, CACHE_MAX)
      }));
    } catch (e) {}
  }

  function loadCache(aid) {
    try {
      var j = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (!j || j.aid !== aid || !j.q || !j.q.length) return 0;
      var n = 0, i, it, key;
      for (i = 0; i < j.q.length; i++) {
        it = j.q[i];
        key = "c|" + it.user + "|" + it.text;
        if (S.used[key]) continue;
        S.used[key] = 1;
        S.queue.push({ user: it.user, text: it.text });
        n++;
      }
      if (j.total) S.total = j.total;
      if (j.title) S.title = j.title;
      return n;
    } catch (e) { return 0; }
  }

  /* ---------- 5. 对外接口 ---------- */
  function mixPct() {
    try {
      var v = window.NS_SET ? NS_SET.get("biliMix") : 100;
      if (v === undefined || v === null || v === "") return 100;
      return Math.max(0, Math.min(100, Number(v) || 0));
    } catch (e) { return 100; }
  }

  /* app.js 的 emitBurst 每条评论问一次；返回 null 就是「这条用假的」 */
  function take(pool) {
    if (!S.on || !S.aid) return null;
    if (pool === "sc") return null;                /* 醒目留言保持剧本（真评论里没有付费条） */
    if (Math.random() * 100 >= mixPct()) return null;
    if (S.queue.length < 3) refill(40, null);
    if (!S.queue.length) return null;
    S.served++;
    return S.queue.shift();
  }

  function start(raw) {
    var p = parseId(raw);
    if (!p || !(p.aid > 0)) {
      S.on = false; S.aid = 0; S.bv = "";
      S.err = "编号看不懂（示例 BV1GJ411x7h7 或 av80433022）";
      return false;
    }
    S.on = true; S.bv = p.bv; S.aid = p.aid; S.title = "";
    S.queue = []; S.used = {}; S.total = 0; S.served = 0; S.err = "";
    loadCache(S.aid);                              /* 先吃缓存，界面不空 */

    var kicked = false;
    function kick() {
      if (kicked) return;
      kicked = true;
      refill(60, function () { saveCache(); });
    }

    if (S.bv.indexOf("BV") === 0) {
      /* 本地算法万一失手，用官方接口纠一次 aid（1 次请求，3.5s 兜底） */
      var t = setTimeout(kick, 3500);
      xhrGet(API_VIEW + "?bvid=" + S.bv, function (err, data) {
        clearTimeout(t);
        if (!err && data && data.aid) {
          S.aid = data.aid;
          S.title = data.title || "";
          if (data.stat && data.stat.reply) S.total = data.stat.reply;
        }
        kick();
      });
    } else {
      kick();
    }
    return true;
  }

  function status() {
    return {
      on: S.on, bv: S.bv, aid: S.aid, title: S.title, total: S.total,
      cached: S.queue.length, served: S.served, page: S.page, err: S.err
    };
  }

  window.NS_BILI = {
    start: start,
    stop: function () { S.on = false; },
    take: take,
    ready: function () { return !!(S.on && S.aid); },
    status: status,
    bv2av: bv2av,
    parseId: parseId,
    /* 控制台自检：NS_BILI.probe("BV1GJ411x7h7", console.log) */
    probe: function (raw, cb) {
      var p = parseId(raw);
      if (!p || !(p.aid > 0)) { if (cb) cb("编号无效"); return; }
      xhrGet(API_REPLY + "?type=1&oid=" + p.aid + "&pn=1&ps=3&sort=2",
        function (err, data) {
          if (err) { if (cb) cb(err); return; }
          var reps = (data.replies || []).map(normalize).filter(Boolean);
          if (cb) cb(null, {
            aid: p.aid,
            count: data.page ? data.page.count : 0,
            sample: reps
          });
        });
    }
  };

  /* ---------- 6. 开播自动接入（读设置页填的 BV 号） ---------- */
  function autoStart() {
    var raw = "";
    try { raw = (window.NS_SET ? NS_SET.get("biliBv") : "") || ""; } catch (e) {}
    raw = String(raw).trim();
    if (!raw) { S.on = false; return; }
    start(raw);

    var t = 0;
    var iv = setInterval(function () {
      t++;
      var st = status();
      if (!window.NS_SYS) { if (t > 24) clearInterval(iv); return; }
      if (st.cached > 0 || st.err || t > 24) {
        clearInterval(iv);
        if (st.on && st.err === "" && st.cached > 0) {
          NS_SYS("📡 B站评论源已接入 " + st.bv +
                 (st.title ? "《" + st.title + "》" : "") +
                 " · 池中 " + st.cached + " 条 / 共 " + st.total + " 条");
        } else if (st.err) {
          NS_SYS("📡 B站评论源没接上：" + st.err + "（本场回落本地假评论）");
        }
      }
    }, 500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoStart);
  } else {
    autoStart();
  }
})();
