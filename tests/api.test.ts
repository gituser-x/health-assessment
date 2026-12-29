import { test } from "node:test";
import { expect } from "@playwright/test";
import { sample } from "./fixture";
const url = process.env.TEST_URL;
async function session() {
  const res = await fetch(url + "/api/session", { method: "POST" });
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")!.split(";")[0];
}
async function call(
  cookie: string,
  path: string,
  method = "GET",
  body?: unknown,
) {
  return fetch(url + path, {
    method,
    headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
test("乱序、重复保存、并发修改并从相同 session 恢复", async () => {
  const c = await session(),
    path = "/api/assessment";
  for (const data of [{ age: 30 }, { age: 30 }])
    expect((await call(c, path, "PATCH", data)).status).toBe(200);
  expect((await (await call(c, path)).json()).step).toBe(0);
  const writes = await Promise.all(
    [{ goal: "lose" }, { sex: "male" }, { weight: 80 }, { height: 180 }].map(
      (v) => call(c, path, "PATCH", v),
    ),
  );
  expect(writes.map((r) => r.status)).toEqual([200, 200, 200, 200]);
  const saved = await (await call(c, path)).json();
  expect(saved).toMatchObject({
    step: 3,
    status: "draft",
    answers: { age: 30, goal: "lose", sex: "male", weight: 80, height: 180 },
  });
  expect((await call(c, "/api/assessment/submit", "POST")).status).toBe(422);
});
test("拒绝无会话访问、越界数字、未知字段、非法 JSON", async () => {
  const c = await session(),
    path = "/api/assessment";
  for (const endpoint of [path, "/api/result", "/pay"])
    expect(
      (await call("", endpoint, endpoint === "/pay" ? "POST" : "GET")).status,
    ).toBe(401);
  for (const data of [
    {},
    { age: "30" },
    { height: 0 },
    { age: 17 },
    { weight: -1 },
    { targetWeight: 1000 },
    { subscription_status: "active" },
    { weight: ["80"] },
    { id: 1 },
  ])
    expect((await call(c, path, "PATCH", data)).status).toBe(422);
  expect(
    (
      await fetch(url + path, {
        method: "PATCH",
        headers: { Cookie: c },
        body: "{",
      })
    ).status,
  ).toBe(400);
  expect((await call(c, "/pay", "POST")).status).toBe(409);
  expect((await call(c, "/api/result")).status).toBe(409);
  expect((await (await call(c, path)).json()).answers.age).toBeNull();
});
test("两个用户各自提交，支付前后严格检验响应字段与隔离", async () => {
  const [a, b] = await Promise.all([session(), session()]);
  for (const c of [a, b]) {
    expect((await call(c, "/api/assessment", "PATCH", sample)).ok).toBe(true);
    const submissions = await Promise.all(
      [1, 2].map(() => call(c, "/api/assessment/submit", "POST")),
    );
    expect(submissions.map((r) => r.status)).toEqual([200, 200]);
  }
  const result = async (c: string) => (await call(c, "/api/result")).json();
  const preview = await result(a);
  expect(Object.keys(preview).sort()).toEqual(["access", "bmi", "message"]);
  expect(preview.access).toBe("free");
  for (let i = 0; i < 2; i++)
    expect((await call(a, "/pay", "POST")).status).toBe(200);
  const full = await result(a);
  expect(full).toMatchObject({
    access: "active",
    bmi: 24.7,
    kcal: 2248,
    duration: 70,
    profile: sample,
    energy: {basal:1780, factor:1.375, maintenance:2448, adjustment:-200, kcal:2248},
    targetDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  });
  expect(full.milestones.map((point: {day:number}) => point.day)).toEqual([0,23,47,70]);
  expect(full.milestones.at(-1)).toEqual({day:70, weight:75, date:full.targetDate});
  expect(await result(b)).toEqual(preview);
  expect((await call(a, "/api/assessment", "PATCH", { age: 31 })).status).toBe(
    409,
  );
});
