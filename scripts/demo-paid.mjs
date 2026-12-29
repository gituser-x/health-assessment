const base = process.env.DEMO_URL || "http://127.0.0.1:3000";
const session = await fetch(base + "/api/session", { method: "POST" });
if (session.status !== 201) throw Error("无法创建演示会话");
const cookie = session.headers.get("set-cookie").split(";")[0];
async function call(path, method, data) {
  const res = await fetch(base + path, {
    method,
    headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) throw Error(path + " " + res.status);
  return res.json();
}
await call("/api/assessment", "PATCH", {
  goal: "lose",
  sex: "male",
  age: 30,
  height: 180,
  weight: 80,
  targetWeight: 75,
  activity: "regular",
});
await call("/api/assessment/submit", "POST");
console.log("免费结果", await call("/api/result", "GET"));
await call("/pay", "POST");
console.log("已支付结果", await call("/api/result", "GET"));
console.log("虚构数据演示凭据", cookie);
