// 설정 확인과 진행자 키 확인. 진행자 화면이 열릴 때 주소의 key 값을 보내 맞는지 확인한다.
// 브라우저로 그냥 열면(GET) 설정 상태만 보여 준다. 키 값 자체는 어디에도 돌려주지 않는다.
//
// 환경변수(Netlify): PRESENTER_KEY, ANTHROPIC_API_KEY, (선택) ALLOWED_ORIGINS — 쉼표로 구분한 주소(깃허브 페이지 등)
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export default async (req) => {
  const origin = req.headers.get("origin") || "";
  const allowed = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  // 다른 주소(깃허브 페이지, 내 PC)에서 연 진행자 화면이 응답을 읽을 수 있게 한다
  if (origin && (allowed.includes(origin) || LOCAL.test(origin))) { headers["access-control-allow-origin"] = origin; headers["vary"] = "origin"; }

  let key = null;
  if (req.method === "POST") { try { key = JSON.parse(await req.text()).key; } catch { key = null; } }
  const expected = process.env.PRESENTER_KEY || "";
  return new Response(JSON.stringify({
    ok: true,
    service: "ac-workshop",
    hasApiKey: !!process.env.ANTHROPIC_API_KEY,
    hasPresenterKey: !!expected,
    keyOk: !!expected && typeof key === "string" && key === expected,
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    time: new Date().toISOString(),
  }), { status: 200, headers });
};

export const config = { path: "/api/health" };
