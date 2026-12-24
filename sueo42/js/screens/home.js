// [S1 홈] (12/23 새로) 앱을 켜면 사람이 수어로 말을 건다 → 큰 버튼 하나로 그 말을 배우고 대답하러 간다 → 아래는 배우는 길(단계마다 수업 2개 + 대화 1개, 옆으로 넘김).
// 말 거는 영상·버튼·길의 '지금' 칸은 모두 nextStep() 하나(js/game/path.js)에서 온다. 영상의 뜻은 여기서 말하지 않는다(수업 첫 화면에서 알아보는 것이 목적).
// 잠금 없음: 길의 어느 칸이든 누르면 할 수 있다. 동그라미 안의 점 = 그 수업의 단어(해 보면 채워짐). 맞고 틀림은 보지 않는다.
import { h, localDate } from "../util.js";
import { t, btn, stageName, stageLabel } from "../copy.js";
import { button, go, icon, duo, greetVideo, sourceLine } from "../ui.js";
import { getState } from "../store.js";
import { allWords } from "../data/words.js";
import { isTried } from "../game/progress.js";
import { STAGES, stepsOf, stepDone, nextStep } from "../game/path.js";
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
    h("div", { class: "now-row" }, half("flip", "/talk/meet", "D-06", "Y-45"), half("send", "/talk/send", "Y-01", "Y-46")),
  ], { cls: "home" }));
}

// 진짜 사람과 이야기하는 두 가지(대화 탭 맨 위와 같음)
const half = (ic, path, title, who) => h("button", { type: "button", onclick: () => go(path) }, icon(ic, { stroke: 2.2 }), h("span", {}, h("strong", {}, t(title)), h("small", {}, t(who))));

// 배우는 길: 단계마다 세 칸이 한 줄, 옆으로 넘기면 다음 단계. 열면 '지금' 칸이 있는 단계부터
function path(s, words, next) {
  const rail = h("div", { class: "rail" }, STAGES.map((n) => h("section", { class: "rail-stage", "data-stage": n },
    h("h2", {}, t("C-14", { n }), " ", h("span", {}, stageName(n))),
    h("ol", { class: "rail-steps" }, stepsOf(n).map((step) => {
      const done = stepDone(s, step, words), now = step.key === next.key;
      const name = step.kind === "lesson" ? step.lesson.words.join(" ") : step.scene.title;
      const node = step.kind === "lesson"
        ? h("span", { class: "node", "data-n": step.lesson.words.length, "aria-hidden": "true" }, step.lesson.words.map((w) => h("i", { class: isTried(s, words.find((x) => x.name === w).no) ? "on" : "" })))
        : h("span", { class: "node talk", "aria-hidden": "true" }, icon("talk", { stroke: 2.2 }));
      return h("li", { class: `step ${done ? "done" : ""} ${now ? "now" : ""}` },
        h("button", { type: "button", onclick: () => go(stepPath(step)), "aria-current": now ? "step" : false,
          "aria-label": `${stageLabel(n)}, ${step.kind === "lesson" ? t("H-37", { k: step.lesson.part }) : t("C-25")}: ${name}${done ? `, ${t("C-16")}` : now ? `, ${t("H-06")}` : ""}` },
          node, h("span", { class: "step-name", "aria-hidden": "true" }, name)));
    })))),
    // 길의 끝은 앱이 아니라 사람
    h("section", { class: "rail-stage rail-end" }, h("h2", {}, t("Y-47")), h("ol", { class: "rail-steps" }, h("li", { class: "step" },
      h("button", { type: "button", onclick: () => go("/talk/near") }, h("span", { class: "node talk", "aria-hidden": "true" }, icon("people", { stroke: 2.2 })), h("span", { class: "step-name" }, t("Y-48")))))));
  requestAnimationFrame(() => {      // 다 배웠으면 길 끝의 '직접 만나기'가 보이게
    const sec = next.stage && rail.querySelector(`[data-stage="${next.stage}"]`);
    rail.scrollLeft = sec ? sec.offsetLeft - rail.offsetLeft - parseFloat(getComputedStyle(rail).paddingLeft) : rail.scrollWidth;
  });
  return h("section", { class: "path", "aria-label": t("H-38") }, rail);
}
