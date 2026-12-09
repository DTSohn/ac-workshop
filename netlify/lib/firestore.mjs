// Firestore REST 로 workshops/{wid}/{col}/{doc} 를 읽고 쓴다.
// 화면(브라우저)과 같은 공개 웹 구성을 쓰고, 규칙이 열려 있는 행사 기간에만 동작한다(로그인 없음).
// 웹 API 키는 비밀이 아니다(docs/config.js 에도 그대로 있다). 환경변수로 바꿀 수 있다.
const PROJECT = process.env.FIREBASE_PROJECT_ID || "hrddoctor-3b438";
const API_KEY = process.env.FIREBASE_API_KEY || "AIzaSyCt3URNidjWu__vjeKGw98l8xkos2Bi94U";

const url = (wid, col, doc) =>
  `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/workshops/${encodeURIComponent(wid)}/${col}/${encodeURIComponent(doc)}?key=${API_KEY}`;

function enc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
}
function dec(v) {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
  return null;
}

export async function readDoc(wid, col, doc) {
  const r = await fetch(url(wid, col, doc));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("firestore read " + r.status + ": " + (await r.text()).slice(0, 200));
  const j = await r.json();
  return Object.fromEntries(Object.entries(j.fields || {}).map(([k, x]) => [k, dec(x)]));
}

/* 문서를 통째로 바꿔 쓴다. at 은 쓰는 시각 */
export async function writeDoc(wid, col, doc, data) {
  const fields = Object.fromEntries(Object.entries({ ...data, at: new Date() }).map(([k, x]) => [k, enc(x)]));
  const r = await fetch(url(wid, col, doc), { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error("firestore write " + r.status + ": " + (await r.text()).slice(0, 200));
}
