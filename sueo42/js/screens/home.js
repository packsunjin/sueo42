// [S1 홈] 오늘의 목표(고리) → 오늘의 대화(12/22) → 단계 번호 7개 → 고른 단계 하나의 길(단어 6개 + 마무리 대화).
// 길은 듀오링고 같은 동그라미 길(11/19 사장). (12/22) 7단계를 한꺼번에 펼치지 않고 번호를 눌러 한 단계씩 본다(스크롤 줄이기).
// 동그라미를 누르면 아래에서 올라오는 창에 [이 단어 직접 해보기]·[이 단계 뜻 맞히기]·[자세히 보기].
// 길 끝은 그 단계까지 배운 단어로 하는 '마무리 대화'(12/22, 전에는 마무리 문장 — 문장 만들기는 직접 해보기 탭에 그대로 있음).
// 잠금 없음. 상태는 참여(해 본 단어)만 본다. 사전 그림은 국립국어원 한국수어사전 것을 그대로 쓰고 출처 줄(C-19)을 붙인다.
import { h, localDate } from "../util.js";
import { t, btn, stageName, stageTier, stageLabel } from "../copy.js";
import { button, go, openModal, icon, signThumb } from "../ui.js";
import { getState } from "../store.js";
import { allWords, wordsOfStage, stageNumbers } from "../data/words.js";
import { stageTried, stageDone, isTried, learnedToday, streak, dailyPoints, wordStars, sceneDone } from "../game/progress.js";
import { startQuiz } from "./quiz.js";
import { stageSentence } from "../data/sentences.js";
import { stageScene } from "../data/scenes.js";
import { sceneCard } from "./talk.js";
import { nextScene } from "./scene.js";
import { CONFIG } from "../../config.js";

// 길에서 동그라미가 좌우로 놓이는 자리(단어 6개, 단계마다 같은 굽이)
const OFFSETS = [0, 46, 70, 46, 0, -46];

// 보고 있는 단계: 고른 적이 없으면 이어서 할 단계. 이어서 할 단계가 바뀌면(단계를 끝내면) 고른 것은 잊고 새 단계를 보여 준다
let picked = null, lastNext = null;
const finaleDone = (s, n) => sceneDone(s, stageScene(n).id) || !!(s.sentences || {})[(stageSentence(n) || {}).id];
function nextStep(s) {
  for (const n of stageNumbers()) {
    const word = wordsOfStage(n).find((x) => !isTried(s, x.no));
    if (word || !finaleDone(s, n)) return { stage: n, word };
  }
  return null;
}

export function renderHome(el) {
  const s = getState(), words = allWords(), today = localDate(), stages = stageNumbers();
  const next = nextStep(s), current = next ? next.stage : stages[stages.length - 1];
  if (current !== lastNext) { picked = null; lastNext = current; }

  const nav = h("div", { class: "stage-nav", role: "group", "aria-label": t("H-29") });
  const slot = h("div", { class: "unit-slot" });
  const home = h("section", { class: "home" },
    goalCard(dailyPoints(s, today), learnedToday(s, today), streak(s, today)),
    sceneCard(nextScene(s), { label: t("H-24"), compact: true }),
    nav, slot,
    h("p", { class: "source" }, t("C-19")));

  function draw() {
    const n = picked ?? current;
    nav.replaceChildren(...stages.map((k) => h("button", { class: "stage-tab", type: "button", "data-stage": k, "aria-pressed": String(k === n),
      "aria-label": `${stageLabel(k)}, ${t("C-15", { k: stageTried(s, words, k) })}`, onclick: () => { picked = k; draw(); } },
      stageDone(s, words, k) && finaleDone(s, k) ? icon("check", { stroke: 3.2 }) : String(k),
      next && k === next.stage && k !== n ? h("span", { class: "stage-dot", "aria-hidden": "true" }) : null)));
    slot.replaceChildren(unit(s, words, n, next));
    const after = stages[stages.indexOf(n) + 1];
    if (after) slot.append(button([stageLabel(after), icon("arrow", { stroke: 2.4 })], () => {
      picked = after; draw();
      scrollTo({ top: nav.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--status-h") || 56) - 8, behavior: "smooth" });
    }, { kind: "secondary", cls: "btn-icon next-stage" }));
    pathFollow(home);
    fadeStuckBanners(home);
  }
  el.append(home);
  draw();
}

// 단계 하나: 색 머리글(위에 붙어 따라옴) + 단어 6개 길 + 마무리 대화
function unit(s, words, n, next) {
  const ws = wordsOfStage(n), here = next && next.stage === n;
  return h("section", { class: "unit", "data-stage": n },
    h("header", { class: "unit-banner" },
      h("div", { class: "unit-text" },
        h("span", { class: "unit-label" }, stageTier(n)),
        h("strong", { class: "unit-title" }, t("C-14", { n })),
        h("span", { class: "unit-progress" }, stageName(n), " · ", t("C-15", { k: stageTried(s, words, n) }))),
      button(t("C-04"), () => startQuiz(n), { kind: "light", cls: "unit-btn" })),
    h("ol", { class: "word-path" }, ws.map((w, i) => {
      const tried = isTried(s, w.no), isNext = here && next.word === w;
      return h("li", { class: `wp-step ${isNext ? "has-bubble" : ""}`, style: { "--x": `${OFFSETS[i % OFFSETS.length]}px` } },
        isNext ? h("span", { class: "bubble" }, t("H-06")) : null,
        h("button", { class: `wp-node ${tried ? "done" : ""} ${isNext ? "next" : ""}`, onclick: () => openWordSheet(w),
          "aria-label": `${w.name}${tried ? `, ${t("C-16")}` : ""}` },
          signThumb(w, "wp-img"),
          tried ? h("span", { class: "wp-check", "aria-hidden": "true" }, icon("check", { stroke: 3.2 })) : null),
        h("span", { class: "wp-label", "aria-hidden": "true" }, w.name),
        starRow(wordStars(s, w.no)));
    }), finalStep(s, n, ws.length, here && !next.word)),
    // 길 옆 빈자리 그림(단계마다 반대쪽)
    h("img", { class: `path-art ${n % 2 ? "right" : "left"}`, src: "img/bubbles.svg", alt: "", "aria-hidden": "true" }));
}

// (12/04 사장) 단계 머리글이 위에 붙어 따라오는 동안은 연하게(.stuck). 제자리에 있을 때는 그대로
function fadeStuckBanners(home) {
  const banners = [...home.querySelectorAll(".unit-banner")];
  if (!banners.length) return;
  const check = () => {
    if (!document.body.contains(home)) { removeEventListener("scroll", check); return; }
    for (const b of banners) {
      const stickTop = parseFloat(getComputedStyle(b).top) || 0;
      const natural = b.parentElement.getBoundingClientRect().top;   // 붙지 않았다면 있을 자리(단계 칸의 맨 위)
      b.classList.toggle("stuck", natural < stickTop - 2);
    }
  };
  addEventListener("scroll", check, { passive: true });
  check();
}

// (12/02 사장: 듀오링고 길 화면처럼) 열자마자 '여기서부터' 자리가 화면 가운데로 오고, 그 자리가 화면 밖으로 나가면
// 위·아래 화살표가 붙은 [여기서부터] 알약이 떠서 누르면 돌아간다. 단계 머리글은 길을 내려가는 동안 위에 붙어 있다(CSS sticky)
let follow = null;
function pathFollow(home) {
  if (follow) { follow.disconnect(); follow = null; }
  const old = home.querySelector(".path-jump");
  if (old) old.remove();
  const target = home.querySelector(".wp-step.has-bubble .wp-node");
  if (!target) return;
  const jump = h("button", { class: "path-jump", type: "button", hidden: true,
    onclick: () => target.scrollIntoView({ block: "center", behavior: "smooth" }) });
  const arrow = h("span", { "aria-hidden": "true" }, "↓");
  jump.append(arrow, t("H-06"));
  home.append(jump);
  // (12/04 사장) 앱을 켜면 홈 맨 위부터 보이게: 자동으로 '여기서부터' 자리로 내려가지 않는다
  if (!("IntersectionObserver" in window)) return;
  const io = follow = new IntersectionObserver(([e]) => {
    if (!document.body.contains(home)) { io.disconnect(); return; }
    jump.hidden = e.isIntersecting;
    arrow.textContent = e.boundingClientRect.top < 0 ? "↑" : "↓";
  }, { threshold: 0.4 });
  setTimeout(() => { if (follow === io) io.observe(target); }, 200);   // 처음 자동으로 가운데로 옮기는 동안 잠깐 뜨지 않게
}

// (11/19) 오늘의 목표 카드: 고리(오늘 한 만큼) + 목표 숫자 + 연속 학습 한 줄. 맞고 틀림은 안 봄(뜻 맞히기 1문제 1, 직접 해보기 1번 2)
function goalCard(pts, lit, d) {
  const n = CONFIG.DAILY_GOAL, k = Math.min(pts, n), done = pts >= n;
  const R = 26, C = 2 * Math.PI * R;
  const ring = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" class="ring-bg"/>` +
    `<circle cx="32" cy="32" r="${R}" class="ring-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - k / n)).toFixed(1)}"/></svg>`;
  const ringEl = h("span", { class: "goal-ring" });
  ringEl.innerHTML = ring;
  ringEl.append(h("span", { class: "goal-ring-icon" }, done ? icon("check", { stroke: 3 }) : icon("target", { stroke: 2.2 })));
  return h("div", { class: `goal-card ${done ? "done" : ""}` },
    ringEl,
    h("div", { class: "goal-text" },
      h("p", { class: "goal-title" }, h("strong", {}, t("H-16")), h("span", { class: "goal-num" }, done ? t("H-18") : t("H-17", { k, n }))),
      h("p", { class: `goal-streak ${lit ? "lit" : ""}` }, icon("flame", { stroke: 1.8, fill: lit ? "currentColor" : "none" }), lit ? t("H-11", { d }) : t("H-10"))));
}

// (12/22) 길 끝 '마무리 대화': 그 단계까지 배운 단어로 이어 가는 상황 대화. 끝까지 하면(예전에 마무리 문장을 만들었어도) 체크(참여 기록)
function finalStep(s, n, i, isNext) {
  const scene = stageScene(n), done = finaleDone(s, n);
  return h("li", { class: `wp-step wp-final-step ${isNext ? "has-bubble" : ""}`, style: { "--x": `${OFFSETS[i % OFFSETS.length]}px` } },
    isNext ? h("span", { class: "bubble" }, t("H-26")) : null,
    h("button", { class: `wp-node wp-final ${done ? "done" : ""} ${isNext ? "next" : ""}`, onclick: () => go(`/talk/scene/${scene.id}`),
      "aria-label": t("H-27", { n, "제목": scene.title }) + (done ? `, ${t("C-16")}` : "") },
      h("span", { class: "wp-final-icon", "aria-hidden": "true" }, icon("talk", { stroke: 2.2 })),
      done ? h("span", { class: "wp-check", "aria-hidden": "true" }, icon("check", { stroke: 3.2 })) : null),
    h("span", { class: "wp-label", "aria-hidden": "true" }, t("H-25")),
    h("span", { class: "wp-final-text", "aria-hidden": "true" }, scene.title));
}

// 단어 별 1~3개(그 단어를 해 본 횟수 1·3·5번). 0개면 빈 별 세 개
function starRow(k) {
  return h("span", { class: "wp-stars", "aria-label": t("H-20", { k }) },
    [0, 1, 2].map((i) => h("span", { class: i < k ? "on" : "" }, icon("star", { stroke: 1.6, fill: i < k ? "currentColor" : "none" }))));
}

// 단어 창: 사전 그림 + 이름 + [이 단어 직접 해보기] [이 단계 뜻 맞히기] [자세히 보기]
function openWordSheet(w) {
  const s = getState();
  const m = openModal(h("div", { class: "word-sheet", "data-stage": w.stage },
    h("div", { class: "ws-head" },
      signThumb(w, "ws-img"),
      h("div", {},
        h("span", { class: "unit-label" }, stageLabel(w.stage)),
        h("h2", {}, w.name),
        isTried(s, w.no) ? h("span", { class: "tag-done" }, t("C-16")) : null)),
    h("p", { class: "source" }, t("C-19")),
    button(btn("S-09"), () => { m.close(); go(`/lab/word/${w.no}`); }, { kind: "primary", cls: "btn-big" }),
    h("div", { class: "ws-acts" },
      button(btn("S-10"), () => { m.close(); startQuiz(w.stage); }, { kind: "secondary" }),
      button(t("H-15"), () => { m.close(); go(`/word/${w.no}`); }, { kind: "secondary" }))), { sheet: true });
}
