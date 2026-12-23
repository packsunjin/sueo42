// [대화 탭 #/talk] (12/22) 상황 대화 · 마주 보고 대화하기 · 실제 수어 문장 · 이름·숫자 · 둘이서 맞히기 · 대화 예절로 가는 첫 화면.
// #/talk/scenes 상황 고르기, #/talk/manners 대화 예절 카드도 여기서 그린다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, go, icon, signThumb, button } from "../ui.js";
import { getState } from "../store.js";
import { sceneDone } from "../game/progress.js";
import { SCENES, openScenes } from "../data/scenes.js";
import { MANNERS, MANNER_SOURCES } from "../data/manners.js";
import { PHRASES } from "../data/phrases.js";
import { partnerLine, nextScene } from "./scene.js";

const firstPic = (scene) => scene.turns.map(partnerLine).find(Boolean).item;   // 상대가 처음 하는 수어의 사전 그림
const doneMark = (s, scene) => (sceneDone(s, scene.id) ? h("span", { class: "tried-mark", role: "img", "aria-label": t("C-16") }, icon("check", { stroke: 3 })) : null);

// (12/23) 대화 탭 첫 화면: 지금 농인과 이야기할 때 쓰는 '마주 보고 대화하기'가 맨 위, 그 아래 네 가지, 그 아래 메신저 목록처럼 말을 걸어 온 사람들(다음에 할 대화가 맨 위).
// 목록은 화면 높이에 들어가는 만큼만 보이고(css .chats, 스크롤 줄이기) 나머지는 [다른 상황 고르기]에 다 있다
const CHATS = 6;
export function renderTalk(el) {
  const s = getState(), next = nextScene(s);
  const rest = [...openScenes(), ...SCENES.filter((x) => x.stage)].filter((x) => x !== next);
  const chats = [next, ...rest.filter((x) => !sceneDone(s, x.id)), ...rest.filter((x) => sceneDone(s, x.id))].slice(0, CHATS);
  const tile = (ic, id, path, tone) => h("li", {}, h("button", { class: "talk-tile", type: "button", "data-tone": tone, onclick: () => go(path) },
    h("span", { class: "talk-tile-icon", "aria-hidden": "true" }, icon(ic, { stroke: 2.1 })), h("strong", {}, t(id))));
  el.append(h("section", { class: "talk-hub fit" },
    header(t("D-01")),
    h("div", { class: "talk-tools" },
      h("button", { class: "meet-entry", type: "button", onclick: () => go("/talk/meet") },
        // 그림: 마주 앉은 두 사람이 같은 글을 저마다 바로 읽는 모습(실제 화면과 같은 배치)
        h("span", { class: "meet-entry-art", "aria-hidden": "true" }, h("i", {}, PHRASES[0].list[0]), h("i", {}, PHRASES[0].list[0])),
        h("span", { class: "meet-entry-text" }, h("strong", {}, t("D-06")), h("span", {}, t("D-07")))),
      h("ul", { class: "talk-tiles" },
        tile("hand", "D-08", "/talk/real", "them"), tile("abc", "D-09", "/talk/name", "me"),
        tile("people", "D-10", "/talk/pair", "play"), tile("manner", "D-11", "/talk/manners", "plain"))),
    h("div", { class: "talk-chats" },
      h("div", { class: "row-between" }, h("h2", {}, t("D-02")), button(btn("D-05"), () => go("/talk/scenes"), { kind: "chip" })),
      h("ul", { class: "chats" }, chats.map((scene, i) => h("li", {},
        h("button", { class: `chat-row ${i ? "" : "next"}`, type: "button", onclick: () => go(`/talk/scene/${scene.id}`) },
          signThumb(firstPic(scene), "chat-pic"),
          h("span", { class: "row-text" }, h("strong", {}, scene.title), h("small", {}, scene.role)),
          doneMark(s, scene)))))),
    h("p", { class: "source" }, t("C-24"))));
}

// ── 상황 고르기: 13개를 한 화면에 ──
export function renderScenes(el) {
  const s = getState();
  const card = (scene) => h("li", { "data-stage": scene.stage || undefined },
    h("button", { class: "scene-row", type: "button", onclick: () => go(`/talk/scene/${scene.id}`) },
      h("span", { class: "scene-row-icon", "aria-hidden": "true" }, icon(scene.icon, { stroke: 2.1 })),
      h("span", { class: "scene-row-text" }, scene.stage ? h("small", {}, t("C-14", { n: scene.stage })) : null, h("strong", {}, scene.title)),
      doneMark(s, scene)));
  el.append(h("section", { class: "scene-list" },
    header(t("D-12"), { backTo: "/talk" }),
    h("h2", {}, t("D-13")),
    h("ul", { class: "scene-grid" }, openScenes().map(card)),
    h("h2", {}, t("D-14")),
    h("ul", { class: "scene-grid" }, SCENES.filter((x) => x.stage).map(card), h("li", { class: "scene-note" }, t("D-48")))));
}

// ── 대화 예절: 큰 카드 한 장씩(옆으로 밀거나 버튼으로 넘김) ──
export function renderManners(el) {
  let i = 0;
  const slot = h("div", { class: "manner-slot", "aria-live": "polite" });
  const dots = h("p", { class: "manner-count" });
  const prev = button(btn("G-03"), () => move(-1), { kind: "secondary" });
  const next = button(btn("G-02"), () => move(1), { kind: "primary" });
  function move(d) { const to = Math.max(0, Math.min(MANNERS.length - 1, i + d)); if (to !== i) { i = to; draw(d); } }
  function draw(d = 0) {
    const m = MANNERS[i], src = MANNER_SOURCES[m.src];
    slot.replaceChildren(h("article", { class: `manner-card ${d < 0 ? "from-left" : d > 0 ? "from-right" : ""}`, "data-tone": i % 4 },
      h("span", { class: "manner-icon", "aria-hidden": "true" }, icon(m.icon, { stroke: 1.8 })),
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
  el.append(h("section", { class: "manners fit" }, h("div", { class: "row-between" }, header(t("G-01"), { backTo: "/talk" }), dots), slot, h("div", { class: "btn-row manner-nav" }, prev, next)));
}
