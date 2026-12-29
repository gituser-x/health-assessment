import { expect, test } from "@playwright/test";
test("手机宽度，关闭恢复，模拟支付，刷新后保留完整报告", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("radio", { name: /减轻体重/ }).check();
  await page.getByRole("button", { name: /保存并继续/ }).click();
  await expect(page.getByRole("heading", { name: /性别参数/ })).toBeVisible();
  await page.close();
  const resumed = await context.newPage();
  await resumed.goto("/");
  await resumed.getByRole("radio", { name: /男性/ }).check();
  const next = resumed.getByRole("button", { name: /保存并继续/ });
  await next.click();
  await resumed.getByLabel(/年龄/).fill("30");
  await resumed.getByLabel(/身高/).fill("180");
  await resumed.getByLabel(/当前体重/).fill("80");
  await next.click();
  await resumed.getByLabel(/目标体重/).fill("75");
  await next.click();
  await resumed.getByRole("radio", { name: /每周 2–3 次/ }).check();
  await resumed.getByRole("button", { name: /生成我的报告/ }).click();
  await expect(resumed.getByText("24.7")).toBeVisible();
  await resumed.getByRole("button", { name: /查看解锁方式/ }).click();
  await resumed.getByRole("button", { name: /模拟支付并解锁/ }).click();
  await expect(resumed.getByText("2248 kcal")).toBeVisible();
  await resumed.reload();
  await expect(resumed.getByText("2248 kcal")).toBeVisible();
});
