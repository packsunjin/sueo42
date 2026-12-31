// [말로 쓰기] 말소리를 글로: 브라우저에 들어 있는 음성 인식을 그대로 쓴다(마주 보고 대화하기에서만).
// 크롬·사파리는 말소리를 브라우저 회사의 서버로 보내서 글로 바꾼다 → 처음 누를 때 그 사실을 알리고 허락을 받은 뒤에만 켠다(meet.js).
// 수어42 는 말소리를 받지도 저장하지도 않고, 바뀐 글만 화면에 보인다. 한 번 누르면 한 차례만 듣고 저절로 멈춘다.
import { CONFIG } from "../config.js";
import { inApp, phoneVoice } from "./native.js";

const Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition;
// (12/31) 설치한 앱에서는 쓰지 않는다: 마이크 권한을 아예 청하지 않으려고. 앱에서는 자판의 마이크를 알려 주는 안내(W-11)가 대신 나온다
export const canListen = () => !inApp && CONFIG.SPEECH_TO_TEXT && !!Rec();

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

// ── 소리로 읽기: 적은 글을 폰·컴퓨터에 든 한국어 목소리로 읽는다(글이 밖으로 나가지 않는 목소리만) ──
// onChange() 는 읽을 수 있게 됐거나 읽기가 시작·끝났을 때. 돌려주는 것: { can(), speaking(), say(글), stop(), close() }
export function createVoice(onChange) {
  const phone = phoneVoice(), synth = window.speechSynthesis;
  if (synth && !phone) {
    const ko = () => synth.getVoices().find((v) => /^ko/i.test(v.lang) && v.localService);
    if (synth.addEventListener) synth.addEventListener("voiceschanged", onChange);      // 목소리 목록은 늦게 오기도 함
    return {
      can: () => !!ko(),
      speaking: () => synth.speaking,
      say(text) {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = ko(); u.lang = "ko-KR";
        u.onstart = u.onend = u.onerror = onChange;
        synth.speak(u);
      },
      stop: () => synth.cancel(),
      close() { synth.cancel(); if (synth.removeEventListener) synth.removeEventListener("voiceschanged", onChange); },
    };
  }
  // 안드로이드 앱: 폰에 든 목소리 목록에서 고른다(정하지 않으면 인터넷 목소리가 걸릴 수 있음). 막 켰을 때는 목록이 비어 있기도 해서 몇 번 더 봄
  let at = -1, on = 0, closed = false;
  const look = async (left) => {
    const { voices } = await phone.getSupportedVoices().catch(() => ({ voices: [] }));
    if (closed) return;
    const ko = voices.map((v, i) => ({ ...v, i })).filter((v) => /^ko/i.test(v.lang) && v.localService);
    at = (ko.find((v) => /language$/i.test(v.voiceURI)) || ko[0] || { i: -1 }).i;
    if (at >= 0) onChange(); else if (left) setTimeout(look, 900, left - 1);
  };
  if (phone) look(3);
  const stop = () => { if (on) { on = 0; phone.stop().catch(() => {}); if (!closed) onChange(); } };
  return {
    can: () => at >= 0,
    speaking: () => !!on,
    say(text) {
      const mine = on = Date.now() + Math.random();
      const end = () => { if (on === mine) { on = 0; if (!closed) onChange(); } };
      phone.speak({ text, lang: "ko-KR", voice: at }).then(end, end);
      onChange();
    },
    stop,
    close() { closed = true; stop(); },
  };
}
