import { useEffect, useRef } from "react";
import type { FullReport } from "@/lib/model";

const activities = {low:"每周 0–1 次",regular:"每周 2–3 次",high:"每周 4 次及以上"};
const goals = {lose:"减轻体重",maintain:"维持体重",gain:"增加体重"};

export function FullReportView({report:r}:{report:FullReport}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const {profile:p,energy:e}=r;
  return <article className="full-report" aria-labelledby="full-title">
    <div className="report-cover">
      <span>✓ 完整版已解锁</span>
      <h1 id="full-title" ref={heading} tabIndex={-1}>你的完整测评报告</h1>
      <p>{goals[p.goal]} · {p.weight} kg → {p.targetWeight} kg</p>
    </div>
    <dl className="report-stats">
      <div><dt>每日能量摄入估算</dt><dd>{r.kcal} kcal</dd></div>
      <div><dt>{r.duration ? "预测目标日期" : "维持目标起始日"}</dt><dd><time>{r.targetDate}</time></dd></div>
      <div><dt>当前 BMI</dt><dd>{r.bmi.toFixed(1)}</dd></div>
    </dl>
    <div className="report-columns">
      <section><h2>{r.duration ? "目标体重时间表" : "你的维持目标"}</h2>
        <p>{r.duration ? `按每周 0.5 kg 的演示假设，预计跨度为 ${r.duration} 天。下列数字是模型推算值。` : "目标体重等于当前体重，模型使用维持能量估算。"}</p>
        <ol className="stages">{r.milestones.map(m=><li key={m.day}><span>{m.day===0 ? "起点" : m.day===r.duration ? "目标" : `第 ${m.day} 天`}</span><time>{m.date}</time><b>{m.weight} kg</b></li>)}</ol>
      </section>
      <section><h2>摄入估算怎么算？</h2><p>先估算静息能量，再按活动频率和体重目标调整。展示值取整。</p>
        <dl className="energy-lines"><div><dt>基础能量估算</dt><dd>{e.basal} kcal</dd></div><div><dt>活动系数</dt><dd>× {e.factor}</dd></div><div><dt>维持能量估算</dt><dd>{e.maintenance} kcal</dd></div><div><dt>目标调整</dt><dd>{e.adjustment>0?"+":""}{e.adjustment} kcal</dd></div></dl>
      </section>
    </div>
    <section className="profile-summary"><h2>本次测评档案</h2><p>{p.age} 岁 · {p.height} cm · {p.sex==="male"?"男性":"女性"}估算参数 · 运动{activities[p.activity]}</p><small>以上来自本次填写与固定模型，仅供了解估算方法。实际需求和体重变化因人而异。</small></section>
  </article>;
}
