<script setup>
import { computed } from "vue";
const props = defineProps(["s"]);
const fresh = computed(() => props.s.words.filter((w) => w.fresh).length);
const tabs = computed(() => [
  ["all", "全部", props.s.words.length],
  ["new", "新学", fresh.value],
  ["review", "复习", props.s.words.length - fresh.value],
]);
const selected = computed(
  () => new Set(props.s.saved.map((w) => w.word.toLowerCase())),
);
const visible = computed(() =>
  props.s.words
    .map((w, i) => ({ w, i }))
    .filter(
      ({ w }) =>
        props.s.filter === "all" || !!w.fresh === (props.s.filter === "new"),
    ),
);
</script>
<template>
  <section id="list" class="card">
    <div class="between">
      <h2>
        <Icon
          :name="
            s.page === 'saved'
              ? 'star'
              : s.page === 'books'
                ? 'library'
                : 'book-open'
          "
        />{{
          s.page === "saved"
            ? "我的收藏"
            : s.page === "books"
              ? s.book?.title || "墨墨云词本"
              : s.hasToday
                ? "今日词单"
                : "精选词单"
        }}
      </h2>
      <button
        v-if="s.page === 'books' && !s.book"
        data-do="cloud:book"
        class="soft"
      >
        <Icon name="plus" />新建词本
      </button>
      <button v-else-if="s.words.length" data-do="random" class="soft">
        <Icon name="shuffle" />随机练习
      </button>
    </div>
    <template v-if="s.page === 'books' && !s.book">
      <button
        v-for="(book, i) in s.books"
        :key="book.id"
        :data-do="'book:' + i"
        class="book"
      >
        <Icon name="book" />{{ book.title }}
      </button>
      <div v-if="!s.books.length" class="empty">{{ s.bookMessage }}</div>
      <div class="actions">
        <button v-if="s.offset" data-do="prev" class="soft">上一页</button
        ><button v-if="s.books.length === 10" data-do="next" class="soft">
          下一页
        </button>
      </div>
    </template>
    <template v-else>
      <button
        v-if="s.page === 'saved' && s.words.length"
        class="textbtn export"
        data-do="cloud:book"
      >
        用收藏创建云词本
      </button>
      <p v-if="s.page === 'today' && !s.hasToday" class="muted">
        {{
          s.loading
            ? "正在同步…"
            : s.connected
              ? "暂无今日词单，请打开墨墨 App 后刷新。"
              : "墨墨暂不可用，可先练习精选词汇。"
        }}
      </p>
      <div class="filters">
        <button v-if="s.book" data-do="back">返回词本</button>
        <template v-else-if="s.page === 'today' && s.hasToday"
          ><button
            v-for="[id, label, n] in tabs"
            :key="id"
            :class="{ active: s.filter === id }"
            :data-do="'filter:' + id"
          >
            {{ label }} {{ n }}
          </button></template
        >
        <small v-else>共 {{ s.words.length }} 词</small>
        <button data-do="hide">
          <Icon :name="s.hidden ? 'eye' : 'eye-off'" />{{
            s.hidden ? "显示释义" : "隐藏释义"
          }}
        </button>
      </div>
      <div v-if="!visible.length" class="empty">
        {{
          s.page === "saved"
            ? "点击单词旁的星标即可收藏到此浏览器"
            : "暂无可练习的词"
        }}
      </div>
      <div
        v-for="{ w, i } in visible"
        :key="s.page + w.word + i + s.hidden"
        class="row"
      >
        <span class="index">{{ String(i + 1).padStart(2, "0") }}</span>
        <button class="word" :data-do="'detail:' + i">
          <span
            >{{ w.word
            }}<small v-if="w.phonetic" style="display: block; font-weight: 400"
              >/{{ w.phonetic }}/</small
            ></span
          >
        </button>
        <button class="meaning" :data-do="'reveal:' + i">
          {{ s.hidden ? "••••••" : w.meaning?.split("\n")[0] || "查看详情" }}
        </button>
        <span
          v-if="s.page === 'today' && s.hasToday"
          class="status"
          :class="{ new: !w.done }"
          >{{ w.done ? "已完成" : w.fresh ? "待新学" : "待复习" }}</span
        >
        <button
          data-do="speak"
          class="listen"
          :data-say="w.word"
          aria-label="朗读"
        >
          <Icon name="volume-2" />
        </button>
        <button
          class="icon"
          :class="{ selected: selected.has(w.word.toLowerCase()) }"
          :data-do="'save:' + i"
          aria-label="切换收藏"
        >
          <Icon name="star" />
        </button></div
    ></template>
  </section>
</template>
