<script setup>
import { computed, onMounted } from "vue";
import Evolution from "./Evolution.vue";
import SmartDictionary from "./SmartDictionary.vue";
import WordList from "./WordList.vue";
import "./style.css";
import "./study.css";
import "./explore.css";
const { s } = defineProps(["s"]);
const tabs = {
  today: "今日学习",
  explore: "探索站",
  insights: "学习分析",
  books: "云词本",
  saved: "我的收藏",
  evolution: "演进史",
};
const pct = computed(() =>
  s.progress?.total
    ? Math.min(100, Math.round((100 * s.progress.finished) / s.progress.total))
    : 0,
);
const date = new Date().toLocaleDateString("zh-CN", {
  month: "long",
  day: "numeric",
  weekday: "long",
});
const stats = computed(() => [
  [
    s.progress ? Math.floor(s.progress.study_time / 60000) : "–",
    "分钟",
    "墨墨时长",
  ],
  [s.learned || 0, "词", "本站练习"],
  [s.saved.length, "词", "本地收藏"],
]);
import { mountLearning } from "./learning/app.js";
onMounted(() => mountLearning(s));
</script>
<template>
  <header>
    <div class="wrap bar">
      <a href="#today" class="brand"
        ><svg width="43" height="42" viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="15" fill="#6954f8" />
          <ellipse
            cx="22"
            cy="22"
            rx="22"
            ry="7"
            transform="rotate(-32 22 22)"
            stroke="white"
            stroke-width="3"
            fill="none"
          />
          <path
            d="M7 24C-10 47 45 20 41 11Q40 8 35 10"
            stroke="#6954f8"
            stroke-width="3.4"
            fill="none"
          />
          <path
            fill="#fa9754"
            d="M33 0Q34 6 39 6Q34 7 33 12Q32 7 27 6Q32 6 33 0"
          /></svg
        >WordOrbit</a
      >
      <nav>
        <a
          v-for="(label, id) in tabs"
          :key="id"
          :href="'#' + id"
          :class="{ active: s.page === id }"
          >{{ label }}</a
        >
      </nav>
      <form id="search">
        <Icon name="search" /><input
          aria-label="查词"
          placeholder="搜索单词或短语"
          maxlength="100"
          required
        /><kbd>/</kbd>
      </form>
      <button
        id="sync"
        :disabled="s.loading"
        title="刷新墨墨数据"
        aria-label="刷新墨墨数据"
      >
        <Icon name="refresh-cw" />
      </button>
      <button class="avatar" aria-label="学习设置" title="学习设置"></button>
    </div>
  </header>

  <main class="wrap">
    <section id="hero" :hidden="s.page !== 'today'">
      <div class="date">
        <Icon name="calendar-days" />{{ date
        }}<span :class="{ off: !s.connected }">{{
          s.loading
            ? "同步中"
            : s.connected
              ? "墨墨已同步"
              : s.progress
                ? "上次同步"
                : "暂未连接"
        }}</span>
      </div>
      <h1>
        {{
          pct === 100
            ? "今日任务已完成！"
            : s.progress?.total
              ? "继续今日学习"
              : "今天，学点新词"
        }}
      </h1>
      <div v-if="s.progress?.total" class="metrics">
        学习进度 <b>{{ s.progress.finished }} / {{ s.progress.total }}</b>
        <div class="track"><div :style="{ width: pct + '%' }"></div></div>
        <em>{{ pct }}%</em>
      </div>
      <div v-else class="metrics">
        {{ s.loading ? "正在读取墨墨学习进度…" : "精选词汇 · 7 个单词" }}
      </div>
      <button class="primary" data-do="start" :disabled="s.loading">
        <Icon name="play" />{{ pct === 100 ? "再复习一遍" : "开始学习" }}
      </button>
      <a class="discover" href="#explore"><Icon name="orbit" />探索站</a>
    </section>
    <section
      id="modes"
      :hidden="
        ['explore', 'insights', 'evolution'].includes(s.page) ||
        (s.page === 'books' && !s.book)
      "
    >
      <button
        v-for="[id, label, tip, sym] in s.modes"
        :key="id"
        class="mode"
        :data-do="'mode:' + id"
      >
        <span><Icon :name="sym" /></span>
        <div>
          {{ label
          }}<small>{{ id === "weak" ? s.weak + " 个待巩固" : tip }}</small>
        </div>
        <Icon name="chevron-right" />
      </button>
    </section>
    <Evolution v-if="s.page === 'evolution'" />
    <section id="insights" :hidden="s.page !== 'insights'"></section>
    <section id="explore" :hidden="s.page !== 'explore'"></section>
    <div
      class="columns"
      :hidden="['explore', 'insights', 'evolution'].includes(s.page)"
    >
      <WordList :s="s" />
      <aside>
        <section id="daily" class="card" v-if="s.daily">
          <div class="between">
            <h2><Icon name="sparkles" />每日一词</h2>
            <div class="actions">
              <button
                class="icon"
                data-do="save:day"
                :class="{
                  selected: s.saved.some((w) => w.word === s.daily.word),
                }"
              >
                <Icon name="star" /></button
              ><button data-do="change" class="icon">
                <Icon name="shuffle" />
              </button>
            </div>
          </div>
          <button class="big" data-do="detail:day">{{ s.daily.word }}</button>
          <div class="pron">
            /{{ s.daily.phonetic }}/<button
              data-do="speak"
              :data-say="s.daily.word"
              class="listen"
            >
              <Icon name="volume-2" />
            </button>
          </div>
          <div class="definition">{{ s.daily.meaning }}</div>
          <div
            v-for="e in s.daily.examples"
            :key="e.phrase"
            class="example"
            :data-en="e.phrase"
            :data-zh="e.interpretation"
          >
            {{ e.phrase }}<small>{{ e.interpretation }}</small>
          </div>
        </section>
        <section id="stats" class="card">
          <h2><Icon name="chart-no-axes-column" />今日数据</h2>
          <div class="stats">
            <div v-for="[n, u, l] in stats" :key="l">
              <strong
                >{{ n }}<span>{{ u }}</span></strong
              ><small>{{ l }}</small>
            </div>
          </div>
        </section>
      </aside>
    </div>
    <footer>WordOrbit　·　墨墨背单词 Open API　 /　 ECDICT 英汉词典</footer>
  </main>
  <dialog></dialog>
  <Teleport v-if="s.dictionary" :to="s.dictionary.host">
    <SmartDictionary :key="s.dictionary.id" v-bind="s.dictionary.props" />
  </Teleport>
  <div id="toast" role="status"></div>
</template>
