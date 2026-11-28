/* 内存冒烟测试：在 node 里用假 localStorage 跑通 library.js / settings.js 的真实逻辑 */
var path = require("path");
var BASE = "/sdcard/Download/needy-streamer-live";

/* ---- 浏览器桩 ---- */
var store = {};
global.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; },
  clear: function () { store = {}; },
  key: function (i) { return Object.keys(store)[i]; },
  get length() { return Object.keys(store).length; }
};
global.window = global;
global.document = { createElement: function () { return { click: function () {}, remove: function () {} }; } };
global.URL = { createObjectURL: function () { return "blob:x"; }, revokeObjectURL: function () {} };
global.Blob = function () {};
global.alert = function () {};

/* ---- 加载被测文件 ---- */
require(path.join(BASE, "library.js"));
require(path.join(BASE, "settings.js"));

var fails = 0;
function ok(cond, msg) {
  console.log((cond ? "  PASS " : "  FAIL ") + msg);
  if (!cond) fails++;
}

var L = global.NS_LIB, S = global.NS_SET;
console.log("NS_LIB keys:", L ? Object.keys(L).join(",") : "(MISSING)");
console.log("NS_SET keys:", S ? Object.keys(S).join(",") : "(MISSING)");

console.log("--- library ---");
ok(!!L, "NS_LIB 挂载");
ok(L.count() === 0, "初始 0 条");

var script = { events: [{ t: 0, face: "normal", text: "你好" }] };
var faces = { normal: "assets/cho/idle/000.png" };
var w = L.save({ name: "测试作品", source: "manual", script: script, faces: faces, note: "冒烟" });
ok(!!w && !!w.id, "save 返回带 id");
ok(L.count() === 1, "count == 1");
ok(L.list().length === 1, "list 长度 1");
ok(L.get(w.id).name === "测试作品", "get 名称正确");
L.rename(w.id, "改名后");
ok(L.get(w.id).name === "改名后", "rename 生效");
L.setNote(w.id, "备注2");
ok(L.get(w.id).note === "备注2", "setNote 生效");
ok(typeof L.stamp(w.createdAt) === "string" && L.stamp(w.createdAt).length > 0, "stamp 出字符串");

/* 重播投递 */
ok(L.play(w.id) === true, "play 投递成功");
ok(!!L.peekPlay(), "peekPlay 有内容");
var tk = L.takePlay();
ok(!!tk, "takePlay 取到投递");
ok(L.peekPlay() === null, "takePlay 后清空");

/* 抓当前剧本（无全局脚本时应回落） */
global.STREAM_SCRIPT = script;
global.STREAM_ASSETS = { faces: faces };
var cap = L.capture();
ok(!!cap && !!cap.script, "capture 抓到 script");
ok(cap.source === "live", "capture source == live");
delete global.STREAM_SCRIPT;

/* 导入导出闭环 */
var dump = L.exportAll();
ok(typeof dump === "string" && dump.indexOf("改名后") >= 0, "exportAll 含数据");
var r1 = L.importAll(dump, false);
ok(r1 && r1.ok === true && r1.added === 1, "importAll 覆盖模式 added=" + (r1 && r1.added));
var r2 = L.importAll(JSON.stringify([{ name: "数组导入", script: script }]), true);
ok(r2 && r2.ok === true && r2.added === 1, "importAll 合并模式吃裸数组 added=" + (r2 && r2.added));
ok(L.count() === 2, "导入后条数=2, got " + L.count());
var r3 = L.importAll("not-json{", true);
ok(r3 && r3.ok === false, "坏 JSON 返回 ok:false 而不是抛异常");
var r4 = L.importAll(JSON.stringify({ hello: 1 }), true);
ok(r4 && r4.ok === false, "无作品数据也返回 ok:false");

ok(typeof L.usage().count === "number", "usage 带体积统计");

/* 清空 */
L.clear();
ok(L.count() === 0, "clear 清空");

console.log("--- settings ---");
ok(!!S, "NS_SET 挂载");
var d = S.all();
ok(typeof d === "object" && d.bgmVol === 55, "默认 bgmVol=55");
S.set("bgmVol", 30);
ok(S.get("bgmVol") === 30, "set/get bgmVol");
S.patch({ autoPlay: true, animFps: 8 });
ok(S.get("autoPlay") === true && S.get("animFps") === 8, "patch 多键");
var sch = S.schema();
ok(Array.isArray(sch) && sch.length > 0, "schema 返回清单(" + (sch.length || 0) + ")");

/* apply 不应崩（依赖 NS_BGM / STREAM_ASSETS 缺失时也要能活） */
global.STREAM_ASSETS = { faces: {} };
global.NS_BGM = { setVolume: function (v) { global.__vol = v; } };
S.set("bgmVol", 42);
try { S.apply(); ok(global.__vol === 0.42, "apply 把 42% 归一化给 NS_BGM.setVolume(0.42), got " + global.__vol); }
catch (e) { ok(false, "apply 抛异常: " + e.message); }
ok(global.STREAM_ASSETS.animFps === 0 || global.STREAM_ASSETS.animFps === undefined,
   "apply 处理 animFps");

S.reset();
ok(S.get("bgmVol") === 55, "reset 回默认");

console.log(fails === 0 ? "\n>>> ALL PASS" : "\n>>> " + fails + " FAILED");
process.exit(fails === 0 ? 0 : 1);