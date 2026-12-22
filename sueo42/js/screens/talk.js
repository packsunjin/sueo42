// [대화 탭 #/talk] (12/22) 상황 대화 · 마주 보고 대화하기 · 실제 수어 문장 · 이름·숫자 · 둘이서 맞히기 · 대화 예절로 가는 첫 화면.
// #/talk/scenes 상황 고르기, #/talk/manners 대화 예절 카드도 여기서 그린다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, go, icon, signThumb, button } from "../ui.js";
import { getState } from "../store.js";
import { sceneDone } from "../game/progress.js";
import { SCENES, openScenes } from "../data/scenes.js";
import { MANNERS, MANNER_SOURCES } from "../data/manners.js";
import { partnerLine, nextScene } from "./scene.js";

const firstPic = (scene) => scene.turns.map(partnerLine).find(Boolean).item;   // 상대가 처음 하는 수어의 사전 그림

// '다음에 할 대화' 카드 — 대화 탭과 홈이 같이 씀(more: 대화 탭에서는 [다른 상황 고르기]도 같이)
// compact: 홈처럼 좁은 자리 — 버튼 줄 없이 카드 전체를 누른다
export function sceneCard(scene, { label = t("D-02"), more = false, compact = false } = {}) {
  const start = () => go(`/talk/scene/${scene.id}`);
  return h("div", { class: `scene-card ${compact ? "compact" : ""}` },
    h("button", { class: "scene-card-main", type: "button", onclick: start },
      h("span", { class: "scene-card-pic" }, signThumb(firstPic(scene), "scene-card-img"), h("span", { class: "scene-card-bubble", "aria-hidden": "true" }, icon(scene.icon, { stroke: 2.2 }))),
      h("span", { class: "scene-card-text" },
        h("span", { class: "scene-card-label" }, label),
        h("strong", {}, scene.title),
        h("span", { class: "scene-card-role" }, scene.role)),
      compact ? h("span", { class: "scene-card-arrow", "aria-hidden": "true" }, icon("arrow", { stroke: 2.6 })) : null),
    compact ? null : h("div", { class: "scene-card-btns" },
      button(btn("D-04"), start, { kind: "primary", cls: "scene-card-go" }),
      more ? button(btn("D-05"), () => go("/talk/scenes"), { kind: "secondary" }) : null));
}

export function renderTalk(el) {
  const next = nextScene(getState());
  const tile = (ic, id, path) => h("li", {}, h("button", { class: "talk-tile", type: "button", onclick: () => go(path) },
    h("span", { class: "talk-tile-icon", "aria-hidden": "true" }, icon(ic, { stroke: 2.2 })), h("strong", {}, t(id))));
  el.append(h("section", { class: "talk-hub" },
    header(t("D-01")),
    sceneCard(next, { more: true }),
    h("button", { class: "meet-entry", type: "button", onclick: () => go("/talk/meet") },
      h("span", { class: "meet-entry-art", "aria-hidden": "true" }, h("i", {}, "?"), h("i", {}, "!")),
      h("span", { class: "meet-entry-text" }, h("strong", {}, t("D-06")), h("span", {}, t("D-07")))),
    h("ul", { class: "talk-tiles" },
      tile("hand", "D-08", "/talk/real"), tile("abc", "D-09", "/talk/name"),
      tile("people", "D-10", "/talk/pair"), tile("manner", "D-11", "/talk/manners")),
    h("p", { class: "source" }, t("C-24"))));
}

// ── 상황 고르기 ──
export function renderScenes(el) {
  const s = getState();
  const card = (scene) => h("li", { "data-stage": scene.stage || undefined },
    h("button", { class: "scene-row", type: "button", onclick: () => go(`/talk/scene/${scene.id}`) },
      h("span", { class: "scene-row-icon", "aria-hidden": "true" }, icon(scene.icon, { stroke: 2.2 })),
      h("span", { class: "scene-row-text" }, scene.stage ? h("small", {}, t("C-14", { n: scene.stage })) : null, h("strong", {}, scene.title)),
      sceneDone(s, scene.id) ? h("span", { class: "tried-mark", role: "img", "aria-label": t("C-16") }, icon("check", { stroke: 3 })) : null));
  el.append(h("section", { class: "scene-list" },
    header(t("D-12"), { backTo: "/talk" }),
    h("h2", {}, t("D-13")),
    h("ul", { class: "scene-grid" }, openScenes().map(card)),
    h("h2", {}, t("D-14")),
    h("ul", { class: "scene-grid" }, SCENES.filter((x) => x.stage).map(card))));
}

// ── 대화 예절: 카드 한 장씩 ──
export function renderManners(el) {
  let i = 0;
  const slot = h("div", { class: "manner-slot", "aria-live": "polite" });
  const dots = h("p", { class: "manner-count" });
  const prev = button(btn("G-03"), () => move(-1), { kind: "secondary" });
  const next = button(btn("G-02"), () => move(1), { kind: "primary" });
  function move(d) { i = Math.max(0, Math.min(MANNERS.length - 1, i + d)); draw(); }
  function draw() {
    const m = MANNERS[i], src = MANNER_SOURCES[m.src];
    slot.replaceChildren(h("article", { class: "manner-card", "data-tone": i % 4 },
      h("span", { class: "manner-icon", "aria-hidden": "true" }, icon(m.icon, { stroke: 2.2 })),
      h("h2", {}, m.title),
      h("p", {}, m.text),
      h("a", { class: "manner-src", href: src.url, target: "_blank", rel: "noopener" }, t("G-04", { "기관": src.name }))));
    dots.textContent = t("G-05", { k: i + 1, n: MANNERS.length });
    prev.disabled = i === 0;
    next.disabled = i === MANNERS.length - 1;
  }
  // 손가락으로 옆으로 밀어서도 넘김
  let x0 = null;
  slot.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
  slot.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) move(e.clientX < x0 ? 1 : -1); x0 = null; });
  slot.addEventListener("pointercancel", () => { x0 = null; });
  draw();
  el.append(h("section", { class: "manners" }, header(t("G-01"), { backTo: "/talk" }), slot, dots, h("div", { class: "manner-nav" }, prev, next)));
}
