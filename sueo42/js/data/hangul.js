// [한글 풀기] 글자를 지문자 한 개씩으로 나눈다(예: 박 → ㅂ ㅏ ㄱ). 겹받침은 사전에 항목이 없어서 두 글자로 나눠 보여 준다(값 → ㄱ ㅏ ㅂ ㅅ).
const CHO = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"];
const JUNG = [..."ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"];
const JONG = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];
const SPLIT = { ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" };
const JAMO = new Set([...CHO, ...JUNG]);

// "박선" → [{ ch:"박", jamo:["ㅂ","ㅏ","ㄱ"], split:false }, …]. 한글이 아닌 글자(영어·숫자·빈칸)는 jamo 가 빈 배열
export function spell(text) {
  return [...String(text).normalize("NFC")].filter((ch) => !/\s/.test(ch)).map((ch) => {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c >= 0 && c < 11172) {
      const jong = JONG[c % 28];
      return { ch, jamo: [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], ...(SPLIT[jong] || jong)], split: jong in SPLIT };
    }
    if (ch in SPLIT) return { ch, jamo: [...SPLIT[ch]], split: true };
    return { ch, jamo: JAMO.has(ch) ? [ch] : [], split: false };
  });
}
