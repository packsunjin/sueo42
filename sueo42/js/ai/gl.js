// [그림판 확인] (12/25) MediaPipe 는 카메라 장면을 WebGL 로 읽는데, 일꾼(화면과 다른 스레드) 안에서 되는지를 브라우저 이름표만 보고 짐작한다.
// 아이폰에서는 그 짐작이 틀릴 때가 있다: 아이폰용 크롬은 되는데 안 된다고, 앱 안 브라우저(iOS 16)는 안 되는데 된다고 여긴다(그러면 손을 하나도 못 찾는다).
// → 아이폰·맥의 사파리 계열이면 직접 확인하고 그림판을 넘긴다. 일꾼에서 정말 안 되면 오류를 내고, 부른 쪽이 화면 스레드에서 돌린다. 다른 브라우저는 MediaPipe 가 하던 대로 둔다.
export const NO_GL = "일꾼에서 WebGL 을 못 씀";

let works = null;      // 일꾼마다 한 번만 확인

export function glCanvas() {
  const ua = navigator.userAgent;
  if (!/AppleWebKit/.test(ua) || /Chrome\//.test(ua)) return {};
  if (typeof document !== "undefined") return { canvas: document.createElement("canvas") };
  if (works === null) {
    const gl = typeof OffscreenCanvas !== "undefined" && new OffscreenCanvas(1, 1).getContext("webgl2");
    const done = gl && gl.getExtension("WEBGL_lose_context");      // 확인만 하고 바로 놓아줌(브라우저가 한꺼번에 여는 개수에 한도가 있음)
    if (done) done.loseContext();
    works = !!gl;
  }
  if (!works) throw new Error(NO_GL);
  return { canvas: new OffscreenCanvas(1, 1) };
}
