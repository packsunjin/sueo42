// [효과음] 웹 오디오로 짧은 소리를 만들어 낸다(소리 파일·외부 자원 없음, 기본 꺼짐). 켜고 끄는 값은 이 기기 브라우저에만 저장.
// 쓰는 곳: 뜻 맞히기 답 고르기·한 판 끝, 축하 창. 직접 해보기·문장 만들기에는 판정처럼 들릴 수 있어 쓰지 않는다.
const KEY = "sueo42-sound";
let ctx = null;

export const soundOn = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const setSound = (on) => { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* 저장 안 됨: 이번 접속에서만 */ } };

function tone(freq, dur, at = 0, type = "sine", vol = 0.12) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = ctx || new AC();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
const play = (fn) => { if (!soundOn()) return; try { fn(); } catch { /* 소리 실패는 무시 */ } };

export const playRight = () => play(() => { tone(660, 0.16); tone(880, 0.22, 0.09); });
export const playSoft = () => play(() => tone(330, 0.22, 0, "triangle", 0.09));
let lastDone = 0;
// 한 판 끝 소리와 축하 창 소리가 연달아 겹치지 않게 1.5초 안에는 한 번만
export const playDone = () => play(() => {
  const now = Date.now(); if (now - lastDone < 1500) return; lastDone = now;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, i * 0.1, "triangle", 0.1)); });
