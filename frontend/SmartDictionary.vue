<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from "vue";
import { draw } from "./icons.js";

const props = defineProps({
  word: String,
  localOnly: Boolean,
  modelName: Function,
  renderExample: Function,
});
const groups = {
  derivatives: "派生词",
  synonyms: "近义词",
  antonyms: "反义词",
  related: "关联表达",
};
const notes = {
  formation: ["词根与构词", "layers"],
  contrast: ["近义辨析", "columns"],
  mistake: ["易错提醒", "target"],
  memory: ["联想记忆", "lightbulb"],
};
const tabs = ["双语释义", "场景例句", "搭配辨析", "记忆拓展"];
const selected = ref(0),
  response = ref(null),
  busy = ref(false),
  message = ref(""),
  collapsed = ref(false);
const generation = ref(0);
const expanded = ref(false);
const panel = ref(null);
function selectTab(index) {
  selected.value = index;
  const dialog = panel.value.closest("dialog");
  const top = panel.value.getBoundingClientRect().top;
  const edge = dialog.getBoundingClientRect().top + 54;
  if (top < edge) dialog.scrollTop += top - edge;
}
const entry = computed(() => response.value?.result);
const word = props.word.trim().replace(/\s+/g, " ");
const supported =
  word.length <= 100 &&
  /^[a-z]+(?:[-'’][a-z]+)*(?: [a-z]+(?:[-'’][a-z]+)*){0,7}$/i.test(word);
const cancel = new AbortController();
const auto = localStorage.getItem("orbit.autoDictionary") !== "false";
let timer;
// The shared renderer escapes sentence text and installs the existing speech, pin and close-reading controls.
const vSentence = {
  mounted(el, binding) {
    el.innerHTML = props.renderExample(binding.value);
    draw();
  },
};
async function load(refresh = false) {
  if (busy.value || !supported) return;
  busy.value = true;
  message.value = "";
  collapsed.value = false;
  try {
    const r = await fetch("/api/tutor", {
      method: "POST",
      signal: cancel.signal,
      headers: {
        "Content-Type": "application/json",
        "X-WordOrbit": "translate",
      },
      body: JSON.stringify({
        task: "dictionary",
        word,
        provider: props.localOnly ? "ollama" : "auto",
        refresh,
      }),
    });
    const data = await r.json();
    if (!r.ok || !data.result?.senses?.length) throw Error();
    generation.value++;
    expanded.value = false;
    response.value = data;
  } catch {
    if (!cancel.signal.aborted)
      message.value = entry.value
        ? "更新失败，已保留上次内容。"
        : "AI 词典暂不可用，仍可阅读下方例句和本地释义。";
  } finally {
    busy.value = false;
  }
}
onMounted(() => {
  if (auto && supported) timer = setTimeout(() => load(), 220);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  cancel.abort();
});
</script>
<template>
  <section
    ref="panel"
    v-if="supported"
    class="smart"
    aria-label="AI 智能词典"
    :aria-busy="busy"
  >
    <div class="head">
      <h3><Icon name="sparkles" />AI 智能词典</h3>
      <button
        v-if="entry"
        class="textbtn"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        {{ collapsed ? "展开" : "收起"
        }}<Icon :name="collapsed ? 'chevron-down' : 'chevron-up'" />
      </button>
      <button v-else-if="!busy" class="textbtn" @click="load()">
        {{ message ? "重试" : "加载解读" }}
      </button>
    </div>
    <div role="status" class="dict-status">
      <span v-if="busy"
        ><Icon class="spin" name="refresh-cw" />
        {{
          entry
            ? "正在更新"
            : localOnly
              ? "本地千问正在解读"
              : "正在加载双语释义与场景例句"
        }}…</span
      >
      <span v-else-if="response"
        >{{ modelName(response) }} ·
        {{
          response.cached
            ? "本机缓存"
            : response.persisted
              ? "已保存到本机"
              : "未存入缓存"
        }}
        · 仅供参考</span
      >
      <span v-else-if="!message">{{
        localOnly ? "仅使用本机千问" : "Xing 优先，连续失败三次后使用本地千问"
      }}</span>
    </div>
    <div v-if="message" class="notice">{{ message }}</div>
    <template v-if="entry && !collapsed">
      <div class="switches" aria-label="词典栏目">
        <button
          v-for="(tab, i) in tabs"
          :key="tab"
          :aria-pressed="i === selected"
          @click="selectTab(i)"
        >
          {{ tab }}
        </button>
      </div>
      <div :key="generation" class="content">
        <template v-if="selected === 0">
          <div
            class="meaning"
            v-for="row in expanded ? entry.senses : entry.senses.slice(0, 2)"
            :key="row.en"
          >
            <div>
              <b>{{ row.label }}</b
              >{{ row.zh }}
            </div>
            <div lang="en">
              {{ row.en
              }}<button
                class="listen"
                data-do="speak"
                :data-say="row.en"
                aria-label="朗读英文释义"
              >
                <Icon name="volume-2" />
              </button>
            </div>
          </div>
          <button
            v-if="entry.senses.length > 2"
            class="textbtn more"
            :aria-expanded="expanded"
            @click="expanded = !expanded"
          >
            {{
              expanded
                ? "收起更多义项"
                : "查看其余 " + (entry.senses.length - 2) + " 个义项"
            }}<Icon :name="expanded ? 'chevron-up' : 'chevron-down'" />
          </button>
        </template>
        <template v-else-if="selected === 1">
          <div v-for="row in entry.examples" :key="row.phrase" class="sample">
            <b>{{ row.scene }}</b>
            <div v-sentence="row"></div>
          </div>
        </template>
        <template v-else-if="selected === 2">
          <div
            v-for="row in entry.collocations"
            :key="row.phrase"
            class="sample"
          >
            <strong>{{ row.term }}</strong>
            <div v-sentence="row"></div>
          </div>
        </template>
        <template v-for="([title, symbol], key) in notes" :key="key">
          <div
            v-if="
              (selected === 2 && ['contrast', 'mistake'].includes(key)) ||
              (selected === 3 && ['formation', 'memory'].includes(key))
            "
            class="note"
          >
            <h4><Icon :name="symbol" />{{ title }}</h4>
            {{ entry[key] }}
          </div>
        </template>
        <template v-if="selected === 3">
          <div v-for="(label, key) in groups" :key="key" class="family">
            <template v-if="entry[key].length">
              <span>{{ label }}</span>
              <button
                v-for="w in entry[key]"
                :key="w"
                data-do="related"
                :data-word="w"
              >
                {{ w }}<Icon name="arrow-up-right" />
              </button>
            </template>
          </div>
        </template>
      </div>
      <button class="textbtn reload" :disabled="busy" @click="load(true)">
        <Icon name="refresh-cw" />重新生成
      </button>
    </template>
  </section>
</template>
<style scoped>
.smart {
  margin: 18px 0 4px;
  padding: 17px 18px 12px;
  border-radius: 18px;
  background: linear-gradient(125deg, #f5f2ff, #f3f7ff);
  border: 1px solid #e3dffd;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.head,
.smart h3,
.smart h4,
.dict-status span,
.family,
.family button {
  display: flex;
  align-items: center;
  gap: 7px;
}
.head {
  justify-content: space-between;
}
.smart h3,
.smart h4 {
  font-size: 16px;
  color: #4836a5;
  margin: 0;
}
.smart h4 {
  font-size: 14px;
  margin-bottom: 4px;
}
.dict-status {
  font-size: 12px;
  color: #68638b;
  margin: 6px 0 3px;
}
.dict-status :deep(svg),
.smart h4 :deep(svg),
.family :deep(svg) {
  width: 15px;
  height: 15px;
}
.spin {
  animation: rotate 1.5s linear infinite;
}
@keyframes rotate {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
.switches {
  position: sticky;
  top: 52px;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding: 4px;
  background: #e7e5fa;
  border-radius: 12px;
  margin: 13px 0 10px;
}
.more {
  margin-top: 12px;
}
.switches button {
  border-radius: 9px;
  padding: 8px 0;
  font-size: 14px;
  color: #625f83;
}
.switches [aria-pressed="true"] {
  background: white;
  color: #5840ce;
  font-weight: 650;
  box-shadow: 0 1px 6px #4536a41a;
}
.meaning,
.note,
.sample {
  padding: 13px 14px;
  background: white;
  border-radius: 12px;
  margin-top: 8px;
  line-height: 1.7;
}
.meaning b,
.sample b {
  font-size: 12px;
  color: #5840ce;
  padding: 3px 7px;
  background: #f0ecff;
  border-radius: 6px;
  margin-right: 9px;
}
.meaning [lang] {
  margin-top: 5px;
  color: #555572;
  font-size: 16px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: center;
}
.listen {
  flex: none;
}
.sample strong {
  color: #5342ba;
}
.sample :deep(.sentence) {
  margin-top: 6px;
}
.family:not(:empty) {
  margin-top: 12px;
  flex-wrap: wrap;
  font-size: 14px;
}
.family span {
  color: #67638a;
}
.family button {
  padding: 4px 9px;
  background: #fff;
  border-radius: 8px;
  color: #5444bb;
  max-width: 100%;
}
.reload {
  display: flex;
  margin: 12px 0 0 auto;
}
.notice {
  font-size: 13px;
  color: #885326;
}
@media (max-width: 540px) {
  .smart {
    padding: 13px 10px 10px;
  }
  .switches button {
    font-size: 12px;
  }
  .meaning,
  .note,
  .sample {
    padding: 10px;
  }
  .smart {
    margin-inline: -4px;
  }
}
</style>
