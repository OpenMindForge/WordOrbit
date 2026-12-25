export const chapters = [
  [
    "词单",
    "从每日 10 个词开始",
    "将墨墨的学习进度、词单和云词本带到桌面。点开一张词卡，先回忆，再翻面，标出还不熟的词。",
    ["今日进度", "云词本", "本地收藏", "翻卡复习"],
    "today",
    "查看今日词单",
    "book-open",
    "forge",
    "回忆这个单词的意思",
    "#6ee2ff",
  ],
  [
    "发音",
    "让单词开口说话",
    "接入本机 Microsoft Zira 美式发音，支持原速、慢速和整句回放。详情页补上词性、词形、英文解释、考试标签和常见搭配。",
    ["离线朗读", "词形跳转", "双语释义"],
    "today",
    "打开词单听发音",
    "audio-lines",
    "/fɔːdʒ/",
    "单词与例句 · 正常 / 慢速",
    "#789bff",
  ],
  [
    "语境",
    "把词放回句子里",
    "引入 32,027 对英汉语料，合并手写课程与墨墨个人例句。翻卡前先读语境，想不起来时可以换一句。",
    ["词形高亮", "隐藏译文", "逐句跟读"],
    "today",
    "查看语境例句",
    "quote",
    "forge a bond",
    "建立纽带",
    "#aa98ff",
  ],
  [
    "练习",
    "把记住的词用出来",
    "从认词走向语境填空、听音拼写和自由造句。错词可以单独重练，个人造句可以回放。",
    ["填空", "听写", "造句", "错词重练"],
    "today",
    "开始练习",
    "pencil-line",
    "They ___ a bond.",
    "填写符合时态的词形",
    "#db99ff",
  ],
  [
    "分析",
    "看见下次复习的时间",
    "用 7 天计划和 28 天日历区分墨墨安排与本地练习。加入学习、提前复习、助记、例句和新词本都可以先预览再提交。",
    ["复习计划", "错词分析", "确认同步"],
    "insights",
    "查看学习分析",
    "chart-no-axes-column",
    "7 天 × 28 天",
    "云端计划与本地记录",
    "#ff99be",
  ],
  [
    "划词",
    "阅读中随手查词",
    "拖选或双击英文，原地查看词义和音标。浮窗可以朗读、展开释义，关闭后继续原来的练习。",
    ["本地查词", "浮窗朗读", "保留答案"],
    "today",
    "试试划词",
    "text-cursor-input",
    "friendship",
    "n. 友谊，友情",
    "#8dd9ea",
  ],
  [
    "探索",
    "让选择推动故事",
    "在《月背来信》中读线索，解锁四个结局。把喜欢的表达收藏到句子胶囊，再将它们制成听力拼图。",
    ["互动故事", "句子胶囊", "听力拼图"],
    "explore",
    "前往探索站",
    "orbit",
    "月背来信",
    "两条路线 · 四个结局",
    "#79efbe",
  ],
  [
    "翻译",
    "从单词读到长句",
    "划选短语或整句后，优先用 Xing4.1-Preview 翻译。连续失败 3 次后切换到本机千问，也可以仅用本机。",
    ["整句翻译", "模型切换", "本地降级"],
    "explore",
    "在故事中划句",
    "languages",
    "Give me a hand.",
    "帮我一下。",
    "#ffd285",
  ],
  [
    "教练",
    "从对照答案到理解原因",
    "AI 教练可以批改造句、拆解句子结构，围绕目标词生成三个场景例句，还能把今日词汇编成一篇可听读的微故事。",
    ["造句批改", "句子精读", "场景例句", "三词微故事"],
    "explore",
    "生成微故事",
    "sparkles",
    "They have forged…",
    "主语是复数，使用 have。",
    "#ff9471",
  ],
  [
    "架构",
    "把页面与服务分开",
    "前端负责学习交互，后端管理数据、语音与模型。既可一键启动，也可分别运行。当前页面用这条星轨记录每次升级。",
    ["独立前后端", "模块化服务", "自动化测试"],
    "today",
    "返回单词星球",
    "layers",
    "WordOrbit",
    "界面 · 服务 · 数据",
    "#bda5ff",
  ],
  [
    "词典",
    "从查到释义到学会用词",
    "打开详情先读词典原文，再看 AI 整理的双语义项和场景例句。比较近义词、学习搭配，借助构词和联想记忆拓展词汇。解读会保存到本机。",
    ["双语释义", "场景例句", "搭配辨析", "记忆拓展"],
    "today",
    "回到首页查词",
    "book-open",
    "forge a friendship",
    "建立友谊 · 比较不同语境下的词义",
    "#9182ff",
  ],
].map(
  (
    [label, title, desc, tags, path, cta, symbol, example, caption, color],
    i,
  ) => ({
    label,
    title,
    desc,
    tags,
    path,
    cta,
    symbol,
    example,
    caption,
    color,
    i,
  }),
);
class Term {
  constructor(value) {
    this.value = value;
  }
  accept(visitor) {
    return visitor.term(this.value);
  }
}
class Group {
  constructor(op, children) {
    this.op = op;
    this.children = children;
  }
  accept(visitor) {
    return visitor.group(
      this.op,
      this.children.map((node) => node.accept(visitor)),
    );
  }
}
export function parseFilter(input) {
  const branches = input
    .toLowerCase()
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Group(
    "or",
    (branches.length ? branches : [""]).map(
      (part) =>
        new Group(
          "and",
          part.split(/\s+/).map((value) => new Term(value)),
        ),
    ),
  );
}
const operators = {
  or: (tests, text) => tests.some((test) => test(text)),
  and: (tests, text) => tests.every((test) => test(text)),
};
export const compileFilter = {
  term: (value) => (text) => text.includes(value),
  group: (op, children) => (text) => operators[op](children, text),
};
export const describeFilter = {
  term: (value) => value,
  group: (op, children) => children.join(op === "or" ? " 或 " : " + "),
};
