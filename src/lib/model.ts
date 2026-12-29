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
function energyEstimate(data: Answers) {
  const base =
    10 * data.weight +
    6.25 * data.height -
    5 * data.age +
    (data.sex === "male" ? 5 : -161);
  const factor = { low: 1.2, regular: 1.375, high: 1.55 }[data.activity];
  const adjustment = goalDirection[data.goal] * 200;
  return { basal: Math.round(base), factor, maintenance: Math.round(base * factor), adjustment, kcal: Math.round(base * factor + adjustment) };
}
export function assess(input: unknown, today = new Date()) {
  const data = answers.parse(input);
  checkTarget(data);
  const delta = data.targetWeight - data.weight;
  const bmi = Math.round((data.weight / (data.height / 100) ** 2) * 10) / 10;
  const { kcal } = energyEstimate(data);
  const targetDate = new Date(today.toISOString().slice(0, 10) + "T00:00:00Z");
  targetDate.setUTCDate(
    targetDate.getUTCDate() + Math.ceil(Math.abs(delta) * 14),
  );
  return { bmi, kcal, targetDate };
}

export function reportDetails(data: Answers, targetDate: Date) {
  const duration = Math.ceil(Math.abs(data.targetWeight - data.weight) * 14);
  const days = [...new Set([0, Math.round(duration / 3), Math.round(duration * 2 / 3), duration])];
  const milestones = days.map(day => {
    const date = new Date(targetDate);
    date.setUTCDate(date.getUTCDate() - duration + day);
    const estimate = data.weight + (data.targetWeight - data.weight) * (duration ? day / duration : 0);
    const weight = day === duration ? data.targetWeight : day === 0 ? data.weight : Math.round(estimate * 10) / 10;
    return {day, date:date.toISOString().slice(0,10), weight};
  });
  return {profile:data, energy:energyEstimate(data), duration, milestones};
}
export type FullReport = ReturnType<typeof reportDetails> & {
  access:"active"; bmi:number; kcal:number; targetDate:string;
};
