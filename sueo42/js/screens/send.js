// [수어 보내기] (12/24) 떨어져 있는 사람과 수어로 주고받는 곳.
//   #/talk/send        두 가지 중에 고르기: 사전 수어로 말 걸기(링크) / 내가 직접 해서 보내기(send-me.js)
//   #/talk/send/pick   보낼 수어 고르기 (?to=번호-번호 → 그 말에 답하기)
//   #/talk/send/me     카메라 앞에서 한 수어를 점과 선 그림으로(send-me.js, ?w=번호 → 그 사전 영상을 보면서)
//   #/say/번호-번호     링크를 받은 사람의 화면: 상대의 마지막 수어를 보고 → 뜻을 보고 → 수어로 답한다
// 링크에는 사전 번호만 들어간다(js/data/say.js). 보낸 것은 이 기기에 번호만 적어 두어, 내가 보낸 링크를 내가 열면 '내가 보낸 수어'로 보인다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, go, icon, signThumb, dictVideo, sourceLine, toast, duo, dotFace } from "../ui.js";
import { back } from "../router.js";
import { allWords } from "../data/words.js";
import { NUMBERS } from "../data/talk.js";
import { readChain, writeChain, signOf, numberOf, chainUrl, sideOf, textOf, suggest, wordGroups, lineGroups, lookFor } from "../data/say.js";
import { sendLink, copyText } from "../share.js";
import { openSign } from "./turn.js";

// ── 보낸 링크 기억(번호만, 이 기기에만, 최근 30개) ──
const SENT_KEY = "sueo42-say";
const sentList = () => { try { return JSON.parse(localStorage.getItem(SENT_KEY)) || []; } catch { return []; } };
const remember = (chain) => { try { localStorage.setItem(SENT_KEY, JSON.stringify([...new Set([chain, ...sentList()])].slice(0, 30))); } catch { /* 저장이 안 되면 받은 링크처럼 보일 뿐 */ } };

// ── 두 가지 중에 고르기 ──
export function renderSend(el) {
  const pics = [357986, 357200].map(signOf);      // 손이 잘 보이는 문장 그림 둘(사전 그림 그대로)
  const card = (cls, path, art, title, text) => h("button", { class: `send-card ${cls}`, type: "button", onclick: () => go(path) },
    h("span", { class: "send-art", "aria-hidden": "true" }, art), h("span", { class: "send-text" }, h("strong", {}, t(title)), h("span", {}, t(text))));
  el.append(h("section", { class: "send fit" },
    header(t("Y-01"), { backTo: "/talk" }),
    h("div", { class: "send-cards" },
      card("by-link", "/talk/send/pick", [h("i", { class: "say them" }, signThumb(pics[0], "send-pic")), h("i", { class: "say me" }, signThumb(pics[1], "send-pic"))], "Y-02", "Y-03"),
      card("by-hand", "/talk/send/me", dotFace(), "Y-04", "Y-05")),
    h("p", { class: "source" }, t("C-27"))));
}

// 권하는 말: 내가 할 말 모양(연두 테두리 말풍선)
const replyList = (items, onPick) => h("ul", { class: "replies" }, items.map((x) => h("li", {}, h("button", { class: "reply", type: "button", onclick: () => onPick(x) }, h("strong", {}, textOf(x))))));
// 고른 수어를 크게 보고 보내는 창. chain: 지금까지 주고받은 말
const confirmSign = (chain, x) => openSign(x, { about: false, act: (close) => [
  button([icon("send", { stroke: 2.2 }), btn("Y-09")], () => send([...chain, x], close), { kind: "primary", cls: "btn-big" }),
  x.video ? button(btn("Y-44"), () => { close(); go(`/talk/send/me?w=${numberOf(x)}`); }, { kind: "secondary" }) : null,
  h("p", { class: "muted small link-note" }, t("Y-12"), " ", h("button", { class: "link-btn", type: "button", onclick: () => copy([...chain, x], close) }, btn("Y-10")))].filter(Boolean) });

// 단어·문장 화면의 머리줄 [보내기]: 보고 있던 수어를 바로 친구에게
export const sendButton = (x) => h("button", { class: "btn btn-chip head-send", type: "button", "aria-label": btn("Y-09"), onclick: () => confirmSign([], x) }, icon("send", { stroke: 2.2 }), btn("Y-49"));

// ── 보낼 수어 고르기 ──
const memo = { query: "", kind: "word", word: 0, line: 0 };      // 보고 돌아와도 고르던 자리가 남게
let shown = "";                // 뜻을 본 링크(답을 고를 때 상대 말의 뜻을 같이 적을지)
export function renderSendPick(el, { query = {} } = {}) {
  const chain = query.to ? readChain(query.to) : [];
  if (!chain) { go("/talk/send"); return; }
  const last = chain[chain.length - 1];
  const groups = { word: [...wordGroups(), { name: t("S-22"), list: allWords() }, { name: t("Y-06"), list: NUMBERS }], line: lineGroups() };
  const body = h("div", { class: "pick-body" });
  const input = h("input", { type: "search", class: "search-input", placeholder: t("Y-07"), "aria-label": t("Y-07"), value: memo.query, maxlength: 60, oninput: () => { memo.query = input.value; draw(); } });
  // 단어는 글 알약(사전의 작은 그림은 손을 내린 첫 모습이라 서로 구별이 안 됨), 문장은 그림과 글
  const pill = (x) => h("li", {}, h("button", { class: "say-pill", type: "button", onclick: () => confirm(x) }, textOf(x)));
  const line = (x) => h("li", {}, h("button", { class: "word-row", type: "button", onclick: () => confirm(x) }, signThumb(x, "row-thumb"), h("span", { class: "real-text" }, x.text)));
  const list = (items) => { const words = items.filter((x) => !x.real), lines = items.filter((x) => x.real); return [words.length ? h("ul", { class: "say-row" }, words.map(pill)) : null, lines.length ? h("ul", { class: "word-list" }, lines.map(line)) : null].filter(Boolean); };
  const confirm = (x) => confirmSign(chain, x);

  function draw() {
    if (memo.query.trim()) {
      const found = lookFor(memo.query);
      body.replaceChildren(...(found.length ? list(found) : [h("p", { class: "muted" }, t("Y-08"))]));
      return;
    }
    const set = groups[memo.kind], at = Math.min(memo[memo.kind], set.length - 1);
    const kinds = h("div", { class: "seg", role: "group" }, [["word", "Y-13"], ["line", "S-16"]].map(([k, id]) => h("button", { type: "button", "aria-pressed": String(memo.kind === k), onclick: () => { memo.kind = k; draw(); } }, t(id))));
    const tabs = h("div", { class: "topic-tabs", role: "group" }, set.map((g, i) => h("button", { type: "button", "aria-pressed": String(i === at), onclick: () => { memo[memo.kind] = i; draw(); } }, g.name)));
    body.replaceChildren(h("section", { class: "suggest" }, h("h2", {}, t(last ? "Y-11" : "Y-14")), replyList(suggest(last, 4), confirm)), kinds, tabs, ...list(set[at].list));
    const on = tabs.querySelector('[aria-pressed="true"]');
    tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - 60;
  }
  draw();
  el.append(h("section", { class: "send-pick" },
    header(t(last ? "Y-15" : "Y-16"), { backTo: last ? `/say/${writeChain(chain)}` : "/talk/send" }),
    last ? h("button", { class: "came", type: "button", onclick: () => openSign(last) }, signThumb(last, "came-pic"), h("span", { class: "say them" }, shown === writeChain(chain) ? textOf(last) : t("Y-17"))) : null,
    h("label", { class: "search-field" }, icon("search", { stroke: 2.2 }), input), body,
    h("p", { class: "source" }, last ? [t("D-48"), h("br")] : null, t("C-27"))));
}

const here = () => new URL("./", location.href.split("#")[0]).href;
function sent(list, close) { const chain = writeChain(list); remember(chain); memo.query = ""; close && close(); if (location.hash !== `#/say/${chain}`) go(`/say/${chain}`); }
async function send(list, close) {
  const r = await sendLink({ title: t("C-01"), text: t(list.length > 1 ? "Y-19" : "Y-18"), url: chainUrl(list, here()) });
  if (r === "cancel") return;
  if (r === "none") { toast(t("Y-21")); return; }
  sent(list, close);
  if (r === "copied") toast(t("Y-20"));
}
async function copy(list, close) {
  if (!(await copyText(chainUrl(list, here())))) { toast(t("Y-21")); return; }
  sent(list, close);
  toast(t("Y-20"));
}

// ── 링크로 온 수어 ──
export function renderSay(el, { ids, query = {} }) {
  const chain = readChain(ids);
  if (!chain) {
    el.append(h("section", { class: "say-page fit" }, header(t("Y-01"), { backTo: "/home" }),
      h("div", { class: "say-none" }, icon("talk", { stroke: 1.6 }), h("p", {}, t("Y-22")), button(btn("Y-23"), () => go("/talk/send"), { kind: "primary" }))));
    return;
  }
  const key = writeChain(chain), last = chain[chain.length - 1];
  const mine = !query.see && sentList().includes(key);      // see: 보낸 사람이 '친구가 볼 화면'을 볼 때
  let open = mine || shown === key;
  const video = dictVideo(last, { source: h("p", { class: "source" }), label: t("L-10") });
  const src = video.querySelector(".source");
  const bubble = h("div", { class: `say ${mine ? "me" : "them tail"}`, "aria-live": "polite" });
  const replies = h("div", { class: "reply-zone" });
  const actions = h("div", { class: `bottom-actions sticky-actions ${mine ? "two" : ""}` }, mine
    ? [button(btn("Y-27"), () => send(chain), { kind: "secondary" }), button(btn("Y-28"), () => go("/talk/send/pick"), { kind: "primary", cls: "btn-big" })]
    : button([icon("hand", { stroke: 2.2 }), btn("D-28")], () => go(`/talk/send/pick?to=${key}`), { kind: "primary", cls: "btn-big" }));
  function draw() {
    src.replaceChildren(...sourceLine(last, { hideHeadword: !open }).childNodes);      // 뜻을 보기 전에는 출처 줄에도 표제어를 적지 않음
    const text = textOf(last), big = (x) => h("span", { class: `big ${x.length > 30 ? "long" : ""}` }, x);
    const lead = h("span", { class: "lead" }, t(chain.length > 1 ? "Y-25" : "Y-26"));
    bubble.replaceChildren(...(mine ? [big(text)] : open ? [lead, big(text)]
      : [lead, big(t("H-30")), h("button", { class: "see-btn", type: "button", onclick: () => { open = true; shown = key; draw(); } }, btn("V-05"))]));
    replies.hidden = mine || !open;
    if (!replies.hidden) replies.replaceChildren(h("h2", { class: "reply-title" }, t("Y-11")), replyList(suggest(last, 4), (x) => confirmSign(chain, x)), h("p", { class: "source" }, t("D-48")));
  }
  draw();
  const past = chain.slice(0, -1);
  el.append(h("section", { class: "say-page lab" },
    header(t(mine ? "Y-29" : "Y-30"), { onBack: () => back(mine ? "/talk" : "/home") }),
    past.length ? h("ol", { class: "say-past", "aria-label": t("Y-33") }, past.map((x, i) => h("li", {},      // 지금까지 주고받은 수어: 하늘색 = 상대, 연두 = 나
      h("button", { class: (sideOf(chain, i) === "me") !== mine ? "me" : "them", type: "button", onclick: () => openSign(x) }, icon("play"), h("span", {}, textOf(x)))))) : null,
    duo(video, [
      mine ? bubble : h("div", { class: "hero-talk" }, bubble),
      mine ? h("div", { class: "say-note" }, h("p", {}, t("Y-31")), h("button", { class: "link-btn", type: "button", onclick: () => go(`/say/${key}?see=1`) }, btn("Y-32"))) : replies,
      actions])));
  const strip = el.querySelector(".say-past");
  if (strip) strip.scrollLeft = strip.scrollWidth;
}
