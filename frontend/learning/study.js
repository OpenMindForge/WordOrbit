export function createStudy(ctx) {
  const {
    dateKey,
    learned,
    key,
    overview,
    draw,
    filtered,
    toast,
    practice,
    modal,
    action,
    api,
    dialog,
    sentencesFor,
    highlight,
    esc,
    icon,
    speaker,
    $,
    playVoice,
    sentenceRow,
    block,
    loadBooks,
    sync,
    detail,
    reviewTool,
    showExplore,
    state,
  } = ctx;
  const modes = [
    ["gap", "语境填空", "在句子里回忆", "text-cursor-input"],
    ["dictate", "听音拼写", "听美音写单词", "headphones"],
    ["write", "自由造句", "用新词写一句", "pen-line"],
    ["weak", "错词重练", "巩固薄弱词", "rotate-ccw"],
  ];
  const historyData = () =>
    JSON.parse(localStorage.getItem("orbitLog") || "[]");
  function weakWords() {
    const latest = new Map();
    for (const event of historyData())
      latest.set(event.word.toLowerCase(), event);
    return [...latest.values()].filter((e) => !e.ok).reverse();
  }
  function logStudy(w, ok, mode) {
    const events = historyData();
    events.push({
      word: w.word,
      meaning: w.meaning,
      phonetic: w.phonetic,
      date: dateKey(),
      ok,
      mode,
    });
    localStorage.setItem("orbitLog", JSON.stringify(events.slice(-5000)));
    localStorage.setItem(
      dateKey(),
      JSON.stringify([...new Set([...learned(), key(w)])]),
    );
    overview();
    studio();
    draw();
  }
  function studio() {
    const analytics = ctx.page === "insights";
    const explore = ctx.page === "explore";
    Object.assign(state, { page: ctx.page, weak: weakWords().length, modes });
    if (explore) showExplore();
    if (analytics) showReport();
  }
  let session;
  const cleanAnswer = (s) =>
    s.trim().toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ");
  function startMode(mode, items) {
    const source = items || (mode === "weak" ? weakWords() : filtered());
    if (!source.length) {
      toast(
        mode === "weak"
          ? "答错或标记为还不熟的词会出现在这里"
          : "当前词单没有可练习的词",
      );
      return;
    }
    if (mode === "weak") return practice(source, true);
    const pool = source.slice();
    if (!items)
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    session = {
      mode,
      pool: pool.slice(0, 10),
      step: 0,
      missed: [],
      skipped: 0,
      score: 0,
    };
    nextQuestion();
  }
  async function nextQuestion() {
    const s = session;
    const w = s.pool[s.step];
    if (!w) {
      const n = s.pool.length - s.skipped;
      modal(
        "本轮结束",
        '<div class="big">' +
          (n ? s.score + " / " + n + " 正确" : "没有合适的例句") +
          '</div><p class="muted">' +
          (s.skipped ? "跳过 " + s.skipped + " 个暂无匹配例句的词。" : "") +
          '练习记录已保存在本机。</p><div class="actions">' +
          action("close", "完成") +
          (s.missed.length
            ? action("drill:again", "重练错词", "rotate-ccw", "primary")
            : action("drill:restart", "再来一轮", "refresh-cw", "primary")) +
          "</div>",
      );
      return;
    }
    s.revealed = false;
    s.answer = w.word;
    s.word = w;
    s.example = null;
    const label =
      modes.find((m) => m[0] === s.mode)[1] +
      "　" +
      (s.step + 1) +
      " / " +
      s.pool.length;
    modal(label, '<p class="muted">准备练习…</p>');
    const data = await api("lexicon?word=" + encodeURIComponent(w.word)).catch(
      () => ({}),
    );
    if (
      !dialog.open ||
      session !== s ||
      s.word !== w ||
      !dialog.querySelector(".muted")
    )
      return;
    s.full = { ...w, ...data, meaning: w.meaning || data.meaning };
    const rows = sentencesFor(s.full);
    let prompt = "";
    if (s.mode === "gap") {
      const candidates = rows.filter((row) =>
        highlight(row.phrase, s.full).includes("<mark>"),
      );
      if (!candidates.length) {
        s.step++;
        s.skipped++;
        return nextQuestion();
      }
      s.example = candidates[Math.floor(Math.random() * candidates.length)];
      const line = highlight(s.example.phrase, s.full);
      const tmp = document.createElement("div");
      tmp.innerHTML = line;
      s.answer = tmp.querySelector("mark").textContent;
      tmp.querySelector("mark").outerHTML = '<span class="blank">______</span>';
      tmp.querySelectorAll("mark").forEach((m) => m.replaceWith(m.textContent));
      prompt =
        '<small>按句意补全空缺，注意词形</small><p class="gapline">' +
        tmp.innerHTML +
        '</p><div class="muted">' +
        esc(s.example.interpretation) +
        "</div>" +
        (s.example.credit
          ? "<small>" + esc(s.example.credit) + " · ManyThings</small>"
          : "");
    } else if (s.mode === "dictate") {
      prompt =
        '<div class="hearing">' +
        icon("audio-lines") +
        "<p>听发音，写出单词或短语</p>" +
        speaker(w.word, false, "播放") +
        speaker(w.word, true, "慢速") +
        "</div>";
    } else {
      prompt =
        '<div class="big">' +
        esc(w.word) +
        '</div><p class="muted">' +
        esc(s.full.meaning || "用这个词写一个完整的英文句子") +
        "</p>";
    }
    const writing = s.mode === "write";
    modal(
      label,
      '<div class="quiz"><div class="meter"><i style="width:' +
        (100 * (s.step + 1)) / s.pool.length +
        '%"></i></div>' +
        prompt +
        (writing
          ? '<textarea maxlength="500" id="answer" placeholder="写下你的英文句子…"></textarea><small>对照后保存在本机，可在学习分析中回听。</small>' +
            reviewTool()
          : '<input autocomplete="off" spellcheck="false" autocapitalize="none" id="answer" placeholder="输入英文答案，按 Enter 检查">') +
        '<div id="feedback" aria-live="polite"></div><div class="actions" id="quizActions">' +
        action("drill:skip", "查看答案") +
        action(
          "drill:check",
          writing ? "对照例句" : "检查答案",
          "check",
          "primary",
        ) +
        "</div></div>",
    );
    $("#answer").focus();
    if (s.mode === "dictate") {
      dialog
        .querySelectorAll(".listen")
        .forEach((el) => el.setAttribute("aria-label", el.textContent));
      playVoice(dialog.querySelector(".listen"));
    }
  }
  function checkQuestion(skip) {
    const s = session;
    if (s.revealed) return;
    const field = $("#answer"),
      typed = field.value.trim();
    if (!skip && !typed) {
      field.focus();
      $("#feedback").textContent = "先输入答案，或选择查看答案。";
      return;
    }
    s.revealed = true;
    field.readOnly = true;
    const writing = s.mode === "write";
    const good = !skip && cleanAnswer(typed) === cleanAnswer(s.answer);
    const line = s.example || sentencesFor(s.full)[0];
    let feedback =
      '<div class="verdict ' +
      (good ? "correct" : "") +
      '">' +
      (writing ? "对照用法，自评这一句" : good ? "回答正确" : "参考答案") +
      "　" +
      esc(s.answer) +
      speaker(s.answer) +
      "</div>";
    if (writing && typed && !skip) {
      const savedLines = JSON.parse(localStorage.getItem("orbitLines") || "[]");
      savedLines.unshift({ word: s.word.word, text: typed, date: dateKey() });
      localStorage.setItem(
        "orbitLines",
        JSON.stringify(savedLines.slice(0, 100)),
      );
      feedback +=
        "<p>" +
        (highlight(typed, s.full).includes("<mark>")
          ? "已使用目标词，请检查搭配和时态。"
          : "未识别到目标词，请核对词形。") +
        " " +
        speaker(typed) +
        "</p>";
    }
    if (line) feedback += sentenceRow(line, s.full, false);
    if (!writing)
      feedback += '<p class="muted">' + esc(s.full.meaning || "") + "</p>";
    $("#feedback").innerHTML = feedback;
    $("#quizActions").innerHTML =
      writing && !skip
        ? action("drill:bad", "再练一次") +
          action("drill:good", "我已掌握", "check", "primary")
        : action(
            "drill:next",
            s.step + 1 === s.pool.length ? "查看结果" : "下一题",
            "arrow-right",
            "primary",
          );
    if (!writing || skip) scoreQuestion(good);
    draw();
  }
  function scoreQuestion(ok) {
    const s = session;
    if (ok) s.score++;
    else s.missed.push(s.word);
    logStudy(s.word, ok, s.mode);
  }
  function drill(id) {
    const s = session;
    if (id === "again") return startMode(s.mode, s.missed);
    if (id === "restart") return startMode(s.mode, s.pool);
    if (id === "check" || id === "skip") return checkQuestion(id === "skip");
    if (id === "good" || id === "bad") scoreQuestion(id === "good");
    s.step++;
    nextQuestion();
  }
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "Enter" &&
      e.target.id === "answer" &&
      !e.isComposing &&
      e.target.tagName === "INPUT"
    ) {
      e.preventDefault();
      if (e.repeat) return;
      if (session.revealed) $("#quizActions button").click();
      else checkQuestion(false);
    }
  });
  let reportData,
    reportVersion = 0,
    chosenDay = 0;
  async function loadReport() {
    const version = ++reportVersion;
    reportData = null;
    showReport();
    try {
      const d = await api("report");
      if (version !== reportVersion) return;
      reportData = d;
    } catch {
      if (version !== reportVersion) return;
      reportData = {};
    }
    showReport();
  }
  const replies = {
    FAMILIAR: "认识",
    VAGUE: "模糊",
    FORGET: "忘记",
    WELL_FAMILIAR: "熟知",
    CANCEL_WELL_FAMILIAR: "取消熟知",
  };
  function memoDetail(w) {
    const r = w.record;
    const stats = r
      ? '<div class="record"><b>' +
        r.count +
        " 次学习</b><span>上次 " +
        esc(r.last || "暂无") +
        "</span><span>下次 " +
        esc(r.next || "未安排") +
        "</span></div>"
      : "";
    return (
      block("墨墨学习记录", "calendar-days", stats) +
      block(
        "我的助记",
        "notebook-pen",
        (w.notes || []).map((n) => "<p>" + esc(n) + "</p>").join(""),
      ) +
      (w.partial ? "<small>部分墨墨数据暂不可用，稍后再试。</small>" : "")
    );
  }
  let reportRows = {};
  function reportList(group, rows) {
    reportRows[group] = rows;
    return rows.length
      ? rows
          .map(
            (w, i) =>
              '<button class="reportRow" data-do="record:' +
              group +
              ":" +
              i +
              '"><strong>' +
              esc(w.word) +
              "</strong><small>" +
              esc(
                w.count != null
                  ? w.count + " 次 · " + (replies[w.response] || "未反馈")
                  : w.date,
              ) +
              "</small>" +
              icon("chevron-right") +
              "</button>",
          )
          .join("")
      : '<p class="muted">暂无记录</p>';
  }
  function showReport() {
    const log = historyData(),
      recent = log.filter((e) => e.date === dateKey()),
      weak = weakWords(),
      d = reportData || {};
    const counts =
      d.dates?.map(
        (day) => d.plan?.filter((w) => w.next === day).length || 0,
      ) || [];
    const days28 = Array.from({ length: 28 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() + i - 27);
      return date.toLocaleDateString("sv-SE");
    });
    const history = days28
      .map((day) => {
        const n = JSON.parse(localStorage.getItem(day) || "[]").length;
        return (
          '<span title="' +
          day +
          " · " +
          n +
          ' 词" class="level' +
          (n >= 10 ? 3 : n >= 5 ? 2 : n ? 1 : 0) +
          '">' +
          Number(day.slice(-2)) +
          "</span>"
        );
      })
      .join("");
    const plan = d.plan?.filter((w) => w.next === d.dates[chosenDay]) || [];
    const lines = JSON.parse(localStorage.getItem("orbitLines") || "[]");
    $("#insights").innerHTML =
      '<div class="between"><h1>学习分析</h1>' +
      action("reloadReport", "刷新计划", "refresh-cw") +
      '</div><div class="summary">' +
      [
        [d.total ?? "–", "墨墨规划总词数"],
        [recent.length, "今日练习次数"],
        [
          recent.length
            ? Math.round(
                (100 * recent.filter((r) => r.ok).length) / recent.length,
              ) + "%"
            : "–",
          "今日正确率 · 含自评",
        ],
        [weak.length, "待巩固词数"],
      ]
        .map(([n, l]) => "<div><b>" + n + "</b><small>" + l + "</small></div>")
        .join("") +
      "</div>" +
      '<div class="columns"><div class="reportStack"><section class="card"><h2>' +
      icon("calendar-range") +
      "未来 7 天复习计划</h2>" +
      (d.plan
        ? '<p class="muted">按墨墨下次复习日期统计 · 北京时间' +
          (d.plan.length === 1000 ? " · 仅前 1000 条" : "") +
          '</p><div class="bars">' +
          counts
            .map(
              (n, i) =>
                '<button class="' +
                (chosenDay === i ? "picked" : "") +
                '" data-do="date:' +
                i +
                '"><b>' +
                n +
                '</b><i style="height:' +
                Math.max(3, (100 * n) / Math.max(1, ...counts)) +
                'px"></i><small>' +
                d.dates[i].slice(5).replace("-", "/") +
                "</small></button>",
            )
            .join("") +
          '</div><div class="between"><h3>' +
          d.dates[chosenDay] +
          "</h3>" +
          (plan.length ? action("review:plan", "本地预习", "play") : "") +
          '</div><div class="scrollRows">' +
          reportList("plan", plan) +
          "</div>"
        : '<p class="muted">' +
          (reportData ? "计划暂不可用，请稍后刷新" : "正在读取墨墨计划…") +
          "</p>") +
      "</section>" +
      '<section class="card"><h2>' +
      icon("pen-line") +
      '我的造句</h2><div class="scrollRows">' +
      (lines
        .map(
          (l, i) =>
            '<div class="sentence"><div>' +
            esc(l.text) +
            "<small>" +
            esc(l.word) +
            " · " +
            esc(l.date) +
            "</small>" +
            action(
              "sendLine:" + i,
              "存到墨墨",
              "cloud-upload",
              "textbtn pushline",
            ) +
            "</div>" +
            speaker(l.text) +
            "</div>",
        )
        .join("") ||
        '<p class="muted">完成自由造句后，可在这里回顾和跟读。</p>') +
      "</div></section></div>" +
      '<aside><section class="card"><h2>' +
      icon("calendar-check") +
      '近 28 天练习</h2><p class="muted">本站去重词数 · 颜色越深练习越多</p><div class="calendar">' +
      history +
      "</div></section>" +
      '<section class="card"><div class="between"><h2>' +
      icon("target") +
      "本站错词</h2>" +
      (weak.length ? action("review:weak", "重练", "rotate-ccw") : "") +
      '</div><div class="scrollRows">' +
      reportList("weak", weak) +
      "</div></section>" +
      '<section class="card"><div class="between"><h2>' +
      icon("bookmark") +
      "墨墨难词</h2>" +
      (d.hard?.length ? action("review:hard", "练习", "play") : "") +
      '</div><p class="muted">按墨墨难词标记，最多显示 50 词</p><div class="scrollRows">' +
      (d.hard
        ? reportList("hard", d.hard)
        : reportData
          ? "难词暂不可用"
          : "正在读取…") +
      "</div></section></aside></div>";
    draw();
  }
  let draft;
  const labels = {
    add: "加入墨墨学习",
    advance: "提前复习",
    phrase: "保存例句",
    note: "添加助记",
    book: "新建云词本",
  };
  function cloud(type, i) {
    ctx.cancelDetail();
    if (type === "menu") {
      modal(
        "墨墨同步",
        '<div class="big">' +
          esc(ctx.current.word) +
          '</div><div class="cloudmenu">' +
          ["add", "advance", "phrase", "note"]
            .map((k, i) =>
              action(
                "cloud:" + k,
                labels[k],
                ["plus", "fast-forward", "quote", "notebook-pen"][i],
              ),
            )
            .join("") +
          '</div><p class="muted">提交前可预览内容。提前复习会改变墨墨计划，需要墨墨等级达到 10 级。</p>' +
          action("returnWord", "返回详情", "chevron-left"),
      );
      return;
    }
    const sentence =
      type === "phrase" && i !== undefined
        ? sentencesFor(ctx.current)[Number(i)]
        : null;
    draft =
      type === "book"
        ? {
            type,
            title: "",
            text:
              ctx.page === "saved"
                ? ctx.saved.map((w) => w.word).join("\n")
                : "",
          }
        : {
            type,
            word: ctx.current.word,
            text: sentence?.phrase || "",
            translation: sentence?.interpretation || "",
          };
    if (["add", "advance"].includes(type)) preview();
    else editor();
  }
  function editor() {
    const { type, title, text, translation, word } = draft;
    const field = (name, label, value, max) =>
      "<label>" +
      label +
      '<textarea data-field="' +
      name +
      '" maxlength="' +
      max +
      '" rows="' +
      (name === "title" ? 1 : 3) +
      '">' +
      esc(value) +
      "</textarea></label>";
    modal(
      labels[type],
      '<div class="editor">' +
        (word ? "<b>" + esc(word) + "</b>" : "") +
        (type === "book"
          ? field("title", "词本名称", title, 50) +
            field("text", "每行一个词，最多 2000 个字符", text, 2000)
          : type === "note"
            ? field("text", "联想助记", text, 300)
            : field("text", "英文例句", text, 500) +
              field("translation", "中文翻译", translation, 500)) +
        '<p id="formError" role="alert"></p>' +
        action("preview", "预览同步", "eye", "primary") +
        "</div>",
    );
  }
  function preview() {
    const d = draft;
    const fields = dialog.querySelectorAll("[data-field]");
    for (const el of fields) {
      if (!el.value.trim() || el.value.length > el.maxLength) {
        $("#formError").textContent = "请填写完整，并检查长度限制。";
        el.focus();
        return;
      }
      d[el.dataset.field] = el.value.trim();
    }
    const note = {
      book: "将创建未发布的云词本。",
      advance: "将该词提前到现在复习，会改变墨墨计划。",
      add: "将该词加入墨墨学习计划，不提前复习。",
      phrase: "将此例句和译文提交至墨墨，内容可能被其他用户看到。",
      note: "将联想助记提交至墨墨，内容可能被其他用户看到。",
    };
    modal(
      "确认" + labels[d.type],
      '<div class="editor"><h3>' +
        esc(d.word || d.title) +
        '</h3><div class="payload">' +
        esc([d.text, d.translation].filter(Boolean).join("\n")) +
        "</div><p>" +
        note[d.type] +
        '</p><div class="actions">' +
        (d.text ? action("edit", "返回编辑") : action("close", "取消")) +
        action("commit", "确认提交", "cloud-upload", "primary") +
        "</div></div>",
    );
  }
  let committing = false;
  async function commit(button) {
    if (committing) return;
    committing = true;
    const d = draft;
    dialog.querySelectorAll("button").forEach((b) => (b.disabled = true));
    button.textContent = "正在提交…";
    let message;
    try {
      const r = await fetch("/api/commit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-WordOrbit": "confirm",
        },
        body: JSON.stringify({ ...d, confirmed: true }),
      });
      const result = await r.json();
      message = result.ok
        ? "已同步至墨墨"
        : result.error || "墨墨未新增记录，请检查是否已添加或达到学习上限。";
      if (result.ok) {
        if (ctx.page === "books") loadBooks();
        if (ctx.page === "insights") loadReport();
        sync();
      }
    } catch {
      message = "请求中断，请在墨墨确认结果，避免重复提交。";
    } finally {
      committing = false;
    }
    if (dialog.open && button.isConnected)
      modal(
        labels[d.type],
        "<p>" +
          esc(message) +
          "</p>" +
          action("close", "完成", "check", "primary"),
      );
    else toast(message);
  }
  function studyAction(cmd, id, b) {
    switch (cmd) {
      case "sendLine": {
        const l = JSON.parse(localStorage.getItem("orbitLines") || "[]")[
          Number(id)
        ];
        if (!l) {
          showReport();
          return true;
        }
        draft = { type: "phrase", word: l.word, text: l.text, translation: "" };
        editor();
        break;
      }
      case "mode":
        startMode(id);
        break;
      case "drill":
        drill(id);
        break;
      case "reloadReport":
        loadReport();
        break;
      case "date":
        chosenDay = Number(id);
        showReport();
        break;
      case "record":
        detail(reportRows[id][Number(b.dataset.do.split(":")[2])]);
        break;
      case "review":
        practice(reportRows[id], true);
        break;
      case "cloud":
        cloud(id, b.dataset.do.split(":")[2]);
        break;
      case "preview":
        preview();
        break;
      case "edit":
        editor();
        break;
      case "commit":
        commit(b);
        break;
      case "returnWord":
        detail(ctx.current);
        break;
      default:
        return false;
    }
    return true;
  }

  const getSession = () => session;
  return { studio, loadReport, memoDetail, logStudy, studyAction, getSession };
}
