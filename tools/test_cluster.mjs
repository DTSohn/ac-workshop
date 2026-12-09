// 정리 호출 규칙의 검사(번호 검사·요청 검사). 실행: node tools/test_cluster.mjs
import assert from "node:assert/strict";
import { validate, numbered, checkCluster, checkCluster2, userContent, SCHEMA_CLUSTER, SCHEMA_CLUSTER2 } from "../netlify/lib/cluster.mjs";

const cs = [{ id: "a", text: "가" }, { id: "b", text: "나" }, { id: "c", text: "다" }, { id: "d", text: "라" }];
const list = numbered(cs);
// 없는 번호(9)는 버리고, 중복(1)은 한 번만, 빠진 의견(4)은 기타로
const r = checkCluster({ areas: [{ name: "유형 1", summary: "요약", ids: [1, 2, 9] }, { name: "유형 2", summary: "", ids: [1, 3] }, { name: "빈 유형", summary: "", ids: [] }] }, list);
assert.deepEqual(r.areas, [{ name: "유형 1", summary: "요약", ids: ["a", "b"] }, { name: "유형 2", summary: "", ids: ["c"] }, { name: "기타", summary: "", ids: ["d"] }]);
// 모델이 만든 '기타'와 빠진 의견은 하나의 기타로 합친다
const r2 = checkCluster({ areas: [{ name: "기타", summary: "x", ids: [2] }, { name: "유형", summary: "", ids: [1] }] }, list);
assert.deepEqual(r2.areas.map((a) => [a.name, a.ids]), [["유형", ["a"]], ["기타", ["b", "c", "d"]]]);
// 전략 의견을 지원방안 쪽에 넣은 번호는 버리고, 제 구분의 기타로 간다
const l2 = numbered([{ id: "s1", text: "전략1", kind: "strategy" }, { id: "s2", text: "전략2", kind: "strategy" }, { id: "p1", text: "지원1", kind: "support" }]);
const r3 = checkCluster2({ strategy: [{ name: "전략 유형", summary: "", ids: [1, 3] }], support: [{ name: "지원 유형", summary: "", ids: [2, 3] }] }, l2);
assert.deepEqual(r3.strategy.map((a) => [a.name, a.ids]), [["전략 유형", ["s1"]], ["기타", ["s2"]]]);
assert.deepEqual(r3.support.map((a) => [a.name, a.ids]), [["지원 유형", ["p1"]]]);
// 모델에 보내는 내용에 닉네임·문서 ID 가 없다
const body = { wid: "ac-test", doc: "D", reqId: "abc12345", kind: "cluster", question: "질문", min: 4, max: 6, comments: cs.map((c) => ({ ...c, nick: "홍길동" })) };
assert.equal(validate(body), null);
const sent = userContent(body, numbered(body.comments));
assert.ok(!sent.includes("홍길동") && !sent.includes('"id"'));
assert.deepEqual(JSON.parse(sent).comments[0], { n: 1, text: "가" });
// 잘못된 요청
assert.equal(validate({ ...body, doc: "../x" }), "doc");
assert.equal(validate({ ...body, wid: "a/b" }), "wid");
assert.equal(validate({ ...body, comments: [] }), "comments");
assert.equal(validate({ ...body, comments: [{ id: "a", text: "x".repeat(1001) }] }), "comment text");
assert.equal(validate({ ...body, doc: "S__t3", kind: "cluster2" }), null);
// 출력 모양: 모든 객체에 additionalProperties:false 와 required 가 있다
for (const s of [SCHEMA_CLUSTER, SCHEMA_CLUSTER2]) { assert.equal(s.additionalProperties, false); assert.ok(s.required.length); }
console.log("test_cluster: 모두 통과");
