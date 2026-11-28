/* =========================================================
 *  NEEDY STREAMER LIVE  ·  剧本文件
 *  ---------------------------------------------------------
 *  改这个文件就能改直播内容，保存后刷新页面即可。
 *  时间单位全部是「秒」，t 是相对直播开始的时刻。
 * ========================================================= */
window.STREAM_SCRIPT = {

  /* ---------------- 直播间基本信息 ---------------- */
  meta: {
    platform : "NEEDY LIVE",
    streamer : "超天酱",
    handle   : "@cho_ten_chan",
    title    : "【深夜杂谈】睡不着……来陪陪我嘛♡",
    duration : 168,          // 直播总时长（秒）；到点自动结算
    look: {                  // 角色配色，删掉这一段就用默认值
      hair     : "#ffd9ec",
      hairDark : "#e5a3c8",
      skin     : "#ffe7d8",
      line     : "#3d2840",
      cloth    : "#241a35",
      clothLight: "#4a3568",
      accent   : "#ff3d8b",
      eye      : "#7a4bd6"
    }
  },

  /* ---------------- 随机评论池 ---------------- */
  pools: {
    hype: ["草", "可爱", "来了来了", "今天也辛苦了", "？？？", "笑死", "awsl", "前排",
           "声音好小", "超天酱——！", "我又来了", "每天准时蹲守", "这里这里", "直播开啦"],
    love: ["喜欢你", "和我结婚！", "嫁给我吧", "老婆", "永远支持你", "我推！！", "最喜欢了"],
    weird:["我是你邻居", "刚刚那个是不是你", "报警了", "我们学校也有一个一样的", "已截图", "你在看吗"],
    hate: ["无聊", "就这？", "取关了", "不如隔壁", "这是在播什么", "有够吵", "睡了"],
    sc:   ["加油！", "买点好吃的", "生日快乐", "谢谢你陪我", "今晚也辛苦了", "继续播下去吧"]
  },

  /* ---------------- 随机用户名 ---------------- */
  users: ["名無しの観測者", "海月", "ピエン好き", "匿名希望", "404_not_found", "深夜の猫",
          "ユメ", "タピオカ", "三日月", "ぽんこつ", "さかな", "信号待ち", "眠れない人",
          "落書き", "みかん箱", "透明な魚", "みみ", "空っぽ"],

  /* ---------------- 时间轴 ---------------- */
  timeline: [
    { t: 0.0,  type: "face", face: "normal" },
    { t: 0.8,  type: "say",  text: "……啊，连上了。", face: "thinking", dur: 2.2 },
    { t: 3.2,  type: "say",  text: "大家好呀——我是超天酱。今天也来陪你们了♡", face: "smile", dur: 4.0 },
    { t: 3.6,  type: "system", text: "直播开始" },
    { t: 4.0,  type: "stat", viewers: 42, likes: 180, mood: 58, stress: 18 },

    { t: 5.0,  type: "burst", pool: "hype", count: 5, dur: 4 },
    { t: 9.0,  type: "say",  text: "今天没什么计划啦，就……随便聊聊。想聊什么都行。", face: "normal", dur: 4 },
    { t: 10.5, type: "comment", user: "海月", text: "来了来了" },
    { t: 11.0, type: "comment", user: "ぽんこつ", text: "声音好小" },
    { t: 12.0, type: "say",  text: "诶，声音小吗？……啊，抱歉抱歉。", face: "panic", dur: 2.5 },
    { t: 12.6, type: "fx",   kind: "flash" },
    { t: 15.0, type: "say",  text: "现在好点了吧？", face: "smile", dur: 2 },
    { t: 16.5, type: "burst", pool: "hype", count: 7, dur: 4 },
    { t: 20.0, type: "stat", viewers: "+68", likes: "+240", mood: "+6" },

    { t: 22.0, type: "say",  text: "说起来，今天在路上看到一只超胖的猫。胖到走不动那种。", face: "laugh", dur: 4.5 },
    { t: 24.0, type: "comment", user: "三日月", text: "有多胖" },
    { t: 27.5, type: "say",  text: "胖到……比我还……", face: "smile", dur: 2 },
    { t: 29.0, type: "face", face: "panic" },
    { t: 29.6, type: "say",  text: "……没什么。当我没说。", face: "smug", dur: 2.5 },
    { t: 30.0, type: "comment", user: "落書き", text: "wwwwww" },

    { t: 33.0, type: "comment", user: "匿名希望", text: "就这？" },
    { t: 34.0, type: "comment", user: "404_not_found", text: "无聊" },
    { t: 35.0, type: "stat", stress: "+12", mood: "-8" },
    { t: 36.0, type: "say",  text: "……", face: "dead", dur: 2 },
    { t: 38.5, type: "say",  text: "不喜欢的话，可以出去的哦。", face: "smug", dur: 3 },
    { t: 40.0, type: "burst", pool: "hate", count: 6, dur: 4 },
    { t: 45.0, type: "stat", viewers: "-24", likes: "-60", stress: "+10" },
    { t: 47.0, type: "say",  text: "……开玩笑的。别走嘛。", face: "sad", dur: 3.5 },

    { t: 52.0, type: "sc",   user: "深夜の猫", amount: 3000, text: "别管那些人，我一直都在" },
    { t: 55.0, type: "say",  text: "哇……谢谢。真的，谢谢。", face: "sparkle", dur: 3.5 },
    { t: 57.0, type: "stat", mood: "+18", stress: "-10", viewers: "+160" },
    { t: 59.0, type: "burst", pool: "hype", count: 10, dur: 5 },

    { t: 65.0, type: "say",  text: "那我唱首歌吧？唱得不好你们不许笑。", face: "smile", dur: 3.5 },
    { t: 68.0, type: "burst", pool: "hype", count: 8, dur: 4 },
    { t: 70.0, type: "say",  text: "♪ ～ ～ ～", face: "laugh", dur: 3 },
    { t: 74.0, type: "say",  text: "♪ ～ ～ ～", face: "smile", dur: 3 },
    { t: 78.0, type: "stat", likes: "+900", viewers: "+320" },
    { t: 79.0, type: "sc",   user: "みかん箱", amount: 1200, text: "好听！" },
    { t: 82.0, type: "say",  text: "……说谎。明明跑调了。", face: "wink", dur: 3 },

    { t: 87.0, type: "comment", user: "透明な魚", text: "刚刚那个是不是你" },
    { t: 89.0, type: "comment", user: "みみ", text: "已截图" },
    { t: 90.0, type: "stat", stress: "+14" },
    { t: 91.0, type: "say",  text: "……什么？", face: "scared", dur: 2.5 },
    { t: 92.0, type: "fx",   kind: "glitch" },
    { t: 94.0, type: "say",  text: "……哈。你们又在骗我。", face: "smug", dur: 3 },

    { t: 99.0, type: "face", face: "normal" },
    { t: 100.0, type: "say", text: "好啦，说点正经的。", face: "serious", dur: 3 },
    { t: 104.0, type: "say", text: "最近……其实一直睡得不太好。", face: "sad", dur: 4 },
    { t: 106.0, type: "burst", pool: "love", count: 6, dur: 4 },
    { t: 109.0, type: "say", text: "但是啊，只要一开直播，就有人在这里。", face: "smile", dur: 4 },
    { t: 114.0, type: "say", text: "所以我大概……还是能撑下去的。", face: "smile", dur: 4 },
    { t: 115.0, type: "stat", mood: "+10", viewers: "+120" },

    { t: 120.0, type: "sc",  user: "眠れない人", amount: 5000, text: "我每天都睡不着。谢谢你开直播。" },
    { t: 123.0, type: "say", text: "……谢什么啊。我才是。", face: "cry", dur: 4 },
    { t: 125.0, type: "fx",  kind: "flash" },
    { t: 128.0, type: "stat", mood: "+12", money: 0 },

    { t: 132.0, type: "say", text: "好啦，差不多该收尾了。", face: "normal", dur: 3.5 },
    { t: 134.0, type: "burst", pool: "hype", count: 12, dur: 5 },
    { t: 137.0, type: "say", text: "今天来了好多人啊。", face: "smile", dur: 3 },
    { t: 141.0, type: "say", text: "下次……还会来吗？", face: "sad", dur: 3.5 },
    { t: 145.0, type: "comment", user: "海月", text: "会来的" },
    { t: 146.0, type: "comment", user: "深夜の猫", text: "一直都在" },
    { t: 147.0, type: "sc",  user: "さかな", amount: 2000, text: "下次也要开啊" },
    { t: 150.0, type: "say", text: "……嗯。约好了。", face: "sparkle", dur: 4 },

    { t: 156.0, type: "say", text: "谢谢你们陪我到现在。", face: "smile", dur: 3.5 },
    { t: 160.0, type: "say", text: "晚安。做个好梦。", face: "wink", dur: 3.5 },
    { t: 161.0, type: "system", text: "直播即将结束" },
    { t: 164.0, type: "fx",  kind: "flash" },
    { t: 168.0, type: "end" }
  ]
};
