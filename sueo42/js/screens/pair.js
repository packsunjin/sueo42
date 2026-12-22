// [둘이서 맞히기 #/talk/pair] (12/22) 폰 하나로 둘이 번갈아: 한 사람이 단어(사전 영상)를 보고 수어로 보여 주면, 폰을 건네받은 사람이 무슨 말인지 고른다.
// AI 도 점수도 없다. 사람과 사람이 수어로 통해 보는 것이 목적이라, 다르게 골랐으면 보여 준 말을 알려 주고 다시 해 볼 수 있게만 한다.
import { h, shuffle, sample } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, dictVideo, signThumb, icon, go } from "../ui.js";
import { allWords } from "../data/words.js";
import { recordTalkPick, recordPairDone } from "../store.js";
import { openSign } from "./scene.js";

const ROUND = 6, CHOICES = 4;

export function renderPair(el) {
  let words = [], at = 0;
  const shell = (cls, title, ...kids) => {
    el.replaceChildren(h("section", { class: `pair ${cls}` }, header(title, { onBack: () => go("/talk") }), kids));
    scrollTo(0, 0);
  };
  const dots = () => h("p", { class: "pair-dots", role: "img", "aria-label": t("D-43", { k: at + 1, n: words.length }) },
    words.map((_, i) => h("i", { class: i < at ? "past" : i === at ? "now" : "" })));

  function intro() {
    shell("intro", t("P-01"),
      h("div", { class: "pair-art", "aria-hidden": "true" }, h("span", {}, icon("hand", { stroke: 2 })), h("span", {}, icon("manner", { stroke: 2 }))),
      h("h2", { class: "pair-title" }, t("P-02")),
      h("ol", { class: "pair-steps" }, ["P-19", "P-20", "P-21"].map((id) => h("li", {}, t(id)))),
      h("div", { class: "btn-col bottom-actions" }, button(btn("P-03"), start, { kind: "primary", cls: "btn-big" })));
  }
  function start() { words = shuffle(allWords()).slice(0, ROUND); at = 0; secret(); }

  // ① 보여 줄 사람만 단어를 봄
  function secret() {
    const w = words[at];
    const slot = h("div", { class: "pair-secret" });
    const act = h("div", { class: "btn-col bottom-actions" });
    const cover = () => {
      slot.replaceChildren(h("span", { class: "pair-cover", "aria-hidden": "true" }, icon("shield", { stroke: 2 })), h("p", {}, t("P-04")));
      act.replaceChildren(button(btn("P-05"), open, { kind: "primary", cls: "btn-big" }));
    };
    const open = () => {
      slot.replaceChildren(h("strong", { class: "pair-word" }, w.name), dictVideo(w));
      act.replaceChildren(button(btn("P-06"), sign, { kind: "primary", cls: "btn-big" }));
    };
    cover();
    shell("secret", t("P-01"), dots(), slot, act);
  }
  // ② 수어로 보여 주고 폰을 건넴
  function sign() {
    shell("sign", t("P-01"), dots(),
      h("div", { class: "pair-now" }, h("span", { "aria-hidden": "true" }, icon("hand", { stroke: 2 })), h("h2", {}, t("P-07")), h("p", {}, t("P-08"))),
      h("div", { class: "btn-col bottom-actions" }, button(btn("P-09"), guess, { kind: "primary", cls: "btn-big" })));
  }
  // ③ 받은 사람이 고름
  function guess() {
    const w = words[at];
    const options = shuffle([w, ...sample(allWords().filter((x) => x.no !== w.no), CHOICES - 1)]);
    shell("guess", t("P-01"), dots(),
      h("h2", { class: "question" }, t("P-10")),
      h("div", { class: "options" }, options.map((o) => h("button", { class: "option", type: "button", onclick: () => result(o) }, o.name))));
  }
  // ④ 서로 확인
  function result(o) {
    const w = words[at], same = o.no === w.no;
    recordTalkPick(w.no);
    const last = at + 1 >= words.length;
    shell("result", t("P-01"), dots(),
      h("h2", { class: "pair-result" }, t(same ? "P-11" : "P-12", { "단어": w.name })),
      dictVideo(w),
      h("p", { class: "pair-lead" }, last ? null : t("P-15")),
      h("div", { class: "btn-col bottom-actions" },
        button(btn(last ? "P-18" : "P-14"), () => { if (last) end(); else { at += 1; secret(); } }, { kind: "primary", cls: "btn-big" }),
        same ? null : button(btn("P-13"), secret, { kind: "secondary" })));
  }
  function end() {
    recordPairDone();
    shell("end", t("P-01"),
      h("h2", {}, t("P-16")),
      h("ul", { class: "say-grid" }, words.map((w) => h("li", {}, h("button", { class: "say-chip", type: "button", onclick: () => openSign(w) }, signThumb(w, "say-thumb"), h("span", {}, w.name))))),
      h("p", { class: "source" }, t("C-19")),
      h("div", { class: "btn-col bottom-actions" }, button(btn("P-17"), start, { kind: "primary" }), button(btn("C-10"), () => go("/talk"), { kind: "secondary" })));
  }
  intro();
}
