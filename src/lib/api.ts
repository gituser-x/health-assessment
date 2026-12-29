import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { randomBytes, createHash } from "node:crypto";
import { answers, assess, patch, reportDetails, steps } from "./model";
const cache = globalThis as typeof globalThis & { strideDb?: PrismaClient };
const db = (cache.strideDb ??= new PrismaClient());
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
class Fault extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function endpoint(action: (req: NextRequest) => Promise<NextResponse>) {
  return async (req: NextRequest) => {
    try {
      const origin = req.headers.get("origin");
      if (
        req.method !== "GET" &&
        origin &&
        new URL(origin).host !== req.headers.get("host")
      )
        throw new Fault(403, "请求来源无效。");
      return await action(req);
    } catch (e) {
      if (e instanceof Fault) return json({ error: e.message }, e.status);
      console.error("API failure", e instanceof Error ? e.name : "unknown");
      return json({ error: "服务暂时不可用，请重试。" }, 500);
    }
  };
}
async function identity(req: NextRequest) {
  const token = req.cookies.get("sessionId")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return db.user.findUnique({
    where: { sessionHash: hash(token) },
    select: { id: true },
  });
}
async function user(req: NextRequest) {
  const u = await identity(req);
  if (!u) throw new Fault(401, "会话无效，请重新打开首页。");
  return u;
}
export const session = endpoint(async (req) => {
  if (await identity(req)) return json({ ready: true });
  const token = randomBytes(32).toString("hex");
  await db.user.create({
    data: {
      sessionHash: hash(token),
      assessment: { create: {} },
      subscription: { create: {} },
    },
  });
  const res = json({ ready: true }, 201);
  res.cookies.set("sessionId", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
});
export const progress = endpoint(async (req) => {
  const row = await db.assessment.findUniqueOrThrow({
    where: { userId: (await user(req)).id },
  });
  const data = Object.fromEntries(
    answers.keyof().options.map((k) => [k, row[k]]),
  );
  const missing = steps.findIndex((fields) =>
    fields.some((k) => data[k] == null),
  );
  return json({
    answers: data,
    step: missing < 0 ? steps.length : missing,
    status: row.status,
  });
});
export const save = endpoint(async (req) => {
  const { id } = await user(req);
  const body = await req.json().catch(() => {
    throw new Fault(400, "请输入有效 JSON。");
  });
  const parsed = patch.safeParse(body);
  if (!parsed.success) throw new Fault(422, "字段、类型或数值范围无效。");
  const row = await db.assessment.updateMany({
    where: { userId: id, status: "draft" },
    data: parsed.data,
  });
  if (!row.count) throw new Fault(409, "测评已提交。");
  return json({ saved: true });
});
export const submit = endpoint(async (req) => {
  const { id } = await user(req);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Assessment" WHERE "userId" = ${id}::uuid FOR UPDATE`;
    const row = await tx.assessment.findUniqueOrThrow({
      where: { userId: id },
    });
    if (row.status === "complete") return;
    const input = Object.fromEntries(
      answers.keyof().options.map((k) => [k, row[k]]),
    );
    if (!answers.safeParse(input).success)
      throw new Fault(422, "请先完成全部问题。");
    let result;
    try {
      result = assess(input);
    } catch (e) {
      throw new Fault(422, (e as Error).message);
    }
    await tx.assessment.update({
      where: { id: row.id },
      data: { status: "complete", result: { create: result } },
    });
  });
  return json({ status: "complete" });
});
export const report = endpoint(async (req) => {
  const id = (await user(req)).id;
  const record = await db.user.findUniqueOrThrow({
    where: { id },
    include: { assessment: { include: { result: true } }, subscription: true },
  });
  const r = record.assessment?.result;
  if (!r) throw new Fault(409, "请先完成测评。");
  if (record.subscription?.status !== "active")
    return json({
      access: "free",
      bmi: r.bmi,
      message: "解锁摄入估算与目标日期",
    });
  const assessment = record.assessment!;
  const profile = answers.parse(Object.fromEntries(answers.keyof().options.map(k => [k,assessment[k]])));
  return json({
    ...reportDetails(profile, r.targetDate),
    access: "active",
    bmi: r.bmi,
    kcal: r.kcal,
    targetDate: r.targetDate.toISOString().slice(0, 10),
  });
});
export const pay = endpoint(async (req) => {
  const id = (await user(req)).id;
  const row = await db.assessment.findUniqueOrThrow({ where: { userId: id } });
  if (row.status !== "complete") throw new Fault(409, "请先完成测评。");
  await db.subscription.updateMany({
    where: { userId: id, status: "free" },
    data: { status: "active", activatedAt: new Date() },
  });
  return json({ subscription_status: "active" });
});
