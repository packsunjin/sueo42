// [말로 쓰기] 말소리를 글로: 브라우저에 들어 있는 음성 인식을 그대로 쓴다(마주 보고 대화하기에서만).
// 크롬·사파리는 말소리를 브라우저 회사의 서버로 보내서 글로 바꾼다 → 처음 누를 때 그 사실을 알리고 허락을 받은 뒤에만 켠다(meet.js).
// 수어42 는 말소리를 받지도 저장하지도 않고, 바뀐 글만 화면에 보인다. 한 번 누르면 한 차례만 듣고 저절로 멈춘다.
import { CONFIG } from "../config.js";

const Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => CONFIG.SPEECH_TO_TEXT && !!Rec();

const OK_KEY = "sueo42-speech-ok";
export const speechAllowed = () => { try { return localStorage.getItem(OK_KEY) === "1"; } catch { return false; } };
export const allowSpeech = () => { try { localStorage.setItem(OK_KEY, "1"); } catch { /* 저장이 안 되면 다음에 다시 물어봄 */ } };

// onText(글, 끝났는지): 듣는 동안 계속 불림 / onEnd(까닭): "" 저절로 끝, "blocked" 마이크 막힘, "fail" 글로 못 바꿈
// 돌려주는 함수: stop() = 다 말했음(들은 데까지 글로), stop(true) = 그만두기(화면을 나감·탭을 가림·다른 도구: 바로 마이크를 끄고 더 받지 않음)
export function listen({ onText, onEnd }) {
  let rec, why = "", over = false;
  const end = () => { if (!over) { over = true; onEnd(why); } };
  try {
    rec = new (Rec())();
    rec.lang = "ko-KR";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      if (over) return;
      const all = [...ev.results];
      onText(all.map((r) => r[0].transcript).join("").trim(), all.every((r) => r.isFinal));
    };
    rec.onerror = (ev) => { why = /not-allowed|service-not-allowed|audio-capture/.test(ev.error) ? "blocked" : /no-speech|aborted/.test(ev.error) ? "" : "fail"; };
    rec.onend = end;
    rec.start();
  } catch { why = "fail"; queueMicrotask(end); }
  return (drop) => {
    try { if (drop) rec.abort(); else rec.stop(); } catch { end(); }
    if (drop) end();
  };
}
