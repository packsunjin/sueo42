// [대화 예절] (12/22) 농인과 이야기할 때 지키면 좋은 것. 아래 자료를 읽고 짧게 다시 쓴 AI 도구 초안(원문을 옮기지 않음, 팀 확인 전). 카드마다 어느 자료에서 왔는지 적는다.
export const MANNER_SOURCES = {
  nikl: { name: "국립국어원 「수어 소개」", url: "https://www.korean.go.kr/front/page/pageView.do?page_id=P000300" },
  ansan: { name: "안산시농아인협회 「농인의 이해」", url: "https://ansandeaf.co.kr/language/deaf.php" },
  able: { name: "에이블뉴스 2021.9.28.", url: "https://www.ablenews.co.kr/news/articleView.html?idxno=95496" },
  yeonsu: { name: "연수구청 「청각장애인 에티켓」", url: "https://www.yeonsu.go.kr/welfare/user/disabled/etiquette/hearing.asp" },
};
export const MANNERS = [
  { icon: "hand", title: "부를 때는 손을 흔들어요", text: "보이는 곳에서 손을 흔들거나 어깨를 가볍게 두드려요.", src: "ansan" },
  { icon: "chat", title: "어떤 방법이 편한지 먼저 물어요", text: "수어, 글, 입 모양 중에 편한 방법은 사람마다 달라요.", src: "ansan" },
  { icon: "manner", title: "눈을 보고 이야기해요", text: "통역사가 옆에 있어도, 이야기하는 상대는 농인이에요.", src: "ansan" },
  { icon: "star", title: "얼굴이 잘 보이게 해요", text: "밝은 곳에서, 서로를 가리는 물건은 치우고 이야기해요.", src: "able" },
  { icon: "heart", title: "표정도 말이에요", text: "손동작이 같아도 표정에 따라 뜻이 달라져요.", src: "nikl" },
  { icon: "pen", title: "글은 짧고 쉽게 써요", text: "한국어가 외국어처럼 어려운 농인도 있어요.", src: "nikl" },
  { icon: "info", title: "입 모양만으로는 어려워요", text: "입 모양만 보고 말을 다 알아보기는 아주 어려워요.", src: "nikl" },
  { icon: "replay", title: "모르겠으면 다시 물어요", text: "알아들은 척하지 말고, 다시 해 달라고 말해요.", src: "yeonsu" },
  { icon: "people", title: "여럿이 있을 때도 같이 이야기해요", text: "청인끼리 소리로만 말하면 농인은 무슨 이야기인지 알 수 없어요.", src: "ansan" },
  { icon: "move", title: "가게에서는 직접 가서 알려요", text: "소리로 부르지 말고 가까이 가서 알려 주고, 금액은 적어서 보여 줘요.", src: "yeonsu" },
  { icon: "talk", title: "수어와 한국어는 다른 언어예요", text: "한국수어는 한국어와 문법이 달라요. 나라마다 수어도 달라요.", src: "nikl" },
  { icon: "check", title: "2월 3일은 한국수어의 날이에요", text: "6월 3일은 농아인의 날이에요.", src: "ansan" },
];
