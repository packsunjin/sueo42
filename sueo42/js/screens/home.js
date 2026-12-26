// [S1 홈] (12/23 새로) 앱을 켜면 사람이 수어로 말을 건다 → 큰 버튼 하나로 그 말을 배우고 대답하러 간다 → 그 아래는 단계 → 맨 끝은 진짜 사람과 이야기하기.
// (12/26 사장: 옆으로 넘기던 동그라미 길이 가로로 길고 아래에 있어 눈에 안 띄고, 다닥다닥 붙어 뭔지 모르겠음) → 단계를 세로로. 지금 단계는 세 칸(수업 1·수업 2·대화)을 크게 펼쳐 두고,
//   나머지 단계는 한 상자 안에 한 줄씩(누르면 그 자리에서 펼쳐짐). 끝낸 단계는 맨 아래로 내려가 지금 단계가 늘 영상 바로 밑에 온다(순서는 js/game/path.js stageOrder).
// 말 거는 영상·큰 버튼·'여기서부터' 칸은 모두 nextStep() 하나에서 온다. 영상의 뜻은 여기서 말하지 않는다(수업 첫 화면에서 알아보는 것이 목적).
// 잠금 없음: 어느 칸이든 누르면 할 수 있다. 체크 = 그 칸의 단어를 다 해 봄(대화는 끝까지 함). 맞고 틀림은 보지 않는다.
import { h, localDate } from "../util.js";
import { t, btn, stageName, stageLabel } from "../copy.js";
import { button, go, icon, duo, greetVideo, sourceLine } from "../ui.js";
import { getState } from "../store.js";
import { allWords } from "../data/words.js";
import { isTried } from "../game/progress.js";
import { stepsOf, stepDone, nextStep, stageOrder } from "../game/path.js";
import { lessonTurns } from "../data/lessons.js";
import { partnerLine } from "./scene.js";

export const stepPath = (step) => (step.kind === "lesson" ? `/lesson/${step.lesson.id}` : step.kind === "talk" ? `/talk/scene/${step.scene.id}` : `/talk/real/${step.real.id}`);

// 다음 칸의 첫 상대 말 + 말풍선에 적을 글
function greeting(step) {
  if (step.kind === "lesson") { const turn = lessonTurns(step.lesson)[0]; return { item: partnerLine(turn).item, lead: turn.lead, ask: t("H-30"), go: btn("H-31") }; }
  if (step.kind === "talk") return { item: step.scene.turns.map(partnerLine).find(Boolean).item, lead: step.scene.role, ask: t("H-32"), go: btn("H-33") };
  return { item: step.real, lead: t("H-34"), ask: t("H-30"), go: btn("H-35") };
}

export function renderHome(el) {
  const s = getState(), words = allWords(), next = nextStep(s, words, localDate()), g = greeting(next);
  el.append(duo([greetVideo(g.item), h("div", { class: "video-bar" }, sourceLine(g.item, { hideHeadword: true }))], [
    h("div", { class: "hero-talk" },
      h("p", { class: "say them tail" }, h("span", { class: "lead" }, g.lead), h("span", { class: "big" }, g.ask)),
      button(g.go, () => go(stepPath(next)), { kind: "primary", cls: "hero-go" })),
    path(s, words, next),
    h("ul", { class: "home-box people rows" }, person("flip", "/talk/meet", "D-06", "Y-45"), person("send", "/talk/send", "Y-01", "Y-46"), person("people", "/talk/near", "Y-48", "Y-47")),
  ], { cls: `home ${next.stage ? "" : "all-done"}` }));
}

// 배운 뒤에 갈 곳은 앱이 아니라 사람: 옆에 있는 사람, 멀리 있는 사람, 농아인협회
const person = (ic, path, title, who) => h("li", {}, h("button", { class: "row", type: "button", onclick: () => go(path) },
  h("span", { class: "hub-icon", "aria-hidden": "true" }, icon(ic, { stroke: 2.2 })), h("span", { class: "row-text" }, h("strong", {}, t(title)), h("small", {}, t(who))), icon("next")));

// 단계: 지금 단계(펼침)와 남은 단계가 한 상자, 끝낸 단계는 '완료' 아래 다른 상자
const opened = new Set();      // 눌러서 펼친 단계(앱을 켜 둔 동안만) → 수업을 보고 돌아와도 그 단계가 펼쳐져 있음
function path(s, words, next) {
  const { now, rest, done } = stageOrder(s, words, next);
  const tried = new Set(words.filter((w) => isTried(s, w.no)).map((w) => w.name));
  const check = () => icon("check", { stroke: 3.6 });

  // 한 칸: 이름표(수업 1·수업 2·대화, 다 했으면 체크, 하던 중이면 해 본 단어 수) + 배우는 단어를 한 줄에 하나씩. 대화는 제목과 그 자리 그림
  const step = (n, x) => {
    const talk = x.kind === "talk", here = x.key === next.key, fin = stepDone(s, x, words);
    const kind = talk ? t("C-25") : t("H-37", { k: x.lesson.part }), name = talk ? x.scene.title : x.lesson.words.join(" ");
    const k = talk ? 0 : x.lesson.words.filter((w) => tried.has(w)).length;
    return h("li", {}, h("button", { class: `step ${talk ? "talk" : ""} ${here ? "now" : ""} ${fin ? "done" : ""}`, type: "button", onclick: () => go(stepPath(x)), "aria-current": here ? "step" : false,
      "aria-label": `${stageLabel(n)}, ${kind}: ${name}${fin ? `, ${t("C-16")}` : here ? `, ${t("H-06")}` : ""}` },
      here ? h("span", { class: "step-flag" }, t("H-06")) : null,
      h("span", { class: "step-kind" }, kind, fin ? h("span", { class: "step-check" }, check()) : k ? h("span", {}, t("H-17", { k, n: x.lesson.words.length })) : null),
      talk ? [h("strong", {}, name), h("span", { class: "step-art" }, icon(x.scene.icon, { stroke: 2 }))] : x.lesson.words.map((w) => h("strong", {}, w))));
  };

  const stage = (n) => {
    const open = n === now || opened.has(n);
    const steps = stepsOf(n), k = steps.filter((x) => stepDone(s, x, words)).length;
    const list = h("ol", { class: "steps", id: `stage-${n}`, hidden: !open }, steps.map((x) => step(n, x)));
    const head = h("button", { class: "stage-head", type: "button", "aria-expanded": String(open), "aria-controls": list.id,
      onclick: () => { list.hidden = !list.hidden; head.setAttribute("aria-expanded", String(!list.hidden)); if (list.hidden) opened.delete(n); else opened.add(n); } },
      h("span", { class: "stage-no" }, t("C-14", { n })), h("span", { class: "stage-name" }, stageName(n)),
      k && k < steps.length ? h("span", { class: "stage-count" }, `${t("C-16")} ${t("H-17", { k, n: steps.length })}`) : null, icon("next", { stroke: 2.4 }));
    return h("li", { class: "stage", "data-stage": n }, h("h2", {}, head), list);
  };

  return h("section", { class: "path", "aria-label": t("H-38") },
    now ? h("ol", { class: "home-box" }, [now, ...rest].map(stage)) : null,
    done.length ? [h("p", { class: "path-done" }, check(), t("C-16")), h("ol", { class: "home-box" }, done.map(stage))] : null);
}
