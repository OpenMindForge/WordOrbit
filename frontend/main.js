import { createApp, h, shallowReactive } from "vue";
import { icons } from "./icons.js";
const s = shallowReactive({
  page: "today",
  loading: true,
  words: [],
  saved: [],
  books: [],
  modes: [],
});
import App from "./App.vue";
function mount() {
  const app = createApp(App, { s });
  app.component("Icon", ({ name }) => {
    const def = icons[name.replace(/(^|-)(\w)/g, (_, a, c) => c.toUpperCase())];
    return def
      ? h(
          "svg",
          { ...def[1], class: "lucide lucide-" + name },
          def[2].map(([tag, attrs]) => h(tag, attrs)),
        )
      : null;
  });
  app.mount("#app");
}
mount();
