// [상황 대화 #/talk/scene/:id] (12/22, 12/23 새 화면) 상대가 수어로 말하고 → 내가 한 단어 수어로 답하고 → 고른 말에 따라 대화가 이어진다. 끝나면 주고받은 말을 메신저처럼 보여 준다.
// 한 차례(상대 말 → 내 대답)는 screens/turn.js, 카메라는 lab.js 의 흐름을 그대로 쓴다. 점수·맞고 틀림 없음.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, go, holdCelebrations } from "../ui.js";
import { SCENES, sceneById, sceneLength, turnOf } from "../data/scenes.js";
import { getState, recordSceneDone } from "../store.js";
import { enterCam, leaveCam, selfView, screen } from "./lab.js";
import { partnerLine, wordOf, openSign, openLine, showPartner, showAnswer, onFrames, preloadLine, lineThumb } from "./turn.js";
export { partnerLine, openSign, openLine };

// 추천 순서: 아직 안 한 대화 중 앞에 있는 것. 다 했으면 날마다 하나씩
const ORDER = ["counter", "movie", "hello", "hobby", "street", "film", "stuck", "desk", "class", "booked", "trip", "meal", "friend"];
export function nextScene(state, exceptId) {
  const list = ORDER.map(sceneById).filter((s) => s && s.id !== exceptId);
  return list.find((s) => !(state.scenes || {})[s.id]) || list[Math.floor(Date.now() / 86400000) % list.length];
}

export function renderScene(el, { id }) {
  const scene = sceneById(id);
  if (!scene) { go("/talk/scenes"); return; }
  const c = enterCam(el, { cls: "scene", scene, show: showAnswer, onFrames, onIntroBack: () => showPartner(c, { known: true }),
    head: (opts = {}) => headRow(c, opts), answered: (r) => answered(c, r),
    // 다음 차례(들)의 상대 영상을 미리 받음: 대답하면 바로 이어지게. 길이 갈리면 둘까지
    preloadNext: () => [...new Set(c.turn.replies.map((r) => r.next))].filter((x) => x !== "end").slice(0, 2).forEach((x) => preloadLine(turnOf(scene, x))) });
  start(c);
  const leave = leaveCam(c);
  document.addEventListener("visibilitychange", dropFrozenSelf);
  return () => { document.removeEventListener("visibilitychange", dropFrozenSelf); leave(); holdCelebrations(false); };
}
// 화면을 가렸다 돌아오면 카메라는 꺼져 있음(lab.js) → 멈춘 내 모습은 치움
export function dropFrozenSelf() { if (!document.hidden && !selfView()) document.querySelectorAll(".self-view").forEach((x) => x.remove()); }

function start(c) {
  holdCelebrations(true);          // 대화가 끊기지 않게 배지·연속 학습 알림은 끝난 뒤에
  const first = c.scene.turns[0];
  Object.assign(c, { turn: { ...first, lead: first.me ? first.lead : c.scene.role }, log: [], step: 1, last: null, ranked: null });
  showPartner(c);
}

function headRow(c, { onBack = () => go("/talk/scenes") } = {}) {
  const n = sceneLength(c.scene, c.turn.id) + c.step - 1;    // 지금까지 + 남은 가장 긴 길
  const head = header(c.scene.title, { onBack });
  head.append(h("span", { class: "scene-dots", role: "img", "aria-label": t("D-43", { k: c.step, n }) },
    Array.from({ length: n }, (_, i) => h("i", { class: i < c.step - 1 ? "past" : i === c.step - 1 ? "now" : "" }))));
  return head;
}

// 대답이 정해짐(사람이 고른 말) → 다음 차례
function answered(c, r) {
  c.log.push({ turn: c.turn, reply: r });
  if (r.next === "end") { recordSceneDone(c.scene.id); showEnd(c); return; }
  c.turn = turnOf(c.scene, r.next);
  c.step += 1;
  c.last = r.text;
  showPartner(c);
}

// ── 끝: 주고받은 말 ──
function showEnd(c) {
  const next = nextScene(getState(), c.scene.id);
  screen("talk-end", [
    header(c.scene.title, { onBack: () => go("/talk/scenes") }),
    h("h2", { class: "scene-done" }, t("D-37")),
    talkLog(c.log),
    h("p", { class: "muted small" }, t("D-38"), " ", t("D-48")),
    h("p", { class: "source" }, t("C-24")),
    h("div", { class: "bottom-actions sticky-actions end-acts" },
      button(btn("D-40"), () => start(c), { kind: "secondary" }),
      button(btn("D-39", { "제목": next.title }), () => go(`/talk/scene/${next.id}`), { kind: "primary" })),
  ]);
  setTimeout(() => { if (c.mode === "talk-end" && c.el.isConnected) holdCelebrations(false); }, 1500);
}
// 주고받은 말(말풍선을 누르면 그 수어를 다시 봄) — 수업 끝에서도 씀
export function talkLog(log) {
  return h("ol", { class: "talk-log" }, log.flatMap(({ turn, reply }) => {
    const line = partnerLine(turn), w = wordOf(reply.word);
    return [
      line ? h("li", { class: "them" }, h("button", { class: "say them", type: "button", onclick: () => openLine(line) }, lineThumb(line, "say-pic"), h("span", {}, line.text))) : null,
      h("li", { class: "me" }, h("button", { class: "say me", type: "button", onclick: () => openSign(w, { say: reply.text }) }, h("span", {}, reply.text), h("small", {}, reply.word)))];
  }));
}

export const _sceneOrder = ORDER;     // 시험용
export { SCENES };
