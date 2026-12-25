export function createExplore(ctx) {
  const {
    key,
    esc,
    icon,
    draw,
    $,
    action,
    sentenceRow,
    modal,
    dialog,
    days,
    api,
    sentencesFor,
    speaker,
    playVoice,
    storyTool,
  } = ctx;
  // Story scenes share the same local speech and sentence tools as the word cards.
  const lunarScenes = {
    start: [
      "一封迟到的信",
      "At the top of the radio tower, you find a letter addressed to you. It was sent from the Moon tomorrow.",
      "在无线电塔顶，你发现一封写给自己的信。它是明天从月球寄出的。",
      "at the top of",
      ["Read the letter", "inside"],
      ["Trace the signal", "signal"],
    ],
    inside: [
      "信里的请求",
      "“I have a fever and a sore throat. Please bring the first aid kit to Gate Seven,” the pilot writes. Which bag will you take?",
      "飞行员写道：“我发烧了，嗓子也疼。请把急救箱带到七号门。”你要带哪个包？",
      "first aid",
      ["The bag with bandages", "pilot"],
      [
        "The bag with spare cables",
        "inside",
        "first aid kit 是急救箱。bandages 是绷带，cables 是电缆。",
      ],
    ],
    signal: [
      "深空回声",
      "A voice says, “Someone tried to forge my signature on the launch order.” What happened?",
      "一个声音说：“有人试图在发射指令上伪造我的签名。”发生了什么？",
      "forge",
      [
        "Someone heated a piece of steel",
        "signal",
        "forge 后接 signature 时，意思是伪造签名。",
      ],
      ["Someone copied a name to deceive others", "engineer"],
    ],
    pilot: [
      "七号门",
      "The pilot hands you a slice of toast. “My daughter is still waiting for my birthday message. The radio has enough power for one transmission.”",
      "飞行员递给你一片吐司。“我女儿还在等我的生日祝福。电台的电只够再发一次信号。”",
      "a slice of",
      ["Send the birthday message", "birthday"],
      ["Send the pilot’s location", "rescue"],
    ],
    engineer: [
      "停机坪",
      "An engineer has an idea. “We could forge a new key from this metal, or we could forge an alliance with the crew.”",
      "工程师有了主意。“我们可以用这块金属锻造一把新钥匙，也可以和船员们结盟。”",
      "forge",
      ["Make the key", "key"],
      ["Ask the crew for help", "alliance"],
    ],
    birthday: [
      "月光生日会",
      "Every radio on Earth plays the birthday message. A little girl laughs, and a thousand strangers join the party.",
      "地球上所有的收音机都响起了生日祝福。小女孩笑了，一千位陌生人加入了这场派对。",
      "message",
    ],
    rescue: [
      "星际救援",
      "A rescue ship reaches the pilot before dawn. The first aid kit you brought is still on board when you fly home together.",
      "黎明前，救援飞船找到了飞行员。你们一起飞回家时，你带来的急救箱还在船上。",
      "first aid",
    ],
    key: [
      "时间邮局",
      "The key opens a tiny post office. Inside, you find a blank envelope and a clock that runs backward.",
      "钥匙打开了一间小小的邮局。里面有一个空信封和一只倒着走的钟。",
      "envelope",
    ],
    alliance: [
      "新的星座",
      "The crew cancels the launch. Together you forge a bond that lasts long after the last starship leaves.",
      "船员们取消了发射。你们建立了深厚的情谊，即使最后一艘星舰离去，这份情谊仍在。",
      "forge",
    ],
  };
  const endings = ["birthday", "rescue", "key", "alliance"];
  const readLab = (name) =>
    JSON.parse(localStorage.getItem("orbit." + name) || "[]");
  const storeLab = (name, value) =>
    localStorage.setItem("orbit." + name, JSON.stringify(value));
  const pins = () => readLab("pins");
  let currentScene,
    puzzle,
    shelfHidden = false;
  function pinButton(e, w) {
    const on = pins().some((item) => item.phrase === e.phrase);
    const data = {
      phrase: e.phrase,
      interpretation: e.interpretation,
      credit: e.credit,
      word: w.word,
    };
    return (
      '<button data-do="lab:pin" class="textbtn pin" data-pin="' +
      esc(JSON.stringify(data)) +
      '" aria-pressed="' +
      on +
      '">' +
      icon(on ? "bookmark-check" : "bookmark") +
      (on ? "已收进胶囊" : "收藏例句") +
      "</button>"
    );
  }
  function togglePin(button) {
    const data = JSON.parse(button.dataset.pin);
    const items = pins(),
      exists = items.some((i) => i.phrase === data.phrase);
    storeLab(
      "pins",
      exists ? items.filter((i) => i.phrase !== data.phrase) : [data, ...items],
    );
    document.querySelectorAll("[data-pin]").forEach((b) => {
      if (JSON.parse(b.dataset.pin).phrase === data.phrase)
        b.outerHTML = pinButton(data, data);
    });
    if (ctx.page === "explore") showExplore();
    draw();
  }
  function showExplore() {
    const found = readLab("endings"),
      savedLines = pins();
    const best = Number(localStorage.getItem("orbit.best") || 0);
    const previous = localStorage.getItem("orbit.scene");
    const resume =
      previous &&
      Object.hasOwn(lunarScenes, previous) &&
      previous !== "start" &&
      !endings.includes(previous);
    $("#explore").innerHTML =
      '<div class="moon"><div class="moonText"><span>' +
      icon("book-open") +
      " 互动故事  ·  " +
      found.length +
      " / 4 个结局</span><h1>月背来信</h1><p>你收到一封明天才会寄出的信。<br>读懂英文线索，选择你的下一步。</p>" +
      action("lab:story", resume ? "继续故事" : "开启故事", "play", "primary") +
      (resume ? action("lab:restart", "从头开始", "", "again") : "") +
      '</div></div><div class="labGrid"><div><section class="card"><div class="between"><h2>' +
      icon("headphones") +
      "听力拼图</h2><small>最佳连对 " +
      best +
      ' 句</small></div><p>听一遍英文，把打乱的词块拼回原句。</p><div class="demoTiles"><span>the stars</span><span>Look</span><span>at</span></div><div class="labButtons">' +
      action("lab:mix", "今日词单", "shuffle", "primary") +
      (savedLines.length ? action("lab:mine", "用收藏出题", "bookmark") : "") +
      "</div></section>" +
      storyTool() +
      '<section class="card"><h2>' +
      icon("telescope") +
      '结局星图</h2><div class="constellation">' +
      endings
        .map(
          (id, i) =>
            '<button data-do="lab:ending:' +
            id +
            '" ' +
            (found.includes(id) ? "" : "disabled") +
            ">" +
            icon(found.includes(id) ? "sparkles" : "lock-keyhole") +
            "<span>" +
            (found.includes(id) ? lunarScenes[id][0] : "未解锁 " + (i + 1)) +
            "</span></button>",
        )
        .join("") +
      "</div><small>重读故事，试试另一条路线。</small></section></div>" +
      '<section class="card capsule"><div class="between"><h2>' +
      icon("bookmark") +
      "句子胶囊</h2><small>" +
      savedLines.length +
      " 句 · 本机</small></div>" +
      (savedLines.length
        ? '<div class="labButtons">' +
          (savedLines.some((e) => e.interpretation)
            ? action(
                "lab:hide",
                shelfHidden ? "显示译文" : "隐藏译文",
                shelfHidden ? "eye" : "eye-off",
                "textbtn",
              )
            : "") +
          action("lab:mine", "听力挑战", "headphones", "textbtn") +
          '</div><div class="shelf">' +
          savedLines.map((e) => sentenceRow(e, e, shelfHidden)).join("") +
          "</div>"
        : '<p>在故事或单词详情里点「收藏例句」，把喜欢的表达留给下一次练习。</p><div class="starter"><small>试着收藏这一句</small>' +
          sentenceRow(
            {
              phrase: lunarScenes.start[1],
              interpretation: lunarScenes.start[2],
            },
            { word: "at the top of" },
            false,
          ) +
          "</div>") +
      "</section></div>";
    draw();
  }
  function scene(id) {
    if (!Object.hasOwn(lunarScenes, id)) return;
    currentScene = id;
    localStorage.setItem("orbit.scene", id);
    const [title, phrase, interpretation, word, ...options] = lunarScenes[id];
    const end = !options.length;
    if (end) storeLab("endings", [...new Set([...readLab("endings"), id])]);
    showExplore();
    const step = end
      ? 4
      : id === "start"
        ? 1
        : ["inside", "signal"].includes(id)
          ? 2
          : 3;
    modal(
      "月背来信　" + step + " / 4",
      '<div class="storyArt"><span>' +
        (end ? "已解锁结局" : "第 " + step + " 幕") +
        "</span><h3>" +
        title +
        '</h3></div><div class="storyText">' +
        sentenceRow({ phrase, interpretation }, { word }, true) +
        action("lab:translate", "显示译文", "languages", "textbtn") +
        '</div><div id="plotHint" role="status"></div>' +
        (end
          ? '<div class="actions">' +
            action("close", "返回星图") +
            action("lab:restart", "探索其他结局", "rotate-ccw", "primary") +
            "</div>"
          : options
              .map(([label], i) =>
                action("lab:choose:" + i, label, "corner-down-right", "branch"),
              )
              .join("")),
    );
    dialog.scrollTop = 0;
  }
  function shuffleTiles(list) {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function chunks(phrase) {
    const tokens = phrase.trim().split(/\s+/);
    const size = Math.max(1, Math.ceil(tokens.length / 9));
    const groups = [];
    for (let i = 0; i < tokens.length; i += size)
      groups.push(tokens.slice(i, i + size).join(" "));
    return groups;
  }
  async function startPuzzle(mine) {
    const p = (puzzle = { rows: [], mine, index: 0, right: 0, streak: 0 });
    modal("听力拼图", '<p id="loadingPuzzle">正在准备句子…</p>');
    const ready = $("#loadingPuzzle");
    if (mine) p.rows = shuffleTiles(pins());
    else {
      const source = shuffleTiles(ctx.today.length ? ctx.today : days).slice(
        0,
        15,
      );
      const pools = await Promise.all(
        source.map(async (w) => {
          const data = await api(
            "lexicon?word=" + encodeURIComponent(w.word),
          ).catch(() => ({}));
          return shuffleTiles(sentencesFor({ ...w, ...data })).map((e) => ({
            ...e,
            word: w.word,
          }));
        }),
      );
      for (let i = 0; i < 4; i++)
        for (const pool of pools) if (pool[i]) p.rows.push(pool[i]);
    }
    if (!ready.isConnected || puzzle !== p) return;
    const unique = new Map(
      p.rows
        .filter((e) => e.phrase.length <= 600 && chunks(e.phrase).length > 1)
        .map((e) => [e.phrase, e]),
    );
    p.rows = [...unique.values()].slice(0, 5);
    if (!p.rows.length) {
      modal(
        "听力拼图",
        "<p>没有可拼的完整句子。请先在单词详情中收藏多词例句。</p>" +
          action("close", "知道了"),
      );
      return;
    }
    puzzleRound();
  }
  function puzzleRound() {
    const p = puzzle;
    if (p.index === p.rows.length) {
      modal(
        "挑战完成",
        '<div class="big">' +
          p.right +
          " / " +
          p.index +
          ' 句</div><p class="muted">统计首次检查即拼对的句子。多听几次，再挑战更长的连对纪录。</p><div class="actions">' +
          action("close", "结束") +
          action(
            p.mine ? "lab:mine" : "lab:mix",
            "再来一轮",
            "rotate-ccw",
            "primary",
          ) +
          "</div>",
      );
      return;
    }
    const e = p.rows[p.index];
    p.parts = chunks(e.phrase);
    p.order = shuffleTiles(p.parts.map((_, i) => i));
    p.chosen = [];
    p.edits = [];
    p.checked = false;
    p.done = false;
    if (p.order.every((v, i) => v === i)) p.order.reverse();
    modal(
      "听力拼图　" + (p.index + 1) + " / " + p.rows.length,
      '<div class="hearing puzzleAudio">' +
        icon("audio-lines") +
        "<p>根据发音，依次点选下方词块</p>" +
        speaker(e.phrase, false, "重播") +
        speaker(e.phrase, true, "慢速") +
        '</div><div id="assembled"></div><div id="pieces"></div><div id="puzzleNote" role="status"></div><div class="actions" id="puzzleActions">' +
        action("lab:hint", "看提示", "lightbulb") +
        action("lab:check", "检查顺序", "check", "primary") +
        "</div>",
    );
    paintPieces();
    dialog
      .querySelectorAll(".hearing button")
      .forEach((b) => b.setAttribute("aria-label", b.textContent));
    playVoice(dialog.querySelector(".hearing button"));
  }
  function paintPieces() {
    const p = puzzle;
    const tile = (i, used) =>
      '<button data-do="lab:tile:' +
      i +
      '" ' +
      (used ? "disabled" : "") +
      ">" +
      esc(p.parts[i]) +
      "</button>";
    $("#assembled").innerHTML =
      p.chosen.map((i) => tile(i, false)).join("") ||
      "<small>点选词块来拼句，再点一次可撤回</small>";
    if (p.edits.length)
      $("#assembled").insertAdjacentHTML(
        "beforeend",
        action("lab:undo", "撤销", "undo-2", "textbtn"),
      );
    draw();
    $("#pieces").innerHTML = p.order
      .map((i) => tile(i, p.chosen.includes(i)))
      .join("");
    $("#puzzleNote").textContent = "";
  }
  function checkPuzzle(reveal) {
    const p = puzzle,
      e = p.rows[p.index];
    if (p.done) return;
    if (!reveal && p.chosen.length !== p.parts.length) {
      $("#puzzleNote").textContent = "还有词块没有用完。";
      return;
    }
    const ok = !reveal && p.chosen.every((i, j) => p.parts[i] === p.parts[j]);
    if (!p.checked) {
      if (ok) {
        p.right++;
        p.streak++;
        localStorage.setItem(
          "orbit.best",
          String(
            Math.max(p.streak, Number(localStorage.getItem("orbit.best") || 0)),
          ),
        );
      } else p.streak = 0;
      p.checked = true;
    }
    if (!ok && !reveal) {
      const at = p.chosen.findIndex((i, j) => p.parts[i] !== p.parts[j]);
      p.chosen.length = at;
      paintPieces();
      $("#puzzleNote").textContent =
        "第 " + (at + 1) + " 块开始顺序有误，已保留拼对的部分。";
      $("#puzzleActions").innerHTML =
        action("lab:reveal", "查看原句") +
        action("lab:check", "再检查", "check", "primary");
      draw();
      return;
    }
    p.done = true;
    showExplore();
    $("#assembled").innerHTML =
      "<strong>" + (ok ? "顺序正确！" : "原句回顾") + "</strong>";
    $("#pieces").innerHTML = "";
    $("#puzzleNote").innerHTML = sentenceRow(e, e, false);
    $("#puzzleActions").innerHTML = action(
      "lab:next",
      p.index + 1 === p.rows.length ? "查看结果" : "下一句",
      "arrow-right",
      "primary",
    );
    draw();
  }
  class TileEdit {
    constructor(puzzle, index) {
      this.puzzle = puzzle;
      this.index = index;
    }
    execute() {
      const list = this.puzzle.chosen;
      this.before = list.slice();
      if (list.includes(this.index)) list.splice(list.indexOf(this.index), 1);
      else list.push(this.index);
    }
    undo() {
      this.puzzle.chosen = this.before;
    }
  }
  function labAction(id, b) {
    const arg = b.dataset.do.split(":")[2];
    switch (id) {
      case "pin":
        togglePin(b);
        break;
      case "story":
        scene(
          localStorage.getItem("orbit.scene") &&
            !endings.includes(localStorage.getItem("orbit.scene"))
            ? localStorage.getItem("orbit.scene")
            : "start",
        );
        break;
      case "restart":
        scene("start");
        break;
      case "ending":
        scene(arg);
        break;
      case "choose": {
        const [, next, hint] = lunarScenes[currentScene][4 + Number(arg)];
        if (hint) {
          $("#plotHint").textContent = hint;
          b.disabled = true;
        } else scene(next);
        break;
      }
      case "translate":
      case "hide": {
        const box = id === "hide" ? $(".capsule") : dialog;
        const hidden = !box.querySelector(".translation").hidden;
        if (id === "hide") shelfHidden = hidden;
        box
          .querySelectorAll(".translation")
          .forEach((t) => (t.hidden = hidden));
        b.outerHTML = action(
          "lab:" + id,
          hidden ? "显示译文" : "隐藏译文",
          hidden ? "eye" : "eye-off",
          "textbtn",
        );
        draw();
        break;
      }
      case "mine":
      case "mix":
        startPuzzle(id === "mine");
        break;
      case "tile": {
        const edit = new TileEdit(puzzle, Number(arg));
        edit.execute();
        puzzle.edits.push(edit);
        if (puzzle.edits.length > 40) puzzle.edits.shift();
        paintPieces();
        break;
      }
      case "undo":
        puzzle.edits.pop()?.undo();
        paintPieces();
        break;
      case "hint":
        $("#puzzleNote").textContent =
          puzzle.rows[puzzle.index].interpretation ||
          "首个词块是 " + puzzle.parts[0];
        break;
      case "reveal":
      case "check":
        checkPuzzle(id === "reveal");
        break;
      case "next":
        puzzle.index++;
        puzzleRound();
        break;
    }
  }

  return { pinButton, labAction, showExplore };
}
