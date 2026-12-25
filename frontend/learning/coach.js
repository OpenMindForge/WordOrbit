export function createCoach(ctx) {
  const { action, days, icon, esc, sentenceRow, speaker, $, draw } = ctx;
  const localOnly = () => localStorage.getItem("orbit.localOnly") === "true";
  const modelName = (d) =>
    d.provider === "xing"
      ? "Xing4.1-Preview"
      : d.fallback
        ? "本地千问 · 已降级"
        : "本地千问";
  const modelNotice = () =>
    localOnly()
      ? "仅使用本机 Ollama"
      : "AI 请求优先发送至天翼 Xing，连续失败 3 次后使用本地千问。";
  function modelSettings() {
    return (
      '<p><label><input type="checkbox" id="localOnly" style="width:auto" ' +
      (localOnly() ? "checked" : "") +
      '> AI 仅用本机</label></p><p><label><input type="checkbox" id="autoDictionary" style="width:auto" ' +
      (localStorage.getItem("orbit.autoDictionary") !== "false"
        ? "checked"
        : "") +
      "> 打开单词详情时自动加载 AI 词典</label></p><small>默认使用 Xing4.1-Preview。查询的词条、划选的英文短语和句子、主动提交的练习材料会发往天翼，可能产生调用费用。AI 词典保存在本机。勾选「AI 仅用本机」后仅使用本地千问，墨墨同步不受影响。</small>"
    );
  }
  const tool = (task, label) =>
    '<div class="aiTool">' +
    action("ai:" + task, label, "sparkles", "soft") +
    "<small>" +
    modelNotice() +
    '</small><div class="aiResult" aria-live="polite"></div></div>';
  function examplesTool(w) {
    return /^[a-z]/i.test(w.word) ? tool("examples", "生成 3 个场景例句") : "";
  }
  function reviewTool() {
    return tool("review", "AI 批改这句话");
  }
  function storyTool() {
    const list = (ctx.today.length ? ctx.today : days).slice(0, 3);
    return (
      '<section class="card"><h2>' +
      icon("wand-sparkles") +
      '三词微故事</h2><p>用今天的词串成一段英文，再听读每一句。</p><div class="tags">' +
      list.map((w) => "<span>" + esc(w.word) + "</span>").join("") +
      "</div>" +
      tool("story", "生成微故事") +
      "</section>"
    );
  }
  function exampleLines(rows, words) {
    return rows
      .map((r) => {
        const w =
          words.find((t) => r.phrase.toLowerCase().includes(t.toLowerCase())) ||
          words[0];
        return (
          (r.scene ? "<h4>" + esc(r.scene) + "</h4>" : "") +
          sentenceRow(r, { word: w, forms: words }, false)
        );
      })
      .join("");
  }
  const feedbackLine = (label, content, spoken = false) =>
    '<div class="aiLine"><b>' +
    label +
    "</b>" +
    esc(content) +
    (spoken ? speaker(content) : "") +
    "</div>";
  function formatLesson(payload, d) {
    switch (payload.task) {
      case "review":
        return (
          feedbackLine("建议改为", d.corrected, true) +
          feedbackLine("修改原因", d.reason) +
          feedbackLine("另一种说法", d.alternative, true) +
          feedbackLine("下次注意", d.tip)
        );
      case "explain":
        return (
          feedbackLine("句意", d.translation) +
          feedbackLine("句子结构", d.structure) +
          feedbackLine("表达与搭配", d.usage) +
          feedbackLine("举一反三", d.example, true) +
          esc(d.zh)
        );
      case "examples":
        return exampleLines(d.examples, [payload.word]);
      case "story":
        return (
          "<h3>" + esc(d.title) + "</h3>" + exampleLines(d.lines, payload.words)
        );
    }
  }
  async function coach(task, b) {
    let slot = b.closest(".aiTool")?.querySelector(".aiResult");
    const payload = { task, provider: localOnly() ? "ollama" : "auto" };
    if (task === "explain") {
      const row = b.closest(".sentence");
      payload.word = b.dataset.word;
      payload.text = row.dataset.en;
      slot = row.nextElementSibling;
      if (slot?.classList.contains("readingNote")) {
        slot.remove();
        return;
      }
      slot = document.createElement("div");
      slot.className = "aiResult readingNote";
      row.after(slot);
    } else if (task === "review") {
      payload.word = ctx.session.word.word;
      const field = $("#answer");
      payload.text = field.value.trim();
      if (!/[a-z]/i.test(payload.text)) {
        slot.textContent = "请先写一句英文。";
        field.focus();
        return;
      }
      field.oninput = () => {
        slot.replaceChildren();
      };
    } else if (task === "story") {
      payload.words = [
        ...b.closest(".card").querySelectorAll(".tags span"),
      ].map((n) => n.textContent);
    } else payload.word = ctx.current.word;
    const ticket = document.createElement("div");
    ticket.className = "aiPaper";
    ticket.textContent = localOnly()
      ? "本地千问正在处理…"
      : "正在请求 Xing4.1-Preview…";
    slot.replaceChildren(ticket);
    b.disabled = true;
    const cancel = new AbortController();
    const observer = new MutationObserver(() => {
      if (!ticket.isConnected) cancel.abort();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        signal: cancel.signal,
        headers: {
          "Content-Type": "application/json",
          "X-WordOrbit": "translate",
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!ticket.isConnected) return;
      if (!response.ok) {
        ticket.textContent = data.error || "请稍后重试。";
        return;
      }
      ticket.innerHTML =
        "<small>" +
        modelName(data) +
        " · AI 生成，仅供参考</small>" +
        formatLesson(payload, data.result);
      draw();
    } catch {
      if (ticket.isConnected) ticket.textContent = "暂时无法连接，请稍后重试。";
    } finally {
      observer.disconnect();
      b.disabled = false;
    }
  }

  return {
    examplesTool,
    coach,
    modelSettings,
    modelNotice,
    localOnly,
    modelName,
    reviewTool,
    storyTool,
  };
}
