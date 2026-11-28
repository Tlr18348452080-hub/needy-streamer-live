/* =========================================================
 *  ai.js —— 「✨ AI生成剧情」核心
 *  ---------------------------------------------------------
 *  职责：
 *    1) 让大模型只产出「骨架」（标题/主题/节拍/弹幕/用户名/SC）
 *    2) 由本地确定性展开成完整 timeline（对齐 duration、补齐池子）
 *
 *  为什么不让模型直接写完整 timeline？
 *    glm-4-flash 属于「小快灵」型，喂它「给我 40 条事件」它只给 19 条，
 *    还会漏字段。但让它写 10 个节拍却是稳的（实测 3 轮验证）。
 *    所以：模型负责「想」，本地负责「拼」。
 *
 *  依赖：api_key.js（window.NS_AI_CONFIG）
 *  暴露：window.NS_AI
 *    NS_AI.ready()                       -> 是否已配置 Key
 *    NS_AI.generate(topic, duration)     -> Promise<{skeleton, usage, topic}>
 *    NS_AI.expand(skeleton, duration)    -> STREAM_SCRIPT
 *    NS_AI.buildPrompt(topic, duration)  -> messages
 *    NS_AI.safeJSON(text)                -> object
 * ========================================================= */
(function (g) {
  "use strict";

  var CFG     = g.NS_AI_CONFIG || {};
  var BASE    = CFG.base || "https://open.bigmodel.cn/api/paas/v4";
  var URL_CHAT = BASE.replace(/\/+$/, "") + "/chat/completions";
  var MODEL   = CFG.model || "glm-4-flash";
  var TIMEOUT = CFG.timeout || 60000;

  /* ---------------- 词典 ---------------- */
  var FACES = ["normal", "smile", "laugh", "surprise", "panic", "angry", "sad", "cry",
               "love", "wink", "dead", "thinking", "smug", "sparkle", "scared", "serious"];
  var NEG = { cry: 1, sad: 1, panic: 1, dead: 1, scared: 1, angry: 1 };
  var POS = { love: 1, sparkle: 1 };
  var POSF = { laugh: 1, smile: 1, wink: 1 };
  var AMOUNTS = [30, 100, 300, 1000, 3000, 5000];

  /* 本地兜底池：模型给不够时合并进来，保证「刷屏」永远有内容 */
  var DEF_POOLS = {
    hype : ["草", "可爱", "来了来了", "awsl", "笑死", "前排", "超天酱——！", "我又来了", "直播开啦", "这里这里"],
    love : ["喜欢你", "和我结婚！", "嫁给我吧", "老婆", "永远支持你", "我推！！", "最喜欢了", "心动了"],
    weird: ["我是你邻居", "刚刚那个是不是你", "报警了", "已截图", "你在看吗", "我梦到过这个"],
    hate : ["无聊", "就这？", "取关了", "不如隔壁", "这是在播什么", "有够吵", "睡了"],
    sc   : ["加油！", "买点好吃的", "谢谢你陪我", "今晚也辛苦了", "继续播下去吧", "别熬夜啊"]
  };
  var DEF_USERS = ["名無しの観測者", "海月", "404_not_found", "深夜の猫", "ユメ", "タピオカ",
                   "三日月", "透明な魚", "眠れない人", "落書き", "みかん箱", "空っぽ"];

  /* 没给主题时随机挑一个 */
  var TOPICS = [
    "深夜睡不着，想找人聊聊天",
    "今天被弹幕骂了，但还是要坚持播下去",
    "唱一首跑调的歌给观众听",
    "聊聊最近做的奇怪的梦",
    "观众送的礼物让自己想起了什么",
    "今天直播迟到了，该怎么道歉",
    "分享一件最近很开心的小事",
    "半夜三更突然想聊心事"
  ];

  /* ---------------- 小工具 ---------------- */
  function trim(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, ""); }
  function uniq(arr, cap) {
    var out = [], seen = Object.create(null);
    if (!arr || !arr.length) return out;
    for (var i = 0; i < arr.length; i++) {
      var s = trim(arr[i]);
      if (s && !seen["|" + s]) { seen["|" + s] = 1; out.push(s); }
    }
    return cap ? out.slice(0, cap) : out;
  }
  function r10(v) { return Math.round(v * 10) / 10; }
  function amt(v) { v = +v; return AMOUNTS.indexOf(v) > -1 ? v : 3000; }
  function isPlaceholder(s) { return !s || s.indexOf("用户名") > -1 || s.indexOf("网名") > -1; }
  function pickTopic() { return TOPICS[Math.floor(Math.random() * TOPICS.length)]; }
  function ready() { return !!(CFG.key && String(CFG.key).length > 10); }

  /* ---------------- 1. 组 prompt ---------------- */
  function buildPrompt(topic, duration) {
    var D = Math.round(+duration || 90);
    var SYS = [
      "你是直播剧本策划。只输出一个 JSON 对象：不要解释、不要 markdown 围栏、不要注释。",
      "结构：",
      '{"title":"直播标题","theme":"一句话主题",' +
      '"beats":[{"face":"thinking","say":"台词"}],' +
      '"comments":["弹幕1","弹幕2"],' +
      '"sc":[{"user":"观众名","amount":3000,"text":"醒目留言"}],' +
      '"pools":{"hype":[],"love":[],"weird":[],"hate":[],"sc":[]},' +
      '"users":["网名1","网名2"]}',
      "要求：",
      "1) face 只能取：" + FACES.join(","),
      "2) beats 给 10~14 个，按时间顺序，构成完整剧情弧线：" +
        "开场→兴奋→被黑粉攻击→低落→被 SC 治愈→收尾",
      "3) say 是口语化中文台词，每句 8~28 字。角色：深夜直播女孩，傲娇、缺爱、" +
        "想被关注，嘴上要强其实很黏人",
      "4) comments 给 8~12 条像真实观众的弹幕（其中 2~3 条黑粉/阴阳怪气，其余捧场）",
      "5) sc 给 1~2 条，amount 用 30 / 100 / 300 / 1000 / 3000 之一",
      "6) pools 五类各给 3~5 条短句（尽力即可）；users 给 10~14 个像真人的中日文网名，" +
        "禁止「用户名1」这种占位",
      "7) 不要出现结构以外的字段，不要有多余文字"
    ].join("\n");
    var USER = "给「超天酱」(@cho_ten_chan) 策划一场 " + D +
               " 秒的深夜杂谈直播，主题：" + topic + "。";
    return [{ role: "system", content: SYS }, { role: "user", content: USER }];
  }

  /* ---------------- 2. 请求 ---------------- */
  function chat(messages, opt) {
    opt = opt || {};
    return new Promise(function (resolve, reject) {
      if (!ready()) { reject(new Error("未配置 API Key，请检查 api_key.js")); return; }
      var xhr = new XMLHttpRequest();
      xhr.open("POST", URL_CHAT, true);
      xhr.timeout = TIMEOUT;
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.setRequestHeader("Authorization", "Bearer " + CFG.key);
      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) {
          var d;
          try { d = JSON.parse(xhr.responseText); }
          catch (e) { reject(new Error("响应不是合法 JSON")); return; }
          var ch = (d.choices || [])[0] || {};
          var msg = ch.message || {};
          resolve({
            content: msg.content || "",
            finish : ch.finish_reason,
            usage  : d.usage || {},
            model  : d.model || MODEL
          });
        } else {
          var t = trim(xhr.responseText || "").slice(0, 300);
          reject(new Error("HTTP " + xhr.status + " " + t));
        }
      };
      xhr.onerror   = function () { reject(new Error("网络错误（检查网络连接 / Key 是否有效）")); };
      xhr.ontimeout = function () { reject(new Error("请求超时（" + TIMEOUT + "ms）")); };
      xhr.send(JSON.stringify({
        model: MODEL,
        messages: messages,
        max_tokens: opt.max_tokens || 3000,
        temperature: opt.temperature == null ? 0.95 : opt.temperature,
        response_format: { type: "json_object" }
      }));
    });
  }

  /* ---------------- 3. 容错解析 ---------------- */
  function safeJSON(text) {
    var s = trim(text);
    var fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence && fence[1]) s = trim(fence[1]);
    var a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a > -1 && b > a) s = s.slice(a, b + 1);
    return JSON.parse(s);
  }

  /* ---------------- 4. 生成骨架 ---------------- */
  function generate(topic, duration) {
    var t = trim(topic) || pickTopic();
    return chat(buildPrompt(t, duration)).then(function (r) {
      var sk = safeJSON(r.content);
      return { skeleton: sk, usage: r.usage, topic: t, model: r.model };
    });
  }

  /* ---------------- 5. 骨架 -> timeline（确定性展开） ---------------- */
  function expand(sk, duration) {
    sk = sk || {};
    var D = Math.round(+duration || 0);
    if (!(D > 0)) D = 90;

    var beats = [];
    var rawBeats = (sk.beats || []);
    for (var bi = 0; bi < rawBeats.length; bi++) {
      var bb = rawBeats[bi];
      if (bb && trim(bb.say)) beats.push(bb);
    }
    var comments = uniq(sk.comments || [], 40);
    var users = uniq((sk.users || []).filter(function (u) { return !isPlaceholder(trim(u)); }), 40);
    if (users.length < 4) users = uniq(users.concat(DEF_USERS), 40);

    var pools = {};
    for (var k in DEF_POOLS) {
      if (!DEF_POOLS.hasOwnProperty(k)) continue;
      var fromAI = (sk.pools && sk.pools[k]) || [];
      pools[k] = uniq(fromAI.concat(DEF_POOLS[k]), 12);
    }
    var scs = (sk.sc && sk.sc.length) ? sk.sc : [];

    var tl = [];
    function add(t, o) {
      var e = { t: r10(Math.max(0, t)) };
      for (var p in o) if (o.hasOwnProperty(p)) e[p] = o[p];
      tl.push(e);
    }

    /* ---- 开场 ---- */
    add(0,    { type: "face",   face: "normal" });
    add(0.2,  { type: "system", text: "直播开始" });
    if (sk.title) add(0.4, { type: "title", text: trim(sk.title) });
    add(0.7,  { type: "stat",   viewers: 42, likes: 180, mood: 58, stress: 18 });
    add(1.2,  { type: "burst",  pool: "hype", count: 5, dur: 3 });

    /* ---- 主体：把 [3, D-9] 分给 beats ---- */
    var n = Math.max(1, beats.length);
    var T0 = 3, T1 = Math.max(T0 + 6, D - 9);
    var span = Math.max(2.5, (T1 - T0) / n);

    var negLast = -1;
    for (var i = 0; i < beats.length; i++) {
      if (NEG[beats[i].face]) negLast = i;
    }

    var ci = 0, ui = 0, cur = "normal", scPlaced = false;

    for (var j = 0; j < beats.length; j++) {
      var b = beats[j];
      var base = T0 + j * span;
      var f = (FACES.indexOf(b.face) > -1) ? b.face : "normal";

      if (f !== cur) { add(base, { type: "face", face: f }); cur = f; }

      var say = trim(b.say);
      var sd = r10(Math.max(1.8, Math.min(5, say.length * 0.22)));
      add(base + 0.3, { type: "say", text: say, face: f, dur: sd });

      /* 弹幕插播：隔一条放一条 */
      if (comments.length && (j % 2 === 1) && ci < comments.length) {
        add(base + span * 0.62, {
          type: "comment",
          user: users[ui % users.length],
          text: comments[ci]
        });
        ci++; ui++;
      }

      /* 情绪反馈 */
      if (NEG[f]) {
        add(base + span * 0.78, {
          type: "burst",
          pool: (f === "angry" || f === "dead") ? "hate" : "weird",
          count: 5, dur: 3
        });
        add(base + span * 0.86, { type: "stat", stress: "+10", mood: "-8" });
        if (j === negLast) add(base + span * 0.92, { type: "bg", bg: "horror" });
      } else if (POS[f]) {
        add(base + span * 0.78, { type: "burst", pool: "love", count: 6, dur: 3 });
        add(base + span * 0.86, { type: "stat", mood: "+8", viewers: "+60" });
        if (negLast >= 0 && j === negLast + 1) {
          add(base + span * 0.92, { type: "bg", bg: "angel_lv1" });
        }
      } else if (POSF[f]) {
        add(base + span * 0.80, { type: "burst", pool: "hype", count: 7, dur: 3 });
      }

      if (j % 3 === 2) add(base + span * 0.95, { type: "stat", viewers: "+30", likes: "+120" });

      /* SC 投放：情绪最低点之后的第一个正面节拍 */
      if (!scPlaced && scs.length && negLast >= 0 && j === negLast + 1) {
        var s = scs[0] || {};
        var su = trim(s.user);
        if (isPlaceholder(su)) { su = users[ui % users.length]; ui++; }
        add(base + 0.15, {
          type: "sc", user: su, amount: amt(s.amount),
          text: trim(s.text) || "加油！"
        });
        scPlaced = true;
      }
    }

    /* ---- 收尾 ---- */
    add(D - 9,   { type: "burst", pool: "hype", count: 10, dur: 4 });
    if (scs.length && !scPlaced) {
      var s2 = scs[0] || {};
      var su2 = trim(s2.user);
      if (isPlaceholder(su2)) su2 = users[0];
      add(D - 8, { type: "sc", user: su2, amount: amt(s2.amount), text: trim(s2.text) || "加油！" });
    }
    add(D - 6.5, { type: "say",    text: "谢谢你们陪我到现在。", face: "smile", dur: 3 });
    add(D - 3,   { type: "system", text: "直播即将结束" });
    add(D - 2,   { type: "bg",     bg: "sayonara_002" });
    add(D - 1.5, { type: "fx",     kind: "flash" });
    add(D,       { type: "end" });

    tl.sort(function (a, b) { return a.t - b.t; });

    return {
      meta: {
        platform: "NEEDY LIVE",
        streamer: "超天酱",
        handle  : "@cho_ten_chan",
        title   : trim(sk.title) || "【深夜杂谈】来陪陪我嘛♡",
        duration: D
      },
      pools   : pools,
      users   : users,
      timeline: tl
    };
  }

  /* ---------------- 6. 简易校验 ---------------- */
  function validate(script) {
    var issues = [];
    if (!script || !script.timeline) return { ok: false, issues: ["没有 timeline"] };
    var tl = script.timeline;
    var ts = tl.map(function (e) { return +e.t || 0; });
    for (var i = 1; i < ts.length; i++) {
      if (ts[i] < ts[i - 1]) { issues.push("第 " + i + " 条时间倒流"); break; }
    }
    tl.forEach(function (e) {
      if ((e.type === "face" || e.type === "say") && FACES.indexOf(e.face) < 0) {
        issues.push("非法表情：" + e.face);
      }
      if (e.type === "burst" && !(e.pool in (script.pools || {}))) {
        issues.push("刷屏引用了不存在的池：" + e.pool);
      }
    });
    if (!tl.length || tl[tl.length - 1].type !== "end") issues.push("最后一条不是 end");
    return { ok: issues.length === 0, issues: issues };
  }

  g.NS_AI = {
    ready      : ready,
    buildPrompt: buildPrompt,
    safeJSON   : safeJSON,
    generate   : generate,
    expand     : expand,
    validate   : validate,
    FACES      : FACES,
    MODEL      : MODEL
  };
})(window);