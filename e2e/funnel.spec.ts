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
  await expect(resumed.getByRole("status").filter({hasText:"已找回"})).toBeVisible();
  await resumed.getByRole("radio", { name: /男性/ }).check();
  const next = resumed.getByRole("button", { name: /保存并继续/ });
  await next.click();
  await resumed.getByLabel(/年龄/).fill("30");
  await resumed.getByLabel(/身高/).fill("180");
  await resumed.getByLabel(/当前体重/).fill("80");
  await next.click();
  await resumed.getByLabel(/目标体重/).fill("85");
  await next.click();
  await expect(resumed.getByRole("alert").filter({hasText:"目标体重应与所选目标一致"})).toBeVisible();
  await resumed.getByLabel(/目标体重/).fill("75");
  await next.click();
  await resumed.getByRole("radio", { name: /每周 2–3 次/ }).check();
  await resumed.route("**/api/result", route => route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"报告读取暂时失败"})}), {times:1});
  await resumed.getByRole("button", { name: /生成我的报告/ }).click();
  await resumed.getByRole("button", {name:"重新读取报告"}).click();
  await expect(resumed.getByText("24.7")).toBeVisible();
  await expect(resumed.getByRole("heading",{name:/免费版/})).toBeVisible();
  await expect(resumed.getByRole("heading",{name:"目标体重时间表"})).toHaveCount(0);
  await resumed.getByRole("button", { name: /查看解锁方式/ }).click();
  await resumed.getByRole("button", { name: /模拟支付并解锁/ }).click();
  await expect(resumed.getByText("2248 kcal")).toBeVisible();
  await expect(resumed.getByRole("heading",{name:"你的完整测评报告"})).toBeFocused();
  await expect(resumed.getByRole("heading",{name:"目标体重时间表"})).toBeVisible();
  await expect(resumed.getByRole("heading",{name:"摄入估算怎么算？"})).toBeVisible();
  await expect(resumed.getByRole("button",{name:/查看解锁方式/})).toHaveCount(0);
  await resumed.reload();
  await expect(resumed.getByRole("heading",{name:"你的完整测评报告"})).toBeVisible();
  await expect(resumed.getByText("2248 kcal")).toBeVisible();
});

test("桌面目标卡可用键盘选择，失败重试保留原选择", async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/");
  const goal = page.getByRole("radio", {name:/维持体重/});
  await goal.focus();
  await page.keyboard.press("Space");
  await expect(goal).toBeChecked();
  await page.route("**/api/assessment", route => route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"保存暂时失败"})}), {times:1});
  const next = page.getByRole("button",{name:/保存并继续/});
  await next.click();
  await expect(page.getByRole("alert").filter({hasText:"保存暂时失败"})).toBeVisible();
  await expect(goal).toBeChecked();
  await next.click();
  await expect(page.getByRole("heading",{name:/性别参数/})).toBeVisible();
});
