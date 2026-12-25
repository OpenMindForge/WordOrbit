<script setup>
import {
  computed,
  ref,
  shallowRef,
  watch,
  onMounted,
  onUnmounted,
  nextTick,
} from "vue";
import {
  chapters,
  parseFilter,
  compileFilter,
  describeFilter,
} from "./evolution";
const labels = [
  "每日词单",
  "发音与释义",
  "双语例句",
  "专项练习",
  "学习分析",
  "划词查词",
  "探索站",
  "短语与整句翻译",
  "AI 教练",
  "前后端重构",
  "AI 智能词典",
];
const search = ref(""),
  index = ref(0),
  list = ref(null);
const tree = computed(() => parseFilter(search.value));
function* catalog(test) {
  for (const r of chapters) {
    if (
      test(
        [labels[r.i], r.title, r.label, ...r.tags, r.desc, r.example]
          .join(" ")
          .toLowerCase(),
      )
    )
      yield r;
  }
}
const matches = computed(() =>
  Array.from(catalog(tree.value.accept(compileFilter))),
);
const c = computed(() => matches.value[index.value]);
const number = (n) => String(n + 1).padStart(2, "0");
const paused = {
  title: "自动播放",
  icon: "play",
  toggle() {
    if (index.value === matches.value.length - 1) index.value = 0;
    state.value = roaming;
  },
};
const roaming = {
  title: "暂停播放",
  icon: "pause",
  toggle() {
    state.value = paused;
  },
  tick() {
    if (index.value + 1 === matches.value.length) state.value = paused;
    else index.value++;
  },
};
const state = shallowRef(paused);
let timer;
watch(state, (s) => {
  clearInterval(timer);
  if (s === roaming) timer = setInterval(() => s.tick(), 6500);
});
function go(n) {
  state.value = paused;
  const total = matches.value.length;
  index.value = total ? (n + total) % total : 0;
}
watch(search, () => go(0));
watch(c, async () => {
  await nextTick();
  const el = list.value?.querySelector('[aria-current="step"]');
  if (el && list.value.scrollWidth > list.value.clientWidth)
    list.value.scrollLeft =
      el.offsetLeft - (list.value.clientWidth - el.offsetWidth) / 2;
});
function arrows(e) {
  if (
    e.target.closest("input,textarea,dialog,[contenteditable=true]") ||
    document.querySelector("dialog[open]") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight")
    go(index.value + (e.key === "ArrowLeft" ? -1 : 1));
}
onMounted(() => document.addEventListener("keydown", arrows));
onUnmounted(() => {
  clearInterval(timer);
  document.removeEventListener("keydown", arrows);
});
</script>
<template>
  <section class="history-view">
    <div class="intro">
      <h1>单词星球演进史</h1>
      <p>从第一张词卡，到陪你精读、造句的 AI 教练。</p>
      <button
        class="primary"
        id="autoplay"
        :disabled="matches.length < 2"
        @click="state.toggle()"
      >
        <Icon :name="state.icon" />{{ state.title }}
      </button>
    </div>
    <div class="layout">
      <section class="card catalog">
        <div class="between">
          <h2><Icon name="list" />演进历程</h2>
          <small>{{ matches.length }} 个阶段</small>
        </div>
        <label class="find"
          ><Icon name="search" /><input
            type="search"
            v-model="search"
            aria-label="筛选阶段"
            placeholder="搜索功能或关键词"
            maxlength="90"
        /></label>
        <small v-if="search" class="summary">{{
          tree.accept(describeFilter)
        }}</small>
        <div id="chapters" ref="list">
          <button
            v-for="(r, n) in matches"
            :key="r.i"
            :aria-current="index === n ? 'step' : undefined"
            @click="go(n)"
          >
            <span>{{ number(r.i) }}</span
            >{{ labels[r.i] }}<Icon name="chevron-right" />
          </button>
        </div>
      </section>
      <article class="card detail-panel" aria-live="polite">
        <template v-if="c">
          <div class="between">
            <div class="phase">
              <Icon :name="c.symbol" />阶段 {{ number(c.i) }}
              <span>/ {{ chapters.length }}</span>
            </div>
            <div class="actions">
              <button
                id="prev"
                aria-label="上一阶段"
                :disabled="matches.length < 2"
                @click="go(index - 1)"
              >
                <Icon name="chevron-left" />
              </button>
              <button
                id="next"
                aria-label="下一阶段"
                :disabled="matches.length < 2"
                @click="go(index + 1)"
              >
                <Icon name="chevron-right" />
              </button>
            </div>
          </div>
          <div :key="c.i" class="chapter">
            <h2>{{ c.title }}</h2>
            <p>{{ c.desc }}</p>
            <div class="features">
              <span v-for="tag in c.tags" :key="tag">{{ tag }}</span>
            </div>
            <div class="sample">
              <div>
                <strong>{{ c.example }}</strong
                ><span>{{ c.caption }}</span>
              </div>
              <div aria-hidden="true" class="deck">
                <Icon :name="c.symbol" />
              </div>
            </div>
            <a class="primary" :href="'#' + c.path"
              >{{ c.cta }}<Icon name="arrow-right"
            /></a>
          </div>
        </template>
        <div class="nothing" v-else>
          <Icon name="search" />
          <h2>没有匹配的阶段</h2>
          <button class="primary" @click="search = ''">查看全部阶段</button>
        </div>
      </article>
    </div>
  </section>
</template>
<style scoped src="./evolution.css"></style>
