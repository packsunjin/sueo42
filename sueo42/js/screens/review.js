// [농인 의견 받기 #/review] (12/22) 발표에서 말한 다음 단계(농인에게 앱을 보여 드리고 의견을 받아 고치기)를 돕는 화면.
// 앱에 붙인 대답·자주 쓰는 말·대화 예절을 보며 [자연스러워요] / [고치면 좋겠어요] + 메모를 남기고, 글로 복사하거나 보낸다.
// 사람을 평가하는 곳이 아니라 앱의 말을 봐 주는 곳. 의견은 이 기기에만 저장하고 저절로 보내지 않는다.
import { h, localDate } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, go, icon, openModal, confirmModal, toast, signThumb } from "../ui.js";
import { allWords } from "../data/words.js";
import { extraByName } from "../data/talk.js";
import { reviewGroups, groupItems, cleanOpinions, reviewText } from "../data/review.js";
import { partnerLine, openLine, openSign } from "./scene.js";

const KEY = "sueo42-review-v1";
let opinions = null;
function load() {
  if (opinions) return opinions;
  try { opinions = cleanOpinions(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { opinions = {}; }
  return opinions;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(opinions)); } catch { /* 저장이 안 되면 이 화면에만 남음 */ } };
const groups = () => reviewGroups({ phrases: t("W-12"), manners: t("D-11") });
const wordOf = (name) => allWords().find((w) => w.name === name) || extraByName(name);
const doneOf = (g) => groupItems(g).filter((i) => opinions[i.key]).length;

export function renderReview(el, { query = {} } = {}) {
  load();
  const list = groups(), g = list.find((x) => x.id === query.g);
  if (g) return renderGroup(el, g, list);
  const total = list.reduce((n, x) => n + doneOf(x), 0);
  el.append(h("section", { class: "review" },
    header(t("O-01"), { backTo: "/records" }),
    h("p", {}, t("O-02")),
    h("ul", { class: "scene-grid" }, list.map((x) => { const k = doneOf(x), n = groupItems(x).length; return h("li", {},
      h("button", { class: "scene-row", type: "button", onclick: () => go(`/review?g=${x.id}`) },
        h("span", { class: "scene-row-icon", "aria-hidden": "true" }, icon(x.icon, { stroke: 2.2 })),
        h("span", { class: "scene-row-text" }, h("small", {}, t("O-03", { k, n })), h("strong", {}, x.title)))); })),
    h("div", { class: "btn-row review-acts" },
      button(btn("O-07"), () => send(false), { kind: "primary", disabled: !total }),
      navigator.share ? button(btn("O-08"), () => send(true), { kind: "secondary", disabled: !total }) : null),
    h("p", { class: "muted small" }, t("O-10")),
    total ? button(btn("O-11"), () => confirmModal(t("O-12"), btn("O-11"), btn("R-16"), () => { opinions = {}; save(); go("/review"); }), { kind: "danger" }) : null));
}

function renderGroup(el, g, list) {
  const next = list[list.indexOf(g) + 1];
  const count = h("span", { class: "review-count", "aria-live": "polite" });
  const drawCount = () => { count.textContent = t("O-03", { k: doneOf(g), n: groupItems(g).length }); };
  drawCount();
  el.append(h("section", { class: "review-one" },
    h("div", { class: "row-between" }, header(g.title, { onBack: () => go("/review") }), count),
    g.sub ? h("p", { class: "muted" }, g.sub) : null,
    g.parts.map((p) => {
      const line = p.turn && partnerLine(p.turn);
      return h("section", { class: "review-part" },
        p.lead ? h("p", { class: "scene-lead" }, p.lead) : null,
        line ? h("button", { class: "review-them", type: "button", onclick: () => openLine(line) }, signThumb(line.item, "review-thumb"), h("span", {}, h("small", {}, t("O-15")), h("strong", {}, line.text))) : null,
        h("ul", {}, p.items.map((i) => itemRow(i, drawCount))));
    }),
    g.sub ? h("p", { class: "source" }, t("C-19")) : null,
    h("div", { class: "bottom-actions sticky-actions" }, button(next ? [next.title, icon("arrow", { stroke: 2.4 })] : t("O-01"), () => go(next ? `/review?g=${next.id}` : "/review"), { kind: "secondary", cls: "btn-icon" }))));
}

function itemRow(i, changed) {
  const w = i.word && wordOf(i.word);
  const note = h("textarea", { class: "review-note", rows: 2, maxlength: 300, placeholder: t("O-06"), "aria-label": t("O-06"), oninput: () => { opinions[i.key] = { ok: false, note: note.value }; save(); } });
  const pick = (ok) => () => {
    const now = opinions[i.key];
    if (now && now.ok === ok) delete opinions[i.key]; else opinions[i.key] = ok ? { ok: true } : { ok: false, note: note.value };
    save(); draw(); changed();
    if (opinions[i.key] && !ok) note.focus();
  };
  const yes = button(btn("O-04"), pick(true), { kind: "chip" }), no = button(btn("O-05"), pick(false), { kind: "chip" });
  function draw() {
    const o = opinions[i.key];
    yes.setAttribute("aria-pressed", String(!!o && o.ok)); no.setAttribute("aria-pressed", String(!!o && !o.ok));
    note.hidden = !o || o.ok;
  }
  note.value = (opinions[i.key] && opinions[i.key].note) || "";
  draw();
  return h("li", { class: "review-item" },
    h("div", { class: "review-say" },
      w ? h("button", { class: "review-sign", type: "button", onclick: () => openSign(w) }, signThumb(w, "review-thumb"), h("small", {}, i.word)) : null,
      h("p", {}, i.text)),
    h("div", { class: "review-btns" }, yes, no), note);
}

async function send(share) {
  const text = reviewText(groups(), opinions, { title: t("O-01"), them: t("O-15"), me: t("O-16"), ok: btn("O-04"), fix: btn("O-05") }, localDate());
  if (share) { try { await navigator.share({ text }); } catch { /* 보내기 창을 닫음 */ } return; }
  try { await navigator.clipboard.writeText(text); toast(t("O-09")); }
  catch {
    const area = h("textarea", { class: "review-note", rows: 8, readonly: true, "aria-label": t("O-07") });
    area.value = text;
    const m = openModal(h("div", { class: "phrase-sheet" }, h("div", { class: "row-between" }, h("h2", {}, t("O-14")), button(btn("C-10"), () => m.close(), { kind: "chip" })), area), { sheet: true });
    area.select();
  }
}
