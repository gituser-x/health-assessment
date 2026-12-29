import { test } from "node:test";
import { expect } from "@playwright/test";
import { assess, reportDetails } from "../src/lib/model";
import { sample } from "./fixture";
const day = new Date("2026-01-01T14:30:00Z");
test("维持目标单点、短期目标不出现重复日期", () => {
  const stable = reportDetails({...sample, goal:"maintain", targetWeight:80},day);
  expect(stable.milestones).toEqual([{day:0, date:"2026-01-01",weight:80}]);
  expect(stable.energy.adjustment).toBe(0);
  const smallGain=reportDetails({...sample, goal:"gain", targetWeight:80.05},day);
  expect(smallGain.milestones.map(m=>m.date)).toEqual(["2025-12-31","2026-01-01"]);
  expect(smallGain.milestones[1].weight).toBe(80.05);
});
test("固定输入与 UTC 日期", () => {
  expect(assess(sample, day)).toEqual({
    bmi: 24.7,
    kcal: 2248,
    targetDate: new Date("2026-03-12T00:00:00Z"),
  });
});
for (const key of ["height", "weight", "age", "targetWeight"]) {
  test("拒绝缺失、越界或类型非法的 " + key, () => {
    for (const value of [undefined, null, 0, -1, 9999, Infinity, NaN, "180"])
      expect(() => assess({ ...sample, [key]: value })).toThrow();
  });
}
for (const data of [
  { age: 30.5 },
  { goal: "gain" },
  { targetWeight: 80 },
  { targetWeight: 35 },
  { targetWeight: 251 },
]) {
  test("拒绝不合理目标或年龄 " + JSON.stringify(data), () =>
    expect(() => assess({ ...sample, ...data })).toThrow());
}
test("维持目标当天完成，增重日期向后推移", () => {
  expect(
    assess({ ...sample, goal: "maintain", targetWeight: 80 }, day)
      .targetDate.toISOString()
      .slice(0, 10),
  ).toBe("2026-01-01");
  expect(
    assess({ ...sample, goal: "gain", targetWeight: 81 }, day)
      .targetDate.toISOString()
      .slice(0, 10),
  ).toBe("2026-01-15");
});
