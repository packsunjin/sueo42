// [앱에 담아 둔 사전 파일] 웹에서는 빈 목록이라 그림과 영상을 모두 사전 사이트(국립국어원)에서 바로 불러온다.
// 설치한 앱을 만들 때 native/scripts/make-www.mjs 가 media/sldict/ 에 담은 파일 이름을 아래 목록에 채워 넣는다(고치지 않은 같은 파일).
export const PACKED = new Set([]);

// 담아 둔 파일이면 앱 안의 주소, 아니면 받은 주소 그대로
export function nearest(url) {
  const name = String(url || "").split("/").pop();
  return PACKED.has(name) ? `media/sldict/${name}` : url;
}
