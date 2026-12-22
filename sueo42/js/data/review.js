// [농인 의견 받기: 자료] (12/22) 앱에 붙인 말(상황 대화의 대답·자주 쓰는 말·대화 예절)을 의견 받을 묶음으로 바꾸고, 적은 의견을 글로 만든다. 화면 요소를 만지지 않는다.
// 의견 하나 = { ok: true } 또는 { ok: false, note: "…" }. 열쇠에는 대본 글자를 넣어서, 나중에 말을 고치면 옛 의견이 새 말에 붙지 않는다.
import { SCENES } from "./scenes.js";
import { PHRASES } from "./phrases.js";
import { MANNERS } from "./manners.js";
import { realById } from "./talk.js";

export function reviewGroups(titles) {
  return [
    ...SCENES.map((s) => ({ id: s.id, icon: s.icon, title: s.title, sub: s.role, parts: s.turns.map((turn) => ({
      turn, lead: turn.lead, them: turn.real ? realById(turn.real).text : turn.text,
      items: turn.replies.map((r) => ({ key: `${s.id}/${turn.id}/${r.word}/${r.text}`, word: r.word, text: r.text })) })) })),
    { id: "phrases", icon: "list", title: titles.phrases, parts: PHRASES.map((p) => ({ lead: p.topic, items: p.list.map((x) => ({ key: `phrases/${x}`, text: x })) })) },
    { id: "manners", icon: "manner", title: titles.manners, parts: [{ items: MANNERS.map((m) => ({ key: `manners/${m.title}/${m.text}`, text: `${m.title}. ${m.text}` })) }] },
  ];
}
export const groupItems = (g) => g.parts.flatMap((p) => p.items);

// 저장된 값 검사: 모양이 다르면 버린다(메모는 300자까지)
export function cleanOpinions(x) {
  const out = {};
  if (x && typeof x === "object" && !Array.isArray(x)) for (const [k, v] of Object.entries(x)) {
    if (!v || typeof v !== "object" || typeof v.ok !== "boolean") continue;
    Object.defineProperty(out, k, { value: v.ok ? { ok: true } : { ok: false, note: typeof v.note === "string" ? v.note.slice(0, 300) : "" }, enumerable: true, writable: true, configurable: true });
  }
  return out;
}

// 복사·보내기용 글. 의견이 있는 것만 적는다. L: 화면 문구(자연스러워요·고치면 좋겠어요·상대·대답)
export function reviewText(groups, opinions, L, date) {
  const lines = [`${L.title} (${date})`];
  for (const g of groups) {
    const rows = g.parts.flatMap((p) => p.items.filter((i) => opinions[i.key]).map((i) => {
      const o = opinions[i.key];
      return [p.them ? `${L.them}: ${p.them}` : p.lead || null, i.word ? `${L.me}: ${i.word} → ${i.text}` : i.text, (o.ok ? L.ok : L.fix) + (o.note ? `: ${o.note.replace(/\s+/g, " ").trim()}` : "")].filter(Boolean).join(" / ");
    }));
    if (rows.length) lines.push("", `[${g.title}]`, ...rows.map((r) => `- ${r}`));
  }
  return lines.join("\n");
}
