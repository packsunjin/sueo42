// [S16 내 기록 · S18 기록 지우기] (12/22) 세 칸으로 나눔: 요약(레벨·연속 학습·단계별 단어·대화) / 배지(참여 기준) / 더 보기(AI 확인 기록·효과음·정보·지우기).
// 모두 참여(해 본 횟수·날짜) 기록이고 맞고 틀림은 보지 않는다. 뜻 맞히기 점수·랭킹은 챌린지 탭에만 있다.
import { h, localDate } from "../util.js";
import { t, btn, BADGE_COPY, fill } from "../copy.js";
import { header, button, go, levelBar, confirmModal, openModal, toast, icon } from "../ui.js";
import { getState, clearAll } from "../store.js";
import { soundOn, setSound } from "../sound.js";
import { allWords, stageNumbers } from "../data/words.js";
import { levelInfo, streak, last7, triedCount, totals, stageDone, BADGES, badgeProgress, goalDays, sentencesDone, scenesDone } from "../game/progress.js";
import { SCENES } from "../data/scenes.js";
import { dots42 } from "../dots.js";

const TABS = [["R-33", summary], ["R-34", badges], ["R-35", more]];
let tab = 0;      // 정보·출처에 다녀와도 보던 칸 그대로

export function renderRecords(el) {
  const body = h("div", { class: "rec-body" });
  const seg = h("div", { class: "seg", role: "group", "aria-label": t("R-01") });
  function draw() {
    seg.replaceChildren(...TABS.map(([label], i) => h("button", { type: "button", class: "seg-btn", "aria-pressed": String(i === tab), onclick: () => { tab = i; draw(); scrollTo(0, 0); } }, t(label))));
    body.replaceChildren(...TABS[tab][1](getState(), allWords(), localDate()));
  }
  draw();
  el.append(h("section", { class: "fit records" }, header(t("R-01")), seg, body));
}

function summary(s, words, today) {
  const lv = levelInfo(s), k = scenesDone(s);
  return [
    h("div", { class: "rec-top" },
      h("div", { class: "card" }, h("h2", {}, t("R-02", { n: lv.level })), levelBar(lv)),
      h("div", { class: "card streak-card" },
        h("h2", {}, h("span", { class: "streak-flame", "aria-hidden": "true" }, flameIcon()), t("R-06", { d: streak(s, today) })),
        h("ol", { class: "week", "aria-label": t("R-07") }, last7(s, today).map((d) => h("li", { title: d.date, class: d.done ? "on" : "" }, h("span", { class: "sr-only" }, `${d.date} ${d.done ? "●" : "○"}`)))),
        h("p", { class: "bar-label" }, t("R-18", { k: goalDays(s) })))),
    // 점 하나 = 단어 하나(단계 색). MediaPipe 가 손 하나를 점 21개로 보므로 두 손이면 42개
    h("div", { class: "card rec-dots" }, h("h2", {}, t("R-08", { k: triedCount(s, words) })), dots42(s, words),
      h("p", { class: "muted small" }, t("R-09", { a: totals(s).lab, b: s.labTries, r: s.quizRounds }))),
    h("div", { class: "card rec-talk" }, h("h2", {}, t("R-29", { k, n: SCENES.length })),
      h("span", { class: "scene-bubbles", "aria-hidden": "true" }, SCENES.map((x) => h("i", { class: s.scenes[x.id] ? "on" : "" }))),
      h("p", { class: "muted small" }, t("R-30", { k: s.pairs || 0 }), ", ", t("R-32", { k: sentencesDone(s) }))),
  ];
}

function badges(s, words) {
  const got = BADGES.filter((b) => s.badges[b.id]), rest = BADGES.filter((b) => !s.badges[b.id]);
  return [h("p", { class: "rec-badge-count" }, h("strong", {}, t("R-10", { k: got.length, n: BADGES.length })), h("span", { class: "muted small" }, t("R-36"))),
    h("ul", { class: "badges" }, [...got, ...rest].map((b) => badgeCell(b, s, words)))];
}

function more(s, words) {
  return [aiCheckCard(s, words),
    h("ul", { class: "rows rec-rows" },
      h("li", {}, h("button", { class: "row", type: "button", onclick: () => go("/review") }, h("span", { class: "hub-icon", "aria-hidden": "true" }, icon("talk", { stroke: 2.2 })), h("span", { class: "row-text" }, h("strong", {}, t("O-01"))), icon("next", { stroke: 2.4 }))),
      h("li", {}, soundRow())),
    h("div", { class: "btn-row" },
      button(btn("R-12"), () => go("/info"), { kind: "secondary" }),
      button(btn("R-13"), () => confirmModal(t("R-14"), btn("R-15"), btn("R-16"), () => { clearAll(); toast(t("R-17")); go("/home"); }), { kind: "danger" })),
    h("p", { class: "muted small" }, t("R-11"))];
}

// 배지마다 무엇을 한 것인지 보이는 그림
const BADGE_ICON = { first: "play", camera: "camera", choice5: "hand", stage: "check", streak3: "flame", lab10: "camera", streak7: "flame", all42: "star", goal1: "target", quiz10: "quiz", star3: "star", goal7: "target",
  streak14: "flame", sent1: "pen", final7: "pen", talk1: "talk", pair1: "people", talk7: "talk", talkall: "talk" };

// 배지 한 칸: 메달 + 이름. 누르면 받은 날(또는 받는 방법과 진행)이 아래 창으로 나온다
function badgeCell(b, s, words) {
  const c = BADGE_COPY[b.copy], on = !!s.badges[b.id];
  const medal = () => h("span", { class: "medal", "aria-hidden": "true" }, icon(BADGE_ICON[b.id] || "medal", { stroke: 2.2 }));
  return h("li", { class: `badge ${on ? "on" : "off"}` }, h("button", { type: "button", onclick: () => {
    const lines = on ? [s.badges[b.id], gotText(b, c, s, words)] : [c.how, progressText(b, s, words)];
    const m = openModal(h("div", { class: `badge-sheet badge ${on ? "on" : "off"}` }, medal(), h("h2", {}, c.name),
      lines.filter(Boolean).map((x) => h("p", {}, x)), button(btn("C-10"), () => m.close(), { kind: "secondary" })), { sheet: true });
  } }, medal(), h("strong", {}, c.name)));
}
const progressText = (b, s, words) => { const p = badgeProgress(b.id, s, words); return p ? fill(BADGE_COPY["B-09"].name, p) : null; };
// B-04 의 {n}: 받게 한 단계. 옛 기록·고친 기록이라 없으면 지금 다 해 본 첫 단계, 그것도 없으면 문구를 빼서 빈칸을 안 보인다
function gotText(b, c, s, words) {
  if (b.id !== "stage") return c.got;
  const n = s.badgeStage ?? stageNumbers().find((k) => stageDone(s, words, k)) ?? null;
  return n == null ? null : fill(c.got, { n });
}

// 연속 학습 타일의 불꽃(채운 모양)
const flameIcon = () => icon("flame", { stroke: 1.6, fill: "currentColor" });

// (11/25) AI 확인 기록: 사람이 AI 추정을 확인한 결과. 사람을 채점하지 않고, AI 가 어디서 헷갈렸는지만 모아 보여 준다
function aiCheckCard(s, words) {
  const checks = Array.isArray(s.aiChecks) ? s.aiChecks : [];
  const name = (no) => (words.find((w) => w.no === no) || {}).name;
  const same = checks.filter((c) => c.ai === c.me).length;
  const pairs = new Map();
  for (const c of checks) {
    if (c.ai === c.me || !name(c.ai) || !name(c.me)) continue;
    const k = `${c.ai}>${c.me}`;
    pairs.set(k, { ai: c.ai, me: c.me, k: (pairs.get(k)?.k || 0) + 1 });
  }
  const top = [...pairs.values()].sort((a, b) => b.k - a.k).slice(0, 3);
  return h("div", { class: "card ai-check" },
    h("h2", {}, t("R-19")),
    checks.length
      ? h("p", { class: "muted small" }, t("R-20", { n: checks.length, a: same, b: checks.length - same }))
      : h("p", { class: "muted small" }, t("R-24")),
    top.length ? h("h3", { class: "ai-check-sub" }, t("R-21")) : null,
    top.length ? h("ul", { class: "ai-pairs" }, top.map((p) => h("li", {}, t("R-22", { ai: name(p.ai), me: name(p.me), k: p.k })))) : null,
    h("p", { class: "muted small" }, t("R-23")));
}

// (11/28) 효과음 켜기/끄기(기본 꺼짐, 이 기기 브라우저에만 저장)
function soundRow() {
  const label = () => (soundOn() ? t("R-27") : t("R-28"));
  const sw = h("button", { class: "btn btn-secondary btn-chip sound-switch", type: "button", "aria-pressed": String(soundOn()) }, label());
  sw.addEventListener("click", () => { setSound(!soundOn()); sw.textContent = label(); sw.setAttribute("aria-pressed", String(soundOn())); });
  return h("div", { class: "row" }, h("span", { class: "hub-icon", "aria-hidden": "true" }, icon("speaker", { stroke: 2.2 })), h("span", { class: "row-text" }, h("strong", {}, t("R-26"))), sw);
}
