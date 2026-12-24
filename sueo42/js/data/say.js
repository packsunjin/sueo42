// [수어 보내기 — 링크] (12/24) 링크에는 국립국어원 한국수어사전의 번호만 차례로 들어간다: #/say/3331-7224 = '안녕하세요'에 '무엇'으로 답함.
// 서버가 없으니 주고받은 것은 모두 링크 안에 있고, 이름·적은 글은 담지 않는다. 앱에 있는 수어(단어·숫자·문장)가 아닌 번호가 하나라도 있으면 그 링크는 읽지 않는다.
// 한 번에 하나씩: 여러 영상을 이어 붙여 새 문장을 만들지 않는다. 화면 요소를 만지지 않아 시험(Node)에서도 그대로 쓴다.
import { allWords, filterWords } from "./words.js";
import { EXTRA, NUMBERS, REAL, WORD_TOPICS, SENTENCE_TOPICS, extraByName, extraOfTopic, realOfTopic, findSigns, isDialogue } from "./talk.js";
import { SCENES } from "./scenes.js";

export const MAX_TURNS = 12;            // 이보다 길어지면 앞에서부터 덜어 냄(링크가 너무 길어지지 않게)

// 사전 번호: 앱 단어 42개는 항목 페이지 주소에 들어 있고, 나머지는 id 가 곧 사전 번호. 네 목록의 번호는 겹치지 않는다(시험이 봄)
export const numberOf = (x) => (Number.isInteger(x.no) ? Number((/origin_no=(\d+)/.exec(x.page) || [])[1]) : x.id);
let table = null;
export function signOf(n) {
  const words = allWords();
  if (!table || table.count !== words.length) table = { count: words.length, map: new Map([...words, ...EXTRA, ...NUMBERS, ...REAL].map((x) => [numberOf(x), x])) };
  return table.map.get(Number(n)) || null;
}
export const textOf = (x) => x.text || x.name;

// "3331-7224" → [수어, 수어]. 하나라도 모르는 번호면 null(중간이 빠지면 누가 한 말인지 뒤바뀌어 보임)
export function readChain(s) {
  if (!/^\d{1,7}(-\d{1,7})*$/.test(String(s || ""))) return null;
  const list = String(s).split("-").slice(-MAX_TURNS).map(signOf);
  return list.every(Boolean) ? list : null;
}
export const writeChain = (list) => list.slice(-MAX_TURNS).map(numberOf).join("-");
// 친구에게 보내는 주소: say.html 은 대화창에 '수어로 말을 걸었어요' 카드가 보이게 하려고 따로 둔 작은 쪽(열면 바로 앱의 #/say/… 로 감)
export const chainUrl = (list, base) => new URL(`say.html#${writeChain(list)}`, base).href;
// 마지막 말을 한 쪽 = 상대. 뒤에서부터 번갈아 상대·나
export const sideOf = (list, i) => ((list.length - 1 - i) % 2 ? "me" : "them");

// ── 고르는 목록 ──
const byName = (name) => allWords().find((w) => w.name === name) || extraByName(name);
const OFTEN = { first: ["안녕하세요", "반갑다", "무엇", "보다", "괜찮다", "감사합니다"], reply: ["예", "아니다", "좋다", "괜찮다", "모르다", "감사합니다", "다시"] };
// 먼저 권하는 말(고르기 쉽게 앞에 놓을 뿐, 아래에 전부 있다): 문장이면 상황 대화에서 그 말에 쓰는 대답, 묻는 단어면 그 물음에 맞는 주제의 단어, 그다음 어디에나 쓰는 대답
const ASKED = { 언제: ["지금", "오늘", "내일", "저녁"], 어디: ["여기", "집", "학교", "식당"], 누구: ["나", "친구", "가족", "선생님"], 무엇: ["영화", "운동", "여행", "책"], 안녕하세요: ["안녕하세요", "반갑다", "이름"], 안녕: ["안녕", "반갑다"], 감사합니다: ["감사합니다", "괜찮다"] };
export function suggest(last, max = 6) {
  if (!last) return OFTEN.first.map(byName).filter(Boolean).slice(0, max);
  const fit = last.real ? SCENES.flatMap((s) => s.turns).filter((x) => x.real === last.id).flatMap((x) => x.replies.map((r) => r.word)) : ASKED[last.name] || [];
  return [...new Set([...fit, ...OFTEN.reply.filter((n) => n !== last.name)])].map(byName).filter(Boolean).slice(0, max);
}
// 묶음: 말(주제별 + 배우는 42개 + 숫자) / 문장(주제별, 두 사람 말이 함께 든 영상은 뺌)
const TOPIC_ORDER = ["대답", "인사", "묻는 말", "때", "마음과 몸", "함께", "가게", "길", "사람", "대화"];
export const wordGroups = () => [...TOPIC_ORDER.filter((x) => WORD_TOPICS.includes(x)), ...WORD_TOPICS.filter((x) => !TOPIC_ORDER.includes(x))].map((name) => ({ name, list: extraOfTopic(name) }));
export const lineGroups = () => SENTENCE_TOPICS.map((name) => ({ name, list: realOfTopic(name).filter((s) => !isDialogue(s)) }));

// 적은 말로 찾기: 글에 나온 말의 수어 → 이름·표제어가 맞는 말 → 그 글이 그대로 든 문장
export function lookFor(text, max = 24) {
  const q = String(text).trim(), flat = q.replace(/\s+/g, "");
  if (!flat) return [];
  const num = /^\d+$/.test(flat) ? NUMBERS.filter((n) => n.value === Number(flat)) : [];
  const lines = flat.length > 1 && !/^[ㄱ-ㅎ]+$/.test(flat) ? REAL.filter((s) => !isDialogue(s) && s.text.replace(/\s+/g, "").includes(flat)) : [];
  return [...new Set([...num, ...findSigns(q).map((f) => f.sign), ...filterWords(allWords(), q), ...filterWords(EXTRA, q), ...lines])].slice(0, max);
}
