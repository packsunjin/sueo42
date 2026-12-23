// [손만으로 하기] (12/23) 켜고 끄기(이 기기 브라우저에만 저장)와 설명 창, 카메라 위의 알림 글. 언제 시작하고 무엇을 읽었는지는 ai/touchless.js, 카메라에 잇는 곳은 lab.js
// 숫자 그림은 국립국어원 한국수어사전 것 그대로(사진이 없는 숫자는 영상의 첫 그림). 누르는 버튼은 그대로 있고, 이것은 하나 더 있는 길이다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { button, icon, openModal, signPic } from "../ui.js";
import { NUMBERS } from "../data/talk.js";

const KEY = "sueo42-touchless";
let on = true;
try { on = localStorage.getItem(KEY) !== "off"; } catch { /* 저장이 막힌 브라우저면 켠 채로 */ }
export const touchOn = () => on;
function setTouch(v) { on = v; try { localStorage.setItem(KEY, v ? "on" : "off"); } catch { /* 이번 방문 동안만 */ } }

// 카메라 아래쪽 알림: 지금 무엇을 하면 되는지. 누르면 설명 창
const PHASE_TEXT = { nobody: "F-04", down: "F-03", ready: "F-02", choose: "F-07", off: "F-01" };
export function touchPill(onChange) {
  const label = h("span"), el = h("button", { class: "track-pill touch-pill", type: "button", hidden: true, onclick: () => openTouchless(onChange) }, icon("hand", { stroke: 2.2 }), label);
  el.show = (phase) => { el.hidden = !phase; if (!phase || el.dataset.phase === phase) return; el.dataset.phase = phase; label.textContent = t(PHASE_TEXT[phase]); };     // 빈 글이면 숨김
  return el;
}

export function openTouchless(onChange) {
  const state = h("span", {}), sw = h("button", { class: "switch", type: "button", role: "switch", "aria-label": t("F-01"), onclick: () => { setTouch(!on); draw(); onChange && onChange(); } }, h("i"));
  const draw = () => { sw.setAttribute("aria-checked", String(on)); state.textContent = t(on ? "R-27" : "R-28"); };
  draw();
  const m = openModal(h("div", { class: "touch-sheet" },
    h("div", { class: "row-between" }, h("h2", {}, t("F-01")), h("span", { class: "switch-row" }, state, sw)),
    h("p", {}, t("F-08")), h("p", {}, t("F-09")),
    h("ol", { class: "touch-numbers" }, NUMBERS.filter((n) => n.value <= 6).map((n) => h("li", {}, signPic(n, "letter-img"), h("strong", {}, n.name)))),
    h("p", { class: "source" }, t("C-27")),
    button(btn("C-10"), () => m.close(), { kind: "secondary" })), { sheet: true });
  return m;
}
