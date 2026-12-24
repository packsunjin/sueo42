// [보내기] 이 기기의 공유 창으로 링크나 그림 파일을 넘긴다(누구에게 보낼지는 그 창에서 사람이 고름). 공유 창이 없으면 주소를 복사한다.
// 수어42 에는 서버가 없어 누구에게 무엇을 보냈는지 알 수도 남길 수도 없다.
// 돌려주는 값: "sent" 공유 창에서 보냄 / "copied" 주소 복사함 / "cancel" 그만둠 / "none" 이 기기에서는 안 됨
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 앱 안 브라우저 등: 옛 방법으로 한 번 더 */ }
  const box = document.createElement("textarea");
  box.value = text; box.setAttribute("readonly", "");
  Object.assign(box.style, { position: "fixed", top: "0", opacity: "0" });
  document.body.append(box); box.select(); box.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* 복사도 막힘 */ }
  box.remove();
  return ok;
}

export async function sendLink({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return "sent"; } catch (e) { if (e && e.name === "AbortError") return "cancel"; }
  }
  return (await copyText(url)) ? "copied" : "none";
}

export const canSendFile = (file) => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch { return false; } };
// 그림 파일은 글 없이 파일만 넘긴다(글을 같이 넘기면 파일을 빼거나 따로 보내는 앱이 있음)
export async function sendFile(file) {
  if (!canSendFile(file)) return "none";
  try { await navigator.share({ files: [file] }); return "sent"; } catch (e) { return e && e.name === "AbortError" ? "cancel" : "none"; }
}
