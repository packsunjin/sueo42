// [점 42개] (12/23) MediaPipe 는 손 하나를 점 21개로 본다. 두 손이면 42개 — 앱의 단어 수와 같다.
// 단어를 하나 해 볼 때마다 점이 하나 켜진다(참여 표시, 맞고 틀림 아님). 내 기록과 수업 끝에만 쓴다.
// 손가락 다섯 줄 × 점 4개 + 손목 점 1개로만 늘어놓고, 손 모양은 그리지 않는다(수어 동작으로 오해되지 않게).
import { h } from "./util.js";
import { t } from "./copy.js";
import { isTried, triedCount } from "./game/progress.js";

export function dots42(state, words, fresh = new Set()) {
  const sorted = words.slice().sort((a, b) => a.no - b.no);
  const group = (list) => h("div", { class: "dots-hand" }, list.map((w, i) => h("i", { class: `${isTried(state, w.no) ? "on" : ""} ${fresh.has(w.no) ? "fresh" : ""}`, "data-stage": w.stage, style: { "--i": i } })));
  return h("div", { class: "dots42", role: "img", "aria-label": t("R-08", { k: triedCount(state, words) }) }, group(sorted.slice(0, 21)), group(sorted.slice(21)));
}
