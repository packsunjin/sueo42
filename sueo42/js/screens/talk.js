// [대화 탭 #/talk] (12/22) 상황 대화 · 마주 보고 대화하기 · 실제 수어 문장 · 이름·숫자 · 둘이서 맞히기 · 대화 예절로 가는 첫 화면.
// #/talk/scenes 상황 고르기, #/talk/manners 대화 예절 카드도 여기서 그린다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, go, icon, signThumb, button, dotFace } from "../ui.js";
import { getState } from "../store.js";
import { sceneDone } from "../game/progress.js";
import { SCENES, openScenes } from "../data/scenes.js";
import { MANNERS, MANNER_SOURCES } from "../data/manners.js";
import { PHRASES } from "../data/phrases.js";
import { signOf } from "../data/say.js";
import { partnerLine, nextScene } from "./scene.js";

const firstPic = (scene) => scene.turns.map(partnerLine).find(Boolean).item;   // 상대가 처음 하는 수어의 사전 그림
const doneMark = (s, scene) => (sceneDone(s, scene.id) ? h("span", { class: "tried-mark", role: "img", "aria-label": t("C-16") }, icon("check", { stroke: 3 })) : null);

// (12/24) 대화 탭 첫 화면: 진짜 사람과 이야기하는 두 가지(옆에 있는 사람과 = 마주 보기, 멀리 있는 사람과 = 수어 보내기)가 맨 위에 같은 크기로, 그 아래 네 가지, 그 아래 메신저 목록처럼 말을 걸어 온 사람들(다음에 할 대화가 맨 위).
// 목록은 화면 높이에 들어가는 만큼만 보이고(css .chats, 스크롤 줄이기) 나머지는 [다른 상황 고르기]에 다 있다
const CHATS = 6;
export function renderTalk(el) {
  const s = getState(), next = nextScene(s);
  const rest = [...openScenes(), ...SCENES.filter((x) => x.stage)].filter((x) => x !== next);
  const chats = [next, ...rest.filter((x) => !sceneDone(s, x.id)), ...rest.filter((x) => sceneDone(s, x.id))].slice(0, CHATS);
  const hello = PHRASES[0].list[0].split(" ")[0];      // '안녕하세요.'
  const withCard = (path, art, title, who) => h("button", { class: "with-card", type: "button", onclick: () => go(path) },
    h("span", { class: "with-art", "aria-hidden": "true" }, art), h("span", { class: "with-text" }, h("strong", {}, t(title)), h("span", {}, t(who))));
  const tile = (ic, id, path, tone) => h("li", {}, h("button", { class: "talk-tile", type: "button", "data-tone": tone, onclick: () => go(path) },
    h("span", { class: "talk-tile-icon", "aria-hidden": "true" }, icon(ic, { stroke: 2.1 })), h("strong", {}, t(id))));
  el.append(h("section", { class: "talk-hub fit" },
    header(t("D-01")),
    h("div", { class: "talk-tools" },
      h("div", { class: "with-pair" },
        withCard("/talk/meet", h("span", { class: "art-near" }, h("i", {}, hello), h("i", {}, hello)), "D-06", "Y-45"),      // 마주 앉은 두 사람이 같은 글을 저마다 바로 읽는 모습(실제 화면과 같은 배치)
        withCard("/talk/send", h("span", { class: "art-far" }, h("i", { class: "say them" }, signThumb(signOf(357986), "far-pic")), h("i", { class: "say me" }, dotFace())), "Y-01", "Y-46")),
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
  const next = button("", () => (i === MANNERS.length - 1 ? go("/talk/near") : move(1)), { kind: "primary" });      // 마지막 장에서는 직접 만날 곳으로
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
    next.textContent = btn(i === MANNERS.length - 1 ? "Y-50" : "G-02");
  }
  // 손가락으로 옆으로 밀어서도 넘김
  let x0 = null;
  slot.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
  slot.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) move(e.clientX < x0 ? 1 : -1); x0 = null; });
  slot.addEventListener("pointercancel", () => { x0 = null; });
  draw();
  el.append(h("section", { class: "manners fit" }, h("div", { class: "row-between" }, header(t("G-01"), { backTo: "/talk" }), dots), slot, h("div", { class: "btn-row manner-nav" }, prev, next)));
}

// ── 가까운 농아인협회 찾기: 17개 시·도를 지도 자리대로 놓고, 누르면 한국농아인협회 누리집의 그 지역 쪽이 열린다(주소·전화·영상전화는 거기서 봄. 자주 바뀌므로 옮겨 적지 않음) ──
const REGIONS = ["인천", "서울", "경기", "강원", "충남", "세종", "충북", "경북", "전북", "대전", "대구", "울산", "광주", "전남", "경남", "부산", "제주"];
export function renderNear(el) {
  el.append(h("section", { class: "near fit" },
    header(t("Y-51"), { backTo: "/talk" }),
    h("p", { class: "near-lead" }, t("Y-52")),
    h("ul", { class: "near-map" }, REGIONS.map((r) => h("li", {}, h("a", { href: `https://www.deafkorea.com/sub_introduce/association.php?sch_area=${encodeURIComponent(r)}`, target: "_blank", rel: "noopener" }, r))),
      h("li", { class: "near-note" }, t("Y-53")))));
}
