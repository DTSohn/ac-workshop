// Claude 정리 호출 — Netlify 백그라운드 함수.
// 부른 쪽(진행자 화면)에는 바로 202 만 돌아가고, 결과는 이 함수가 Firestore workshops/{wid}/structured/{doc} 에 쓴다.
// 진행자 화면은 그 문서를 지켜보다가 그린다.
//
// 환경변수(Netlify): ANTHROPIC_API_KEY, PRESENTER_KEY, (선택) CLAUDE_MODEL, CLAUDE_EFFORT, FIREBASE_PROJECT_ID, FIREBASE_API_KEY
import Anthropic from "@anthropic-ai/sdk";
import { validate, numbered, checkCluster, checkCluster2, SYSTEM_CLUSTER, SYSTEM_CLUSTER2, SCHEMA_CLUSTER, SCHEMA_CLUSTER2, userContent } from "../lib/cluster.mjs";
import { readDoc, writeDoc } from "../lib/firestore.mjs";

export default async (req) => {
  let body;
  try { body = JSON.parse(await req.text()); } catch { return; }
  if (!process.env.PRESENTER_KEY || body.key !== process.env.PRESENTER_KEY) return;   // 진행자 키 확인
  const bad = validate(body);
  if (bad) { console.error("bad request:", bad); return; }

  const { wid, doc, reqId, kind } = body;
  const n = body.comments.length;
  // 그 사이에 더 새로운 요청이 나갔으면(진행자가 [다시 정리]를 누름) 이 요청의 결과는 쓰지 않는다
  const save = async (data) => {
    try {
      const cur = await readDoc(wid, "structured", doc);
      if (cur && cur.reqId && cur.reqId !== reqId) return;
      await writeDoc(wid, "structured", doc, { reqId, n, ...data });
    } catch (e) { console.error("firestore write failed:", e); }
  };

  // 오류가 나도 예외를 밖으로 던지지 않는다(Netlify 가 백그라운드 함수를 다시 실행해 Claude 를 또 부르지 않게)
  try {
    if (!process.env.ANTHROPIC_API_KEY) { await save({ status: "error", message: "Netlify 환경변수 ANTHROPIC_API_KEY 가 없습니다." }); return; }
    const client = new Anthropic();   // ANTHROPIC_API_KEY 를 환경변수에서 읽는다
    const list = numbered(body.comments);

    const msg = await client.beta.messages.create({
      model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",                                   // 모델이 응답을 거절하면 예비 모델이 이어받는다
      system: kind === "cluster2" ? SYSTEM_CLUSTER2 : SYSTEM_CLUSTER,
      messages: [{ role: "user", content: userContent(body, list) }],
      output_config: {
        effort: process.env.CLAUDE_EFFORT || "medium",
        format: { type: "json_schema", schema: kind === "cluster2" ? SCHEMA_CLUSTER2 : SCHEMA_CLUSTER },   // 정해진 JSON 모양으로만 출력
      },
    });

    if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
      await save({ status: "error", message: "모델이 결과를 끝까지 내지 못했습니다(" + msg.stop_reason + ")." });
      return;
    }
    const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const parsed = JSON.parse(text);
    const result = kind === "cluster2" ? checkCluster2(parsed, list) : checkCluster(parsed, list);
    await save({ status: "done", model: msg.model, ...result });
  } catch (e) {
    console.error("structure failed:", e);
    let message = String((e && e.message) || e).slice(0, 300);
    if (e instanceof Anthropic.AuthenticationError) message = "Claude API 키가 올바르지 않습니다(401).";
    else if (e instanceof Anthropic.RateLimitError) message = "Claude API 호출 한도에 걸렸습니다(429). 잠시 뒤 다시 정리해 주세요.";
    else if (e instanceof Anthropic.APIConnectionError) message = "Claude API 에 연결하지 못했습니다.";
    await save({ status: "error", message });
  }
};

export const config = { path: "/api/structure", background: true };
