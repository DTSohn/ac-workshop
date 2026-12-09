/* =====================================================================
 * 설정 파일 — 운영자가 채우는 값은 이 파일에만 있다. (운영매뉴얼.md 참고)
 * 비밀 값(Claude API 키, 진행자 키)은 여기에 두지 않는다. Netlify 환경변수에만 있다.
 * ===================================================================== */

/* [1] Firebase 웹 앱 구성 (1~4차 워크숍과 같은 프로젝트 hrddoctor-3b438) */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCt3URNidjWu__vjeKGw98l8xkos2Bi94U",
  authDomain: "hrddoctor-3b438.firebaseapp.com",
  projectId: "hrddoctor-3b438",
  storageBucket: "hrddoctor-3b438.firebasestorage.app",
  messagingSenderId: "150003678563",
  appId: "1:150003678563:web:4e24c45379e931d33e2756"
};

/* [2] Netlify 사이트 주소. Claude 정리 함수(/api/structure)와 키 확인 함수(/api/health)가 여기에 있다.
 *     - Netlify 에서 열린 화면은 이 값을 쓰지 않고 자기 주소를 쓴다.
 *     - 깃허브 페이지·내 PC 에서 열린 화면은 이 주소로 호출한다. 비워 두면 Claude 정리 없이 화면만 동작한다.
 *     예: "https://ai-ws.netlify.app" (끝에 / 없이) */
window.NETLIFY_BASE = "https://ac-workshop.netlify.app";

/* [3] 워크숍 ID(데이터를 담는 서랍 이름). URL 에 ?w= 가 없을 때 쓴다.
 *     Netlify(정식)에서는 PROD, 그 밖(깃허브 페이지·내 PC)에서는 TEST 를 쓴다. */
window.WID_PROD = "ac1";
window.WID_TEST = "ac-test";

/* 정식 주소인지 판단: Netlify 의 사이트 주소(이름.netlify.app). 브랜치 미리보기 주소(브랜치--이름.netlify.app)는 테스트로 본다.
 * Netlify 에 자체 도메인을 붙였다면 PROD_HOSTS 에 그 주소를 적는다. 예: ["ws.example.kr"] */
window.PROD_HOSTS = [];
window.isProdHost = function () {
  var h = location.hostname;
  if (window.PROD_HOSTS.indexOf(h) >= 0) return true;
  return /\.netlify\.app$/.test(h) && h.indexOf("--") < 0;
};
window.defaultWid = function () { return window.isProdHost() ? window.WID_PROD : window.WID_TEST; };
