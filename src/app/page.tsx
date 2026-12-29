"use client";
import { useEffect, useRef, useState } from "react";
import { checkTarget, steps, type Answers } from "@/lib/model";

type Key = keyof Answers;
type Draft = Partial<Record<Key, string | number | null>>;
type Report = {
  access: "free" | "active";
  bmi: number;
  kcal?: number;
  targetDate?: string;
};
const sections = ["设定目标", "计算参数", "身体数据", "目标体重", "活动习惯"];
const titles = [
  "你想怎样调整体重？",
  "选择估算公式的性别参数",
  "记录现在的身体数据",
  "你希望达到多少公斤？",
  "你通常多久运动一次？",
];
const hints = [
  "选择最贴近当下的目标，接下来的问题会围绕它展开。",
  "此参数仅用于基础能量估算。",
  "请按最近一次测量填写，身高以厘米、体重以公斤计。",
  "请结合上一步的体重，填写与目标方向一致的数值。",
  "按一般一周的运动情况选择即可。",
];
const choices: Partial<Record<Key, [string, string, string][]>> = {
  goal: [
    ["lose", "减轻体重", "朝更轻的目标前进"],
    ["maintain", "维持体重", "了解当前的能量需求"],
    ["gain", "增加体重", "规划稳步增重"],
  ],
  sex: [
    ["female", "女性", "女性估算参数"],
    ["male", "男性", "男性估算参数"],
  ],
  activity: [
    ["low", "每周 0–1 次", "平时以日常走动为主"],
    ["regular", "每周 2–3 次", "有规律的轻度运动"],
    ["high", "每周 4 次及以上", "经常安排运动时间"],
  ],
};
const numbers: Partial<Record<Key, [string, string, number, number]>> = {
  age: ["年龄", "岁", 18, 90],
  height: ["身高", "cm", 120, 230],
  weight: ["当前体重", "kg", 35, 250],
  targetWeight: ["目标体重", "kg", 35, 250],
};
async function api(path: string, method = "GET", data?: unknown) {
  const res = await fetch(path, {
    method,
    cache: "no-store",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "请求失败，请重试。");
  return body;
}
export default function Page() {
  const [step, setStep] = useState(0),
    [draft, setDraft] = useState<Draft>({}),
    [report, setReport] = useState<Report>();
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const booted = useRef(false),
    modal = useRef<HTMLDialogElement>(null);
  const [submitted, setSubmitted] = useState(false);
  const [resumeNotice, setResumeNotice] = useState("");
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "连接失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  async function init() {
    await api("/api/session", "POST");
    const saved = await api("/api/assessment");
    setDraft(saved.answers);
    if (saved.status === "draft" && saved.step > 0)
      setResumeNotice("已找回上次保存的答案，可继续填写。");
    setSubmitted(saved.status === "complete");
    setStep(Math.min(saved.step, steps.length - 1));
    if (saved.status === "complete") setReport(await api("/api/result"));
    setReady(true);
  }
  useEffect(() => {
    if (!booted.current) {
      booted.current = true;
      void run(init);
    }
  }, []);
  async function next() {
    if (submitted) {
      setReport(await api("/api/result"));
      return;
    }
    if (step === 3) {
      checkTarget({goal: draft.goal as Answers["goal"], weight: Number(draft.weight), height: Number(draft.height), targetWeight: Number(draft.targetWeight)});
    }
    const data = Object.fromEntries(
      steps[step].map((k) => [k, numbers[k] ? Number(draft[k]) : draft[k]]),
    );
    await api("/api/assessment", "PATCH", data);
    setResumeNotice("");
    if (step < steps.length - 1) {
      setStep(step + 1);
      return;
    }
    await api("/api/assessment/submit", "POST");
    setSubmitted(true);
    setReport(await api("/api/result"));
  }
  const index = report ? 5 : step + 1;
  return (
    <main>
      <header>
        <strong className="brand">
          <i aria-hidden="true">∿</i> 山序
        </strong>
        <span>个人健康测评</span>
      </header>
      <div className="sheet">
        <aside>
          <h1>
            从今天的身体，
            <br />
            看下一步。
          </h1>
          <p>
            五步了解 BMI、每日能量需求与目标日期。
          </p>
          <footer>匿名填写 · 每步确认后保存</footer>
        </aside>
        <section>
          <div className="progress">
            <b>{report ? "测评报告" : sections[step]}</b>
            <span>{String(index).padStart(2, "0")} / 05</span>
          </div>
          <div className="bars" role="progressbar" aria-label="测评进度" aria-valuenow={index} aria-valuemin={0} aria-valuemax={5}>
            {steps.map((_, i) => (
              <i key={i} className={i < index ? "on" : ""} />
            ))}
          </div>
          {!ready ? (
            <>
              <h2>正在读取你的进度…</h2>
              {error && <button onClick={() => run(init)}>重新连接</button>}
            </>
          ) : report ? (
            <>
              <h2>你的身体手记</h2>
              <p>{report.access === "active" ? "完整报告已解锁，稍后可在本浏览器查看。" : "你的基础结果已准备好。"} </p>
              <div className="metric">
                <small>身体质量指数 · BMI</small>
                <strong>{report.bmi.toFixed(1)}</strong>
              </div>
              {report.access === "free" ? (
                <>
                  <div className="preview"><h3>完整报告</h3>
                  <ul><li>每日能量摄入估算 <small>kcal / 天</small></li><li>目标体重预测日期 <small>按本次目标估算</small></li></ul></div>
                  <button onClick={() => modal.current?.showModal()}>
                    查看解锁方式 →
                  </button>
                </>
              ) : (
                <div className="details">
                  <p>
                    每日摄入估算 <b>{report.kcal} kcal</b>
                  </p>
                  <p>
                    预测目标日期 <b>{report.targetDate}</b>
                  </p>
                </div>
              )}
              <p className="note">
                模型演示，仅供了解估算方法。实际能量需求与体重变化因人而异。
              </p>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(next);
              }}
            >
              {resumeNotice && <p role="status" className="resume">{resumeNotice}</p>}
              <h2 id="question">{titles[step]}</h2>
              <p>{hints[step]}</p>
              {step === 3 && <p className="context">当前 {draft.weight} kg · 已选{choices.goal?.find(([key])=>key===draft.goal)?.[1]}</p>}
              <fieldset disabled={busy || submitted} aria-labelledby="question">
                {steps[step].map((k) =>
                  choices[k] ? (
                    <div className={k === "goal" ? "options goals" : "options"} key={k}>
                      {choices[k]!.map(([v, label, help]) => (
                        <label className="choice" key={v}>
                          <input
                            required
                            type="radio"
                            name={k}
                            value={v}
                            checked={draft[k] === v}
                            onChange={() => setDraft({ ...draft, [k]: v })}
                          />
                          {k === "goal" && <i className="direction" aria-hidden="true">{{lose:"↘",maintain:"→",gain:"↗"}[v]}</i>}
                          <span>
                            <b>{label}</b>
                            <small>{help}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <label className="numeric" key={k}>
                      {numbers[k]![0]} <small>({numbers[k]![1]})</small>
                      <input
                        type="number"
                        required
                        min={numbers[k]![2]}
                        max={numbers[k]![3]}
                        step={k === "age" ? 1 : "any"}
                        value={draft[k] ?? ""}
                        placeholder={numbers[k]![2] + "–" + numbers[k]![3]}
                        onChange={(e) =>
                          setDraft({ ...draft, [k]: e.target.value })
                        }
                      />
                    </label>
                  ),
                )}
              </fieldset>
              <nav>
                {step > 0 && (
                  <button
                    type="button"
                    className="back"
                    disabled={busy || submitted}
                    onClick={() => {
                      setError("");
                      setStep(step - 1);
                    }}
                  >
                    上一步
                  </button>
                )}
                <button disabled={busy}>
                  {busy
                    ? "正在保存…"
                    : submitted ? "重新读取报告" : step === 4
                      ? "生成我的报告 →"
                      : "保存并继续 →"}
                </button>
              </nav>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
          <dialog ref={modal} aria-labelledby="unlock-title">
            <h2 id="unlock-title">解锁完整测评</h2>
            <p>本次为模拟支付，无需付款或提供银行卡信息。</p>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("/pay", "POST");
                  setReport(await api("/api/result"));
                  modal.current?.close();
                })
              }
            >
              模拟支付并解锁
            </button>
            <button
              className="back"
              disabled={busy}
              onClick={() => modal.current?.close()}
            >
              返回报告
            </button>
            {error && <p role="alert">{error}</p>}
          </dialog>
        </section>
      </div>
    </main>
  );
}
