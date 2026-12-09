// Claude 정리 함수의 실제 호출 시험 — Netlify 에 올리기 전에 내 PC 에서 돌려 본다.
// Netlify 가 실행할 함수(netlify/functions/structure.mjs)를 그대로 부른다. 표본 의견(docs/sample.js, 지어낸 의견)을 넣고,
// 함수가 Firestore 의 workshops/ac-test/structured/{D|S__t1|Y} 에 쓴 결과를 다시 읽어 검사한 뒤 그 문서를 지운다.
//
// 실행 (PowerShell):
//   $env:ANTHROPIC_API_KEY = "sk-ant-..."      ← 키는 이 창에서만 쓰이고 파일에 남지 않는다
//   node tools/test_live.mjs                   ← 세 가지(D 난관, S 전략·지원방안, Y 청년코치) 모두
//   node tools/test_live.mjs D                 ← 하나만
// 비용: Claude 호출 1~3번(의견 16~26건씩).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const WID = "ac-test";
const PRESENTER = "local-test-" + Math.random().toString(36).slice(2, 10);

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY 가 없습니다. PowerShell 에서 먼저:  $env:ANTHROPIC_API_KEY = "sk-ant-..."');
  process.exit(2);
}
process.env.PRESENTER_KEY = PRESENTER;

// 화면이 쓰는 문구와 표본 의견을 그대로 읽는다(브라우저용 파일이라 window 를 흉내 낸다)
globalThis.window = {};
for (const f of ["content.js", "sample.js"]) new Function("window", readFileSync(path.join(here, "..", "docs", f), "utf8"))(globalThis.window);
const C = globalThis.window.CONTENT, SAMPLE = globalThis.window.SAMPLE;

const { default: handler } = await import("../netlify/functions/structure.mjs");
const { readDoc, writeDoc } = await import("../netlify/lib/firestore.mjs");

const byItem = (item) => SAMPLE.comments.filter((c) => c.item === item);
const topic = C.corners.D.exampleTopics[0];
const sTopicId = byItem("S").map((c) => c.meta.topic).filter((t) => t !== "other")[0];
const CASES = {
  D: () => ({ doc: "D", kind: "cluster", question: C.corners.D.question, min: C.corners.D.clusterMin, max: C.corners.D.clusterMax,
    comments: byItem("D").map((c) => ({ id: c.id, text: c.text })) }),
  S: () => ({ doc: "S__t1", kind: "cluster2", question: C.corners.S.question, topic: { name: topic.name, summary: topic.summary }, min: 1, max: 4,
    comments: byItem("S").filter((c) => c.meta.topic === sTopicId).map((c) => ({ id: c.id, text: c.text, kind: c.meta.kind })) }),
  Y: () => ({ doc: "Y", kind: "cluster", question: C.corners.Y.question, min: C.corners.Y.clusterMin, max: C.corners.Y.clusterMax,
    comments: byItem("Y").map((c) => ({ id: c.id, text: c.text })) }),
};

async function del(doc) {
  const u = `https://firestore.googleapis.com/v1/projects/${process.env.FIREBASE_PROJECT_ID || globalThis.window.FIREBASE_CONFIG?.projectId || "hrddoctor-3b438"}/databases/(default)/documents/workshops/${WID}/structured/${encodeURIComponent(doc)}?key=${process.env.FIREBASE_API_KEY || "AIzaSyCt3URNidjWu__vjeKGw98l8xkos2Bi94U"}`;
  const r = await fetch(u, { method: "DELETE" });
  return r.ok;
}

function show(groups, texts, label) {
  if (label) console.log("  [" + label + "]");
  for (const a of groups) {
    console.log(`  ■ ${a.name} (${a.ids.length}건)${a.summary ? " — " + a.summary : ""}`);
    for (const id of a.ids) console.log("      · " + (texts.get(id) || "?? " + id));
  }
}

let failed = 0;
const want = process.argv.slice(2).map((s) => s.toUpperCase()).filter((s) => CASES[s]);
for (const name of want.length ? want : Object.keys(CASES)) {
  const p = CASES[name]();
  const reqId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const n = p.comments.length;
  console.log(`\n=== ${name}: ${p.doc} · 의견 ${n}건 · ${p.kind} ===`);
  if (!n) { console.log("  표본 의견이 없어 건너뜀"); continue; }
  const texts = new Map(p.comments.map((c) => [c.id, c.text]));
  try {
    await writeDoc(WID, "structured", p.doc, { status: "pending", reqId, n });           // 진행자 화면이 하는 일
    const body = { key: PRESENTER, wid: WID, reqId, ...p, comments: p.comments.map((c, i) => ({ n: i + 1, id: c.id, text: c.text, kind: c.kind || "" })) };
    const t0 = Date.now();
    await handler(new Request("http://localhost/api/structure", { method: "POST", body: JSON.stringify(body) }));
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    const out = await readDoc(WID, "structured", p.doc);
    if (!out) throw new Error("결과 문서가 없습니다");
    console.log(`  상태 ${out.status} · ${sec}초 · 모델 ${out.model || "-"}`);
    if (out.status !== "done") { failed++; console.log("  오류: " + (out.message || "(메시지 없음)")); continue; }
    if (out.reqId !== reqId) { failed++; console.log("  reqId 가 다릅니다"); }
    const groups = p.kind === "cluster2" ? [...out.strategy, ...out.support] : out.areas;
    if (p.kind === "cluster2") { show(out.strategy, texts, "현장의 전략"); show(out.support, texts, "공단의 지원방안"); } else show(out.areas, texts);
    // 검사: 모든 의견이 정확히 한 번, 유형 수, 이름 길이
    const all = groups.flatMap((a) => a.ids), uniq = new Set(all);
    const missing = p.comments.filter((c) => !uniq.has(c.id)).length;
    const named = groups.filter((a) => a.name !== "기타");
    const notes = [];
    if (all.length !== uniq.size) notes.push("중복 배정 " + (all.length - uniq.size) + "건");
    if (missing) notes.push("빠진 의견 " + missing + "건");
    if (p.kind === "cluster" && (named.length < p.min || named.length > p.max)) notes.push(`유형 수 ${named.length}개(기대 ${p.min}~${p.max})`);
    const long = named.filter((a) => a.name.length > 15).map((a) => a.name);
    if (long.length) notes.push("15자를 넘는 이름: " + long.join(", "));
    const etc = groups.filter((a) => a.name === "기타").reduce((s, a) => s + a.ids.length, 0);
    console.log(`  검사: ${notes.length ? notes.join(" / ") : "이상 없음"} · 유형 ${named.length}개 · 기타 ${etc}건`);
    if (all.length !== uniq.size || missing) failed++;
  } catch (e) {
    failed++; console.log("  실패: " + (e && e.message || e));
  } finally {
    console.log("  시험 문서 삭제: " + ((await del(p.doc)) ? "완료" : "실패(Firebase 콘솔에서 workshops/ac-test/structured 를 확인)"));
  }
}
console.log(failed ? `\n실패 ${failed}건` : "\n모두 통과");
process.exit(failed ? 1 : 0);
