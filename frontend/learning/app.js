import { createCoach } from "./coach.js";
import { createExplore } from "./explore.js";
import { createStudy } from "./study.js";
import { draw } from "../icons.js";
export function mountLearning(state) {
  const $ = (s) => document.querySelector(s),
    hero = $("#hero"),
    list = $("#list"),
    dialog = $("dialog");
  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const icon = (name) => '<i data-lucide="' + name + '"></i>';

  const btn = (action, label, symbol, cls = "icon", body = "") =>
    '<button data-do="' +
    action +
    '" title="' +
    esc(label) +
    '" aria-label="' +
    esc(label) +
    '" class="' +
    cls +
    '">' +
    (symbol ? icon(symbol) : "") +
    body +
    "</button>";
  const action = (key, label, sym = "", cls = "soft") =>
    btn(key, label, sym, cls, esc(label));
  const days = [
    [
      "serendipity",
      "ˌserənˈdɪpəti",
      "n. 意外发现美好事物的能力；机缘巧合",
      "It was pure serendipity that we met on that train.",
      "我们在那趟火车上相遇，纯属机缘巧合。",
    ],
    [
      "resilience",
      "rɪˈzɪliəns",
      "n. 韧性；恢复力",
      "The garden showed remarkable resilience after the storm.",
      "暴风雨过后，花园展现出了惊人的复原力。",
    ],
    [
      "luminous",
      "ˈluːmɪnəs",
      "adj. 发光的；明亮的",
      "The moon was luminous above the lake.",
      "湖面上方的月亮皎洁明亮。",
    ],
    [
      "wanderlust",
      "ˈwɒndəlʌst",
      "n. 漫游欲；旅行的渴望",
      "An old map stirred my wanderlust.",
      "一张旧地图勾起了我远行的渴望。",
    ],
    [
      "tranquil",
      "ˈtræŋkwɪl",
      "adj. 宁静的；平和的",
      "The town is tranquil at dawn.",
      "黎明时的小镇一片宁静。",
    ],
    [
      "epiphany",
      "ɪˈpɪfəni",
      "n. 顿悟；豁然开朗",
      "I had an epiphany on my walk home.",
      "走回家的路上，我突然想通了。",
    ],
    [
      "flourish",
      "ˈflʌrɪʃ",
      "v. 茁壮成长；繁荣",
      "Wildflowers flourish here in spring.",
      "春天，这里的野花长得格外茂盛。",
    ],
  ].map(([word, phonetic, meaning, phrase, interpretation]) => ({
    word,
    phonetic,
    meaning,
    examples: [{ phrase, interpretation }],
  }));
  let day = new Date().getDay(),
    today = [],
    progress,
    connected = false,
    page,
    filter = "all",
    hidden = false,
    books = [],
    book,
    offset = 0,
    loading = true,
    bookRequest = 0,
    detailRequest = 0;
  let saved = JSON.parse(localStorage.getItem("favorites") || "[]");
  const dateKey = () => new Date().toLocaleDateString("sv-SE");
  const learned = () => JSON.parse(localStorage.getItem(dateKey()) || "[]");
  const key = (w) => w.word.toLowerCase(),
    has = (w) => saved.some((i) => key(i) === key(w));
  const star = (w, id) =>
    btn(
      "save:" + id,
      has(w) ? "取消收藏" : "加入收藏",
      "star",
      "icon " + (has(w) ? "selected" : ""),
    );
  const pron = (w) => (w.phonetic ? "/" + esc(w.phonetic) + "/" : "");
  let timer;
  function toast(msg) {
    clearTimeout(timer);
    $("#toast").textContent = msg;
    timer = setTimeout(() => ($("#toast").textContent = ""), 2300);
  }
  async function api(url) {
    const r = await fetch("/api/" + url);
    if (!r.ok) throw Error();
    return r.json();
  }
  function overview() {
    Object.assign(state, {
      progress,
      connected,
      loading,
      learned: learned().length,
      saved,
      day,
      daily: days[day],
      page,
    });
  }
  function daily() {
    state.daily = days[day];
  }
  const words = () =>
    page === "saved"
      ? saved
      : page === "books"
        ? book?.items || []
        : today.length
          ? today
          : days;
  const filtered = () =>
    words().filter(
      (w) => filter === "all" || (filter === "new" ? w.fresh : !w.fresh),
    );
  function table() {
    Object.assign(state, {
      words: words(),
      page,
      book,
      books,
      offset,
      bookMessage,
      filter,
      hidden,
      hasToday: !!today.length,
      saved,
    });
  }
  function render() {
    overview();
    daily();
    table();
    studio();
    draw();
  }
  let bookMessage = "";
  async function loadBooks() {
    const id = ++bookRequest;
    book = null;
    books = [];
    bookMessage = "正在加载词本…";
    render();
    try {
      const data = await api("books?offset=" + offset);
      if (id !== bookRequest) return;
      books = data;
      bookMessage = offset
        ? "没有更多词本"
        : "还没有云词本，点击新建词本添加想练习的词。";
    } catch {
      bookMessage = "云词本连接失败，请点击顶部刷新";
    }
    render();
  }
  function route() {
    window.scrollTo(0, 0);
    if (dialog.open) dialog.close();
    stopVoice();
    bookRequest++;
    filter = "all";
    offset = 0;
    book = null;
    page = ["books", "saved", "insights", "explore", "evolution"].includes(
      location.hash.slice(1),
    )
      ? location.hash.slice(1)
      : "today";

    if (page === "books") loadBooks();
    else render();
    if (page === "insights") loadReport();
  }
  async function sync() {
    loading = true;

    overview();
    draw();
    try {
      const data = await api("today");
      today = data.items;
      progress = data.progress;
      connected = true;
      localStorage.setItem(
        "today",
        JSON.stringify({ ...data, date: dateKey() }),
      );
    } catch {
      connected = false;
      const data = JSON.parse(localStorage.getItem("today") || "{}");
      today = data.date === dateKey() ? data.items : [];
      progress = data.date === dateKey() ? data.progress : null;
    }
    loading = false;

    filter = "all";
    render();
  }
  function modal(title, html) {
    if (title !== "单词详情") state.dictionary = null;
    dialog.classList.toggle("detail", title === "单词详情");
    dialog.innerHTML =
      '<div class="between"><h2>' +
      esc(title === "单词详情" ? title + " · " + current.word : title) +
      "</h2>" +
      btn("close", "关闭", "x") +
      "</div>" +
      html;
    draw();
    if (!dialog.open) dialog.showModal();
  }
  let expanded = false,
    hideTranslation = false;
  function sentencesFor(w) {
    const seen = new Set();
    return [
      ...(w.personalExamples || []),
      ...(w.lesson?.examples || []),
      ...(w.examples || []),
      ...(w.corpus || []),
    ].filter((e) => {
      const k = e.phrase?.toLowerCase().replace(/[\s.,!?“”"']/g, "");
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  function highlight(phrase, w) {
    const variants = (w.forms || [w.word])
      .filter(Boolean)
      .map((v) => v.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"))
      .map((v) => v.replaceAll(" ", "[\\s-]+"))
      .join("|");
    if (!variants) return esc(phrase);
    return phrase
      .split(new RegExp("(?<![a-z])(" + variants + ")(?![a-z])", "ig"))
      .map((t, i) => (i % 2 ? "<mark>" + esc(t) + "</mark>" : esc(t)))
      .join("");
  }
  function sentenceRow(e, w, hide, ordinal) {
    const credit = e.credit
      ? '<details class="credit"><summary>Tatoeba · 署名</summary>' +
        esc(e.credit) +
        ' · <a href="https://www.manythings.org/anki/" target="_blank" rel="noopener noreferrer">ManyThings</a> · <a href="https://creativecommons.org/licenses/by/2.0/fr/" target="_blank" rel="noopener noreferrer">CC BY 2.0 FR</a></details>'
      : e.personal
        ? "<small>来自我的墨墨</small>"
        : "";
    return (
      '<div class="sentence" data-en="' +
      esc(e.phrase) +
      '" data-zh="' +
      esc(e.interpretation) +
      '"><div>' +
      highlight(e.phrase, w) +
      (e.interpretation
        ? '<small class="translation" ' +
          (hide ? "hidden" : "") +
          ">" +
          esc(e.interpretation) +
          "</small>"
        : "") +
      credit +
      pinButton(e, w) +
      (e.phrase.length <= 600
        ? '<button class="textbtn pin" data-do="ai:explain" data-word="' +
          esc(w.word) +
          '">' +
          icon("sparkles") +
          "AI 精读</button>"
        : "") +
      (ordinal !== undefined && !e.personal && !e.credit && e.interpretation
        ? action(
            "cloud:phrase:" + ordinal,
            "存到墨墨",
            "cloud-upload",
            "textbtn pushline",
          )
        : "") +
      "</div>" +
      speaker(e.phrase) +
      "</div>"
    );
  }
  function sentenceBlock(w) {
    const rows = sentencesFor(w);
    if (!rows.length) return "";
    return (
      '<section class="lex contexts"><div class="between"><h3>' +
      icon("quote") +
      "语境例句 <small>" +
      rows.length +
      "</small></h3>" +
      action(
        "translations",
        hideTranslation ? "显示译文" : "隐藏译文",
        hideTranslation ? "eye" : "eye-off",
        "textbtn",
      ) +
      "</div>" +
      rows
        .slice(0, expanded ? rows.length : 3)
        .map((e, i) => sentenceRow(e, w, hideTranslation, i))
        .join("") +
      (rows.length > 3
        ? action(
            "expand",
            expanded ? "收起例句" : "展开其余 " + (rows.length - 3) + " 句",
            expanded ? "chevron-up" : "chevron-down",
            "moreExamples",
          )
        : "") +
      "</section>"
    );
  }
  function practiceContext(w, open) {
    const slot = dialog.querySelector(".practice-context");
    const fill = () => {
      const rows = sentencesFor(w);
      if (!slot.isConnected || !rows.length) return;
      let n = (w.exampleIndex || 0) % rows.length;
      slot.innerHTML =
        '<div class="between"><small>语境提示 · ' +
        (n + 1) +
        " / " +
        rows.length +
        "</small>" +
        (rows.length > 1
          ? action("switchExample", "换一句", "refresh-cw", "textbtn")
          : "") +
        "</div>" +
        sentenceRow(rows[n], w, !open);
      draw();
    };
    fill();
    if (!w.corpus)
      api("lexicon?word=" + encodeURIComponent(w.word))
        .then(({ forms, lesson, corpus }) => {
          Object.assign(w, { forms, lesson, corpus });
          fill();
        })
        .catch(() => {});
  }

  let current;
  let activeAudio;
  function stopVoice() {
    const a = activeAudio;
    if (!a) return;
    activeAudio = null;
    a.request.abort();
    a.audio.pause();
    if (a.url) URL.revokeObjectURL(a.url);
    a.button.classList.remove("playing");
    a.button.removeAttribute("aria-busy");
  }
  function speaker(text, slow = false, label = "") {
    if (!text || text.length > 600) return "";
    return (
      '<button class="listen ' +
      (label ? "labeled" : "") +
      '" data-do="speak" data-say="' +
      esc(text) +
      '" data-slow="' +
      slow +
      '" aria-label="' +
      (slow ? "慢速朗读" : "朗读") +
      " " +
      esc(text) +
      '" title="微软 Zira · ' +
      (slow ? "慢速" : "美式英语") +
      '">' +
      icon(slow ? "snail" : "volume-2") +
      label +
      "</button>"
    );
  }
  async function playVoice(button) {
    const same = activeAudio?.button === button;
    stopVoice();
    if (same) return;
    const a = (activeAudio = {
      button,
      audio: new Audio(),
      request: new AbortController(),
    });
    button.classList.add("playing");
    button.setAttribute("aria-busy", "true");
    try {
      const r = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: a.request.signal,
        body: JSON.stringify({
          text: button.dataset.say,
          slow: button.dataset.slow === "true",
        }),
      });
      if (!r.ok) throw Error();
      const blob = await r.blob();
      if (a !== activeAudio) return;
      a.audio.src = a.url = URL.createObjectURL(blob);
      a.audio.onended = () => {
        if (activeAudio === a) stopVoice();
      };
      await a.audio.play();
      button.removeAttribute("aria-busy");
    } catch {
      if (activeAudio !== a) return;
      stopVoice();
      const message =
        "朗读失败，请检查 Windows 是否已安装 Microsoft Zira 英语语音。";
      if (dialog.open) {
        const warning = document.createElement("small");
        warning.textContent = message;
        button.after(warning);
        setTimeout(() => warning.remove(), 4000);
      } else toast(message);
    }
  }
  const formNames = {
    p: "过去式",
    d: "过去分词",
    i: "现在分词",
    3: "第三人称单数",
    s: "复数",
    r: "比较级",
    t: "最高级",
    0: "原形",
  };
  const examNames = {
    zk: "中考",
    gk: "高考",
    ky: "考研",
    cet4: "四级",
    cet6: "六级",
    ielts: "雅思",
    toefl: "托福",
    gre: "GRE",
    tem4: "专四",
    tem8: "专八",
  };
  function senses(text) {
    return text
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [prefix = ""] =
          line.match(/^(?:[a-z]{1,6}\.\s*|\[[^\]]{1,12}\])/) || [];
        return (
          '<div class="sense">' +
          (prefix ? "<b>" + esc(prefix) + "</b>" : "") +
          "<span>" +
          esc(line.slice(prefix.length)) +
          "</span></div>"
        );
      })
      .join("");
  }
  function block(title, symbol, content) {
    return content
      ? '<section class="lex"><h3>' +
          icon(symbol) +
          title +
          "</h3>" +
          content +
          "</section>"
      : "";
  }
  function showDetail(w, pending = false) {
    current = w;
    const forms = (w.exchange || "")
      .split("/")
      .map((pair) => pair.split(":"))
      .filter(([type, value]) => value && Object.hasOwn(formNames, type));
    const tags = (w.tags || "")
      .split(" ")
      .filter((t) => Object.hasOwn(examNames, t))
      .map((t) => examNames[t]);
    if (w.oxford === "1") tags.unshift("牛津核心词");
    const lesson = w.lesson;
    const pos = dialog.scrollTop;
    modal(
      "单词详情",
      '<div class="lexhead"><div class="between"><strong>' +
        esc(w.word) +
        "</strong>" +
        star(w, "current") +
        "</div>" +
        '<div class="sounds"><span>' +
        pron(w) +
        "</span>" +
        speaker(w.word, false, "美音") +
        speaker(w.word, true, "慢速") +
        "</div>" +
        (tags.length
          ? '<div class="tags">' +
            tags.map((t) => "<span>" + t + "</span>").join("") +
            "</div>"
          : "") +
        "</div>" +
        '<div class="lexbody">' +
        block(
          "核心释义",
          "book-open",
          senses(w.meaning || (pending ? "查询中…" : "本地词典暂无释义")),
        ) +
        "<div data-dictionary-slot></div>" +
        block(
          "我的墨墨释义",
          "notebook-pen",
          (w.personal || []).map((t) => "<p>" + esc(t) + "</p>").join(""),
        ) +
        sentenceBlock(w) +
        examplesTool(w) +
        memoDetail(w) +
        (lesson
          ? block(
              "搭配与用法",
              "lightbulb",
              '<div class="usage"><b>' +
                esc(lesson.phrase) +
                "</b><p>" +
                esc(lesson.note) +
                "</p></div>",
            )
          : "") +
        block(
          "词形变化",
          "shuffle",
          forms.length
            ? '<div class="forms">' +
                forms
                  .map(
                    ([type, value]) =>
                      '<button data-do="related" data-word="' +
                      esc(value) +
                      '"><small>' +
                      formNames[type] +
                      "</small>" +
                      esc(value) +
                      "</button>",
                  )
                  .join("") +
                "</div>"
            : "",
        ) +
        block("英文释义", "languages", senses((w.english || []).join("\n"))) +
        '<div class="source">' +
        (pending
          ? "正在查询墨墨…"
          : w.verified
            ? "墨墨已收录"
            : "墨墨暂无返回") +
        " · ECDICT · Microsoft Zira</div></div>" +
        '<div class="lexfoot">' +
        action("cloud:menu", "墨墨同步", "cloud", "soft") +
        action("solo", "练习这个词", "layers", "primary") +
        "</div>",
    );
    if (state.dictionary) {
      dialog
        .querySelector("[data-dictionary-slot]")
        .replaceWith(state.dictionary.host);
    }
    dialog.scrollTop = pos;
    if (activeAudio && !activeAudio.button.isConnected) {
      const replacement = [...dialog.querySelectorAll(".listen")].find(
        (b) =>
          b.dataset.say === activeAudio.button.dataset.say &&
          b.dataset.slow === activeAudio.button.dataset.slow,
      );
      if (replacement) {
        activeAudio.button = replacement;
        replacement.classList.add("playing");
      }
    }
  }
  async function detail(w) {
    expanded = false;
    stopVoice();
    const id = ++detailRequest;
    const item = { ...w };
    state.dictionary = {
      id,
      host: document.createElement("div"),
      props: {
        word: w.word,
        localOnly: localOnly(),
        renderExample: (row) =>
          sentenceRow(row, { word: w.word, forms: item.forms }, false),
        modelName,
      },
    };
    dialog.scrollTop = 0;
    showDetail(w, true);
    const get = (path) => api(path + "?word=" + encodeURIComponent(w.word));
    const update = (data) => {
      if (id === detailRequest && dialog.open) {
        Object.assign(item, data);
        showDetail(item, pending);
      }
    };
    let pending = true;
    const base = days.find((d) => key(d) === key(w)) || w;
    get("lexicon")
      .then((d) =>
        update({
          ...d,
          meaning: base.meaning || d.meaning,
          phonetic: base.phonetic || d.phonetic,
        }),
      )
      .catch(() => {});
    try {
      const data = await get("word");
      pending = false;
      update({
        verified: data.verified,
        notes: data.notes,
        record: data.record,
        partial: data.partial,
        personal: data.personal,
        personalExamples: (data.examples || []).map((e) => ({
          ...e,
          personal: true,
        })),
      });
    } catch {
      pending = false;
      update({});
    }
  }
  let queue, index, miss;
  function practice(arr, random = false) {
    if (!arr.length) {
      toast("当前列表没有可练习的词");
      return;
    }
    queue = arr.slice();
    index = 0;
    miss = [];
    if (random)
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    card(false);
  }
  function card(open) {
    current = queue[index];
    modal(
      "词卡练习　" + (index + 1) + " / " + queue.length,
      '<div class="big">' +
        esc(current.word) +
        '</div><div class="pron">' +
        pron(current) +
        speaker(current.word) +
        speaker(current.word, true) +
        star(current, "current") +
        "</div>" +
        (open
          ? '<div class="definition">' +
            esc(
              current.meaning ||
                current.personal?.[0] ||
                "暂无释义，可收藏后查阅",
            ) +
            "</div>"
          : '<p class="muted" style="text-align:center">先回想这个词的意思</p>') +
        '<div class="practice-context"></div><div class="actions">' +
        (open
          ? action("no", "还不熟", "rotate-ccw") +
            action("yes", "记住了", "check", "primary")
          : action("flip", "查看释义", "eye", "primary")) +
        "</div>",
    );
    practiceContext(current, open);
  }
  function rate(yes) {
    logStudy(current, yes, "card");
    if (!yes) miss.push(current);
    if (++index < queue.length) return card(false);
    modal(
      "本轮完成",
      '<div class="big">' +
        (index - miss.length) +
        " / " +
        index +
        ' 记住了</div><p class="muted">本轮结果仅保存在此浏览器，不改变墨墨进度。</p><div class="actions">' +
        action("close", "完成") +
        action(
          "retry",
          miss.length ? "重练 " + miss.length + " 词" : "再来一轮",
          "rotate-ccw",
          "primary",
        ) +
        "</div>",
    );
  }
  function handle(e) {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    const [cmd, id] = b.dataset.do.split(":");
    const w =
      id === "current" ? current : id === "day" ? days[day] : words()[id];
    if (cmd !== "speak" && cmd !== "save") stopVoice();
    if (cmd === "ai") {
      coach(id, b);
      return;
    }
    if (cmd === "lab") {
      labAction(id, b);
      return;
    }
    if (studyAction(cmd, id, b)) return;
    switch (cmd) {
      case "speak":
        playVoice(b);
        break;
      case "translations":
        hideTranslation = !hideTranslation;
        dialog
          .querySelectorAll(".contexts .translation")
          .forEach((t) => (t.hidden = hideTranslation));
        b.outerHTML = action(
          "translations",
          hideTranslation ? "显示译文" : "隐藏译文",
          hideTranslation ? "eye" : "eye-off",
          "textbtn",
        );
        draw();
        break;
      case "expand": {
        expanded = !expanded;
        const section = dialog.querySelector(".contexts");
        section.outerHTML = sentenceBlock(current);
        if (!expanded)
          dialog
            .querySelector(".contexts")
            .scrollIntoView({ block: "nearest" });
        draw();
        break;
      }
      case "switchExample":
        current.exampleIndex = (current.exampleIndex || 0) + 1;
        practiceContext(current, !!dialog.querySelector(".definition"));
        break;
      case "solo":
        detailRequest++;
        practice([current]);
        break;
      case "related":
        detail({ word: b.dataset.word });
        break;
      case "change":
        day = (day + 1) % days.length;
        daily();
        draw();
        break;
      case "filter":
        filter = id;
        table();
        draw();
        break;
      case "hide":
        hidden = !hidden;
        table();
        draw();
        break;
      case "reveal":
        if (hidden && b.textContent === "••••••" && w.meaning) {
          b.textContent = w.meaning.split("\n")[0];
          return;
        }
        detail(w);
        break;
      case "save": {
        const remove = has(w);
        saved = remove
          ? saved.filter((i) => key(i) !== key(w))
          : [
              {
                word: w.word,
                meaning: w.meaning,
                phonetic: w.phonetic,
                examples: w.examples,
              },
              ...saved,
            ];
        localStorage.setItem("favorites", JSON.stringify(saved));
        if (dialog.open) b.outerHTML = star(w, "current");
        else toast(remove ? "已取消收藏" : "已加入我的收藏");
        render();
        break;
      }
      case "detail":
        detail(w);
        break;
      case "close":
        dialog.close();
        break;
      case "prev":
        offset -= 10;
        loadBooks();
        break;
      case "next":
        offset += 10;
        loadBooks();
        break;
      case "back":
        loadBooks();
        break;
      case "book": {
        const target = books[id],
          request = ++bookRequest;
        b.disabled = true;
        api("book?id=" + encodeURIComponent(target.id))
          .then((items) => {
            if (request === bookRequest) {
              book = { ...target, items };
              render();
            }
          })
          .catch(() => {
            b.disabled = false;
            toast("词本读取失败，请重试");
          });
        break;
      }
      case "start":
        practice(
          today.length
            ? today.slice().sort((a, b) => Number(a.done) - Number(b.done))
            : days,
        );
        break;
      case "random":
        practice(filtered(), true);
        break;
      case "flip":
        card(true);
        break;
      case "yes":
      case "no":
        rate(cmd === "yes");
        break;
      case "retry":
        practice(miss.length ? miss : queue, true);
        break;
    }
  }
  document.addEventListener("click", handle);
  dialog.onclose = () => {
    if (dialog.open) return;
    state.dictionary = null;
    stopVoice();
    detailRequest++;
  };
  $("#sync").onclick = async () => {
    if (page === "books") loadBooks();
    if (page === "insights") loadReport();
    await sync();
    toast(connected ? "墨墨数据已刷新" : "墨墨连接失败，请检查密钥或网络");
  };
  $(".avatar").onclick = () =>
    modal(
      "学习设置",
      "<p>墨墨背单词 · " +
        (connected ? "已连接" : "未连接") +
        '</p><p class="muted">每天先打开墨墨 App 并开启自动同步，再刷新今日词单。收藏和练习仅保存在这个浏览器中。</p><label><input type="checkbox" style="width:auto" ' +
        (hidden ? "checked" : "") +
        "> 隐藏词单释义</label>" +
        modelSettings(),
    );
  dialog.onchange = (e) => {
    if (e.target.id === "autoDictionary") {
      localStorage.setItem("orbit.autoDictionary", String(e.target.checked));
      return;
    }
    if (e.target.id === "localOnly") {
      localStorage.setItem("orbit.localOnly", String(e.target.checked));
      return;
    }
    if (e.target.type !== "checkbox") return;
    hidden = e.target.checked;
    table();
    draw();
  };
  $("#search").onsubmit = (e) => {
    e.preventDefault();
    const word = $("input").value.trim();
    if (word)
      detail(
        [...today, ...days].find((w) => key(w) === word.toLowerCase()) || {
          word,
        },
      );
  };
  document.onkeydown = (e) => {
    if (e.key === "/" && !dialog.open && e.target.tagName !== "INPUT") {
      e.preventDefault();
      $("input").focus();
    }
  };
  const shared = {
    state,
    action,
    days,
    icon,
    esc,
    sentenceRow,
    speaker,
    $,
    draw,
    key,
    modal,
    dialog,
    api,
    sentencesFor,
    playVoice,
    get today() {
      return today;
    },
    get page() {
      return page;
    },
    get current() {
      return current;
    },
    get saved() {
      return saved;
    },
    cancelDetail() {
      detailRequest++;
    },
    get session() {
      return getSession();
    },
  };
  const {
    examplesTool,
    coach,
    modelSettings,
    modelNotice,
    localOnly,
    modelName,
    reviewTool,
    storyTool,
  } = createCoach(shared);
  Object.assign(shared, { reviewTool, storyTool });
  const { pinButton, labAction, showExplore } = createExplore(shared);
  Object.assign(shared, {
    showExplore,
    dateKey,
    learned,
    overview,
    filtered,
    toast,
    practice,
    highlight,
    block,
    loadBooks,
    sync,
    detail,
  });
  const { studio, loadReport, memoDetail, logStudy, studyAction, getSession } =
    createStudy(shared);
  window.onhashchange = route;
  route();
  sync();

  // The user's local-only preference applies to all model requests.
  function enableSelectionLookup() {
    const panel = document.createElement("section");
    panel.id = "lookup";
    panel.setAttribute("popover", "manual");
    panel.setAttribute("aria-label", "划词查词");
    let request,
      anchor,
      word,
      result,
      timer,
      dragging = false;
    function dismiss() {
      clearTimeout(timer);
      request?.abort();
      if (activeAudio && panel.contains(activeAudio.button)) stopVoice();
      panel.remove();
      anchor = null;
    }
    function selection() {
      const s = window.getSelection();
      if (
        !s.rangeCount ||
        s.isCollapsed ||
        document.activeElement?.matches("input,textarea,[contenteditable=true]")
      )
        return;
      const range = s.getRangeAt(0);
      const parent = range.commonAncestorContainer;
      const el = parent.nodeType === 1 ? parent : parent.parentElement;
      if (
        !el?.closest("main,dialog") ||
        el.closest(
          "#lookup,textarea,input,[contenteditable=true],.credit,footer",
        )
      )
        return;
      const raw = s.toString().trim().replace(/\s+/g, " ");
      if (!/[a-z]/i.test(raw) || /\p{Script=Han}/u.test(raw)) return;
      const normalize = (t) =>
        t
          .replace(/^[“‘"'(]+|[’”"'),.!?;:]+$/g, "")
          .replace(/[’‘]/g, "'")
          .replace(/[‐‑]/g, "-")
          .replace(/\s+/g, " ")
          .trim();
      const term = normalize(raw);
      const single =
        /^[a-z]+(?:['-][a-z]+)*$/i.test(term) && term.length <= 100;
      const example = el.closest("[data-en]")?.dataset;
      const known =
        example?.zh && normalize(example.en) === term ? example.zh : null;
      return {
        text: single ? term : raw,
        term,
        single,
        known,
        rect: range.getBoundingClientRect(),
      };
    }
    function position() {
      if (!anchor) return;
      const { width, height } = panel.getBoundingClientRect();
      const left = (anchor.left + anchor.right - width) / 2;
      const above = anchor.top - height - 10;
      const below = anchor.bottom + 10;
      panel.style.left =
        Math.max(10, Math.min(left, innerWidth - width - 10)) + "px";
      panel.style.top =
        Math.max(
          10,
          Math.min(above >= 10 ? above : below, innerHeight - height - 10),
        ) + "px";
    }
    function paint(full = false) {
      const d = result;
      const meaning = d?.meaning || d?.english?.filter(Boolean).join("\n");
      let content = d
        ? meaning
          ? senses(full ? meaning : meaning.split("\n").slice(0, 2).join("\n"))
          : "<small>本地词典没有找到这个词条。</small>"
        : "<small>正在查词…</small>";
      if (full && d) {
        const rows = sentencesFor(d).slice(0, 2);
        if (d.lesson?.note) content += "<p>" + esc(d.lesson.note) + "</p>";
        content += rows.map((e) => sentenceRow(e, d, false)).join("");
        if (d.english?.length && d.meaning)
          content +=
            '<div class="lookup-english" lang="en">' +
            senses(d.english.slice(0, 3).join("\n")) +
            "</div>";
      }
      panel.innerHTML =
        '<div class="between"><strong>' +
        esc(word) +
        "</strong>" +
        speaker(word) +
        '<button class="icon" aria-label="关闭划词" data-lookup="close">' +
        icon("x") +
        "</button></div>" +
        (d?.phonetic ? "<small>" + pron(d) + "</small>" : "") +
        '<div class="lookup-body" aria-live="polite">' +
        content +
        "</div>" +
        '<button class="lookup-more" data-lookup="more">' +
        icon(dialog.open ? "book-open" : "search") +
        (dialog.open
          ? full
            ? "收起详情"
            : "展开释义与例句"
          : "查看单词详情") +
        "</button>";
      panel.classList.toggle("full", full);
      draw();
      position();
    }
    function paintTranslation(source, translation, pending = false) {
      panel.classList.remove("full");
      panel.classList.add("passage");
      panel.innerHTML =
        '<div class="between"><small>' +
        esc(source) +
        "</small>" +
        speaker(word) +
        '<button class="icon" aria-label="关闭划词" data-lookup="close">' +
        icon("x") +
        "</button></div>" +
        '<div class="lookup-body"><div class="original">' +
        esc(word) +
        '</div><div class="translated" role="status">' +
        esc(translation) +
        "</div></div>" +
        '<div class="engines"><button data-lookup="ollama" ' +
        (pending && source === "本地千问" ? "disabled" : "") +
        ">" +
        icon("laptop") +
        '本地千问</button><button data-lookup="xing" ' +
        (pending && source === "Xing4.1-Preview" ? "disabled" : "") +
        ">" +
        icon("cloud") +
        'Xing 优先</button></div><small class="privacy">' +
        modelNotice() +
        "</small>";
      if (localOnly())
        panel.querySelector('[data-lookup="xing"]').hidden = true;
      draw();
      position();
    }
    async function translateSelection(provider, pick) {
      request?.abort();
      const task = (request = new AbortController());
      const source = provider !== "ollama" ? "Xing4.1-Preview" : "本地千问";
      paintTranslation(source, "翻译中…", true);
      try {
        const r = await fetch("/api/translate", {
          method: "POST",
          signal: task.signal,
          headers: {
            "Content-Type": "application/json",
            "X-WordOrbit": "translate",
          },
          body: JSON.stringify({ text: word, provider }),
        });
        const data = await r.json();
        if (task.signal.aborted || !panel.isConnected) return;
        if (!data.translation && pick && (await offlineTranslation(pick)))
          return;
        paintTranslation(
          data.provider ? modelName(data) : "翻译未完成",
          data.translation || data.error || "暂无译文，请重试。",
        );
      } catch {
        if (task.signal.aborted || !panel.isConnected) return;
        if (pick && (await offlineTranslation(pick))) return;
        paintTranslation(source, "翻译失败，请检查本地服务。");
      }
    }
    async function lookup() {
      if (dragging) return;
      const pick = selection();
      if (!pick || !pick.rect.width) return;
      if (panel.isConnected && word === pick.text) return;
      dismiss();
      word = pick.text;
      anchor = pick.rect;
      result = null;
      (dialog.open ? dialog : document.body).append(panel);
      panel.classList.remove("passage", "full");
      panel.showPopover();
      if (word.length > 600) {
        panel.innerHTML =
          "<small>一次最多翻译 600 个字符，请缩短选区。</small>";
        position();
        return;
      }
      if (!pick.single)
        return translateSelection(localOnly() ? "ollama" : "auto", pick);
      return lookupWord();
    }
    async function offlineTranslation(pick) {
      if (pick.known) {
        paintTranslation("原句译文", pick.known);
        return true;
      }
      if (
        pick.term.length <= 100 &&
        /^[a-z'-]+(?: [a-z'-]+){1,9}$/i.test(pick.term)
      ) {
        const task = (request = new AbortController());
        paintTranslation("本地词典", "正在查找短语…", true);
        try {
          const r = await fetch(
            "/api/lexicon?word=" + encodeURIComponent(pick.term),
            { signal: task.signal },
          );
          const d = await r.json();
          if (task.signal.aborted || !panel.isConnected) return true;
          if (d.meaning) {
            paintTranslation("本地词典", d.meaning);
            return true;
          }
        } catch {
          if (task.signal.aborted) return true;
        }
      }
      return false;
    }
    async function lookupWord() {
      paint();
      const task = (request = new AbortController());
      try {
        const r = await fetch("/api/lexicon?word=" + encodeURIComponent(word), {
          signal: task.signal,
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (task.signal.aborted || !panel.isConnected) return;
        result = data;
        const dailyWord = days.find((d) => key(d) === word.toLowerCase());
        if (dailyWord) Object.assign(result, dailyWord);
        paint(panel.classList.contains("full"));
      } catch {
        if (!task.signal.aborted && panel.isConnected)
          panel.querySelector(".lookup-body").textContent =
            "暂时无法查词，请检查本地服务。";
      }
    }
    panel.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) e.preventDefault();
    });
    panel.addEventListener("click", (e) => {
      const control = e.target.closest("[data-lookup]");
      if (!control) return;
      if (["ollama", "xing"].includes(control.dataset.lookup))
        return translateSelection(control.dataset.lookup);
      if (control.dataset.lookup === "close") {
        dismiss();
        window.getSelection().removeAllRanges();
      } else if (dialog.open) paint(!panel.classList.contains("full"));
      else {
        dismiss();
        window.getSelection().removeAllRanges();
        detail({ word });
      }
    });
    let startX, startY;
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (panel.contains(e.target)) return;
        startX = e.clientX;
        startY = e.clientY;
        dragging = true;
        dismiss();
      },
      true,
    );
    document.addEventListener(
      "pointerup",
      (e) => {
        dragging = false;
        if (panel.contains(e.target) || e.button !== 0) return;
        clearTimeout(timer);
        timer = setTimeout(lookup, 20);
      },
      true,
    );
    document.addEventListener("pointercancel", () => {
      dragging = false;
    });
    document.addEventListener("selectionchange", () => {
      if (dragging || panel.contains(document.activeElement)) return;
      clearTimeout(timer);
      if (window.getSelection().isCollapsed) {
        if (panel.isConnected) dismiss();
        return;
      }
      timer = setTimeout(lookup, 150);
    });
    document.addEventListener(
      "click",
      (e) => {
        if (
          !panel.contains(e.target) &&
          e.detail &&
          Math.hypot(e.clientX - startX, e.clientY - startY) > 3 &&
          e.target.closest(".word,.reportRow,#daily .big") &&
          selection()
        ) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true,
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && panel.isConnected) {
          e.preventDefault();
          e.stopPropagation();
          dismiss();
          window.getSelection().removeAllRanges();
        }
      },
      true,
    );
    document.addEventListener(
      "scroll",
      (e) => {
        if (panel.isConnected && !panel.contains(e.target)) dismiss();
      },
      true,
    );
    window.addEventListener("resize", dismiss);
    window.addEventListener("hashchange", dismiss);
    dialog.addEventListener("close", dismiss);
  }
  enableSelectionLookup();
}
