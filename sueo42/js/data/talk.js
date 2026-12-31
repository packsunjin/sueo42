// [대화 자료 읽기] talk-data.js(사전의 추가 단어·지문자·숫자·실제 문장)를 화면이 쓰는 모양(words.js 단어와 같은 이름의 칸)으로 바꾸고,
// 적은 글에서 수어 영상이 있는 말을 찾아 준다. 화면 요소를 만지지 않아 시험(Node)에서도 그대로 쓴다.
import * as D from "./talk-data.js";
import { allWords } from "./words.js";
import { nearest } from "./packed.js";

const PAGE = "https://sldict.korean.go.kr/front/sign/signContentsView.do?top_category=CTE&origin_no=";
const video = (v) => nearest(`${D.MEDIA}${v}_700X466.mp4`);
const photo = (p) => (p ? { photo: nearest(`${D.MEDIA}${p}_700X466.jpg`), small: nearest(`${D.MEDIA}${p}_215X161.jpg`) } : {});

export const WORD_TOPICS = D.WORD_TOPICS;
export const SENTENCE_TOPICS = D.SENTENCE_TOPICS;
export const EXTRA = D.WORDS.map((w) => ({ id: w.id, name: w.n, headword: w.h, handshape: w.s, video: video(w.v), page: PAGE + w.id, topic: w.t }));
// letter: 지문자·숫자 표시(사전 쪽에 '일상생활 수어' 같은 분류 이름이 없어 출처 줄이 다름)
// moving: 사진 한 장으로는 모양이 다 안 보이는 글자(ㄲ·ㅘ·ㅝ 등, 사전 설명에 '다음'·'옮긴다') → 영상으로 보여 주고 지문자 퀴즈에서는 뺌
export const LETTERS = D.LETTERS.map((l) => ({ letter: true, moving: /다음|옮긴다/.test(l.s), id: l.id, name: l.c, headword: l.c, handshape: l.s, video: video(l.v), page: PAGE + l.id, ...photo(l.p) }));
export const NUMBERS = D.NUMBERS.map((n) => ({ letter: true, id: n.id, value: n.k, name: String(n.k), headword: n.h, handshape: n.s, video: video(n.v), page: PAGE + n.id, ...photo(n.p) }));
// from: 그 문장이 용례로 실린 사전 항목의 첫 표제어(출처 줄에 적음)
export const REAL = D.SENTENCES.map((s) => ({ id: s.id, topic: s.t, text: s.x, name: s.x, headword: s.w, from: s.w.split(",")[0], video: video(s.v), page: PAGE + s.i, real: true }));

export const extraById = (id) => EXTRA.find((w) => w.id === Number(id));
export const extraByName = (name) => EXTRA.find((w) => w.name === name);
export const letterOf = (ch) => LETTERS.find((l) => l.name === ch);
export const realById = (id) => REAL.find((s) => s.id === Number(id));
export const realOfTopic = (t) => REAL.filter((s) => s.topic === t);
export const extraOfTopic = (t) => EXTRA.filter((w) => w.topic === t);
// 문장에 '가: … 나: …' 두 사람 말이 함께 든 영상인지(답이 이미 들어 있어 상황 대화의 상대 말로는 쓰지 않음)
export const isDialogue = (s) => /^가\s?:/.test(s.text);

// ── 적은 글에서 수어 영상이 있는 말 찾기(마주 보고 대화하기) ──
// 통역이 아니라 '이 말은 수어 영상이 있어요' 목록이다. 띄어쓰기로 나눈 한 덩어리가 ① 이름 + 조사 이거나 ② 아래에 적어 둔 모양일 때만 찾는다.
// '=말' 은 덩어리가 꼭 그 글자일 때만, 나머지는 덩어리가 그 글자로 시작할 때
const JOSA = "이|가|은|는|을|를|에|에서|서|에게|한테|께|으로|로|도|만|의|와|과|하고|이랑|랑|까지|부터|이요|요|이에요|예요|이세요|세요|입니다|입니까|인가요|이죠|죠|이야|야";
const FORMS = {
  안녕하세요: "안녕하 안녕히", 감사합니다: "감사 고마 고맙", 미안하다: "미안 죄송", 부탁: "부탁", 수고: "수고하 수고했", 축하: "축하", 만나다: "만나 만날 만난 만났 만납", 헤어지다: "헤어지 헤어져 헤어진",
  무엇: "무엇 뭐 뭘 =무슨", 누구: "누구 =누가", 어떻게: "어떻게 어떡", 얼마: "얼마 =몇", 질문: "질문", 이해: "이해", 설명: "설명", 연락: "연락", 예약: "예약", 계산: "계산", 포장: "포장", 할인: "할인", 메뉴: "메뉴",
  도착: "도착", 통역: "통역", 전화: "전화", 시작: "시작", 걱정: "걱정", 사랑: "사랑해 사랑합", 같이: "=같이 =함께", 잠깐: "잠깐 잠시", 약속: "약속",
  아니다: "아니요 아니에요 아닙니다 =아니다 =아뇨", 예: "=네 =예 =네네", 싫다: "싫", 어머니: "어머니 엄마", 아버지: "아버지 아빠",
  나: "저는 저도 저를 저한테 저에게 제가 =제 나는 =나도 나를 내가 저예요 저요", 당신: "당신", 말하다: "말하 말해 말씀", 배우다: "배우 배워 배웠 배운", 보여주다: "보여", 적다: "적어 =써 쓰세요 써서", 부르다: "불러 부르",
  대답: "대답", 먹다: "먹", 맛있다: "맛있", 맵다: "맵 매워 매운", 뜨겁다: "뜨거 뜨겁", 배고프다: "배고", 비싸다: "비싸 비싼 비쌉", 타다: "타세요 타요 탈게요 타면 탑니다", 내리다: "내려 내리 내릴",
  기쁘다: "기뻐 기쁘 기쁩", 슬프다: "슬퍼 슬프", 화나다: "화나 화났", 예쁘다: "예뻐 예쁘 예쁜", 멋지다: "멋져 멋지 멋있", 피곤: "피곤", 졸리다: "졸려 졸리", 답답하다: "답답", 아프다: "아파 아프 아픈 아픕",
  덥다: "더워 덥 더운", 위험: "위험", 조용하다: "조용", 시끄럽다: "시끄", 쉽다: "쉬워 쉽 쉬운", 어렵다: "어려 어렵", 바쁘다: "바빠 바쁘 바쁜", 주다: "줄게요 드릴",
  // 앱의 42개
  괜찮다: "괜찮", 좋다: "좋", 가다: "=가요 가세요 갈게요 갈래요 =가고 갑니다 갔어요 =가다 갈까요", 안되다: "안돼 안되 안됩 불가능", 보다: "보세요 봐요 =봐 볼게요 =보고 =보다", 힘들다: "힘들 힘든",
  알다: "알겠 알아 압니다 알았", 가능: "가능", 모르다: "모르 몰라 몰랐 모릅", 내키다: "싶어 싶은 싶습 원해 원하", 잘하다: "잘해 잘하 잘합", 어지럽다: "어지러 어지럽", 만족: "만족 충분", 반갑다: "반가 반갑 재미있 즐거 즐겁",
  신중: "조심 주의", 잃어버리다: "잃어버", 찾다: "찾", 사용: "사용", 없다: "없", 건너다: "건너 건널", 빨리: "빨리 얼른 =곧", 있다: "있", 지금: "지금", 다시: "다시 =또", 필요: "필요", 다르다: "달라 다르 다릅 =다른",
  따뜻하다: "따뜻", 기다리다: "기다 이따", 춥다: "추워 춥 추운", 사다: "살게요 사요 샀어요 구입 구매", 받다: "받", 급하다: "급해 급하 급한 급합", 천천히: "천천 느리",
  지하철: "지하철", 버스: "버스", 택시: "택시", 병원: "병원", 학교: "학교", 화장실: "화장실",
};
const RULES = Object.entries(FORMS).flatMap(([name, list]) => list.split(" ").map((p) => (p[0] === "=" ? { name, p: p.slice(1), exact: true } : { name, p })));
const ONE_LETTER_OK = new Set(["물", "집", "책", "약", "왜", "돈"]);   // 한 글자 이름은 다른 뜻으로 걸리기 쉬워 고른 것만

let table = null;
function nameTable() {
  const list = [...allWords(), ...EXTRA];
  if (!table || table.size !== list.length) {
    table = { size: list.length, byName: new Map(list.map((w) => [w.name, w])),
      nouns: list.filter((w) => !(w.name in FORMS) && (w.name.length > 1 || ONE_LETTER_OK.has(w.name))).map((w) => ({ w, re: new RegExp(`^${w.name}(${JOSA})?$`) })) };
  }
  return table;
}
// 칩에 적을 말: 사전 표제어 가운데 적은 글과 앞이 같은 말(예: '조심하세요' → 신중 항목의 '조심'), 없으면 앱에서 부르는 이름
function labelFor(w, token) {
  const parts = String(w.headword).split(",").map((x) => x.trim()).filter((x) => /^[가-힣 ]{2,}$/.test(x));
  const near = parts.filter((x) => token.startsWith(x.replace(/(하)?다$/, ""))).sort((a, b) => b.length - a.length)[0];
  return token.startsWith(w.name.replace(/(하)?다$/, "")) ? w.name : near || w.name;
}

// 돌려주는 값: 글에 나온 순서대로, 겹치지 않게 [{ sign: 단어, label }]. 못 찾은 말은 그냥 빠진다(지어내지 않음)
export function findSigns(text) {
  const { byName, nouns } = nameTable();
  const out = [];
  const tokens = String(text).normalize("NFC").replace(/안\s+(돼|되|됩)/g, "안$1").split(/[\s,.!?~·"'“”‘’()]+/).filter(Boolean);
  tokens.forEach((token, i) => {
    if (token === "약" && /^[\d한두세네몇]/.test(tokens[i + 1] || "")) return;   // '약 10분'의 약
    if (token === "얼마" && /^(전|뒤|후|안)/.test(tokens[i + 1] || "")) return;       // '얼마 전에'의 얼마(값을 묻는 말이 아님)
    if (token.startsWith("있") && /고$/.test(tokens[i - 1] || "")) return;             // '배우고 있어요'의 있어요
    const noun = nouns.filter((n) => n.re.test(token)).sort((a, b) => b.w.name.length - a.w.name.length)[0];
    let sign = noun && noun.w;
    if (!sign) {
      const rule = RULES.filter((r) => byName.has(r.name) && (r.exact ? token === r.p : token.startsWith(r.p))).sort((a, b) => b.p.length - a.p.length)[0];
      sign = rule && byName.get(rule.name);
    }
    if (sign && !out.some((o) => o.sign === sign)) out.push({ sign, label: labelFor(sign, token) });
  });
  return out;
}
// 이 말이 (한국어 뜻에) 나오는 수어 문장들. 처음 한 번만 만들고 들고 있다
let uses = null;
export function sentencesWith(w) {
  if (!uses || uses.size !== allWords().length) {
    const map = new Map();
    for (const s of REAL) for (const f of findSigns(s.text)) { if (!map.has(f.sign)) map.set(f.sign, []); map.get(f.sign).push(s); }
    uses = { size: allWords().length, map };
  }
  return uses.map.get(w) || [];
}
export const _forms = FORMS;   // 시험용
