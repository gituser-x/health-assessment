import { z } from "zod";

export const answers = z
  .object({
    goal: z.enum(["lose", "maintain", "gain"]),
    sex: z.enum(["female", "male"]),
    age: z.number().int().min(18).max(90),
    height: z.number().finite().min(120).max(230),
    weight: z.number().finite().min(35).max(250),
    targetWeight: z.number().finite().min(35).max(250),
    activity: z.enum(["low", "regular", "high"]),
  })
  .strict();
export const patch = answers
  .partial()
  .refine((value) => Object.keys(value).length > 0);
export type Answers = z.infer<typeof answers>;
export const steps = [
  ["goal"],
  ["sex"],
  ["age", "height", "weight"],
  ["targetWeight"],
  ["activity"],
] as const;
const goalDirection = { lose: -1, maintain: 0, gain: 1 };
export function checkTarget(data: Pick<Answers, "goal" | "weight" | "height" | "targetWeight">) {
  const delta = data.targetWeight - data.weight;
  if (Math.sign(delta) !== goalDirection[data.goal])
    throw new Error("目标体重应与所选目标一致；维持体重时请填写当前体重。");
  const targetBmi = data.targetWeight / (data.height / 100) ** 2;
  if (delta !== 0 && (targetBmi < 18.5 || targetBmi > 30))
    throw new Error(
      "此演示仅为目标 BMI 在 18.5 至 30 之间的体重变化生成预测。",
    );
}
export function assess(input: unknown, today = new Date()) {
  const data = answers.parse(input);
  checkTarget(data);
  const delta = data.targetWeight - data.weight;
  const direction = goalDirection[data.goal];
  const bmi = Math.round((data.weight / (data.height / 100) ** 2) * 10) / 10;
  const base =
    10 * data.weight +
    6.25 * data.height -
    5 * data.age +
    (data.sex === "male" ? 5 : -161);
  const kcal = Math.round(
    base * { low: 1.2, regular: 1.375, high: 1.55 }[data.activity] +
      direction * 200,
  );
  const targetDate = new Date(today.toISOString().slice(0, 10) + "T00:00:00Z");
  targetDate.setUTCDate(
    targetDate.getUTCDate() + Math.ceil(Math.abs(delta) * 14),
  );
  return { bmi, kcal, targetDate };
}
