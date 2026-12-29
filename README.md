# 山序 · 身体测评

[![自动化测试](https://github.com/gituser-x/health-assessment/actions/workflows/test.yml/badge.svg)](https://github.com/gituser-x/health-assessment/actions/workflows/test.yml)

## 评审入口

- [打开山序测评](http://47.86.208.87:8084/) · [查看源码](https://github.com/gituser-x/health-assessment)
- 从无痕窗口开始，可依次体验分步填写、关闭后恢复、免费结果和模拟支付。
- 线上已支付 sessionId（仅含虚构样本）：`da30f96b7472e053369635e2b4981182c71ce210c99da80d462640d4a850843d`。在 PowerShell 中可以直接读取会员响应：

```powershell
curl.exe -fsS -b "sessionId=da30f96b7472e053369635e2b4981182c71ce210c99da80d462640d4a850843d" http://47.86.208.87:8084/api/result
```

### 对照题目验收

|原题要求|实现及验收位置|
|---|---|
|体验竞品，设计可完成的 funnel|[参考入口](https://betterme-pilates.com/first-page-brand-palette?flow=2117) 首屏使用直接选择年龄的入口。山序以三张目标卡开始，按五步收集七项数据；桌面支持键盘选择，手机单列布局；进度、保存状态和解锁内容可见。|
|逐步保存、匿名会话、恢复|GET/PATCH /api/assessment 和 HttpOnly Cookie；关闭标签页再进入的浏览器测试。|
|服务端计算并持久化|提交事务内校验并写入 Result；固定 UTC 输入复算三项指标。|
|订阅鉴权、差异化响应、模拟回调|检查免费响应的完整字段集合；同一会话 POST /pay 后重新读取；另一用户仍为免费。|
|异常与并发、一键测试|npm test 启动隔离 PostgreSQL；含乱序、重复、并发写入、非法值、越界、提交竞争和刷新。|
|Node.js、TypeScript、数据库、前端|Next.js App Router + Prisma + PostgreSQL；迁移随仓库交付。|
|公网链接、GitHub、已付费凭据、回放|本节提供线上入口和付费样本；下方 API 文档给出从空会话到支付的完整 cURL。|
|Schema 图、CI、AI 复盘|实体关系图、工作流状态以及设计取舍均在本页。|

桌面测试还会让一次保存失败，再检验原选择和重试；手机测试会输入冲突目标体重并就地修正，随后模拟提交成功但读取结果失败，验证只重读报告即可继续付款。移动端的错误恢复与桌面键盘流程覆盖在 `e2e/funnel.spec.ts`。

用五步填写生成一份匿名测评。关闭页面后可继续，同一会话可以模拟支付解锁完整报告。此版本以成年人和虚构数据做工程演示。

## 本机验收入口

- 应用地址为 http://127.0.0.1:3000 。使用新浏览器会话可从零体验。Cookie 有效期为 30 天，清除 Cookie 或更换浏览器会获得独立身份。
- 一组可复现的数据为减重、男性、30 岁、180 cm、80 kg、目标 75 kg、每周 2–3 次运动。免费报告显示 BMI 24.7；支付后显示每日 2248 kcal 和提交当日往后 70 天的日期。
- 下列 session 仅用于本次本机数据库的虚构样本。在 PowerShell 中可直接读取其完整报告：

```powershell
curl.exe -s -b "sessionId=b4dbc2ef1b5053a1a5f8baaa2beaefd4e78794fea4734466a4ee056c35dfd7c8" http://127.0.0.1:3000/api/result
```

## 启动

环境为 Node.js 22、npm、PostgreSQL。Windows 本机实测 Node.js 22.11、PostgreSQL 18 和 Microsoft Edge。仓库提供 PostgreSQL 本地启动脚本；已有 PostgreSQL 时也可直接配置单独的空数据库。

```powershell
npm ci
Copy-Item .env.example .env
npm run db:local
```

保持数据库终端运行。在项目目录另开终端：

```powershell
npm run db:migrate
npm run dev
```

打开 http://localhost:3000 。使用生产模式时，依次执行 `npm run build`、`npm run start -- -H 127.0.0.1`。同一次验收保持主机名一致，localhost 和 127.0.0.1 拥有各自的 Cookie。Linux/macOS 用 `cp .env.example .env`。本地数据库只监听 127.0.0.1:55432，数据保存在被 Git 忽略的 `.local-db/data`。Windows 启动脚本使用目录短路径，避免 PostgreSQL 初始化时错误解码中文。使用外部 PostgreSQL 时，跳过 db:local，在 .env 设置对应 DATABASE_URL 后迁移。

## API

同源 Cookie 名为 sessionId，服务端保存其 SHA-256 摘要。除创建会话外，各接口均从 Cookie 识别用户。响应为 JSON，禁止共享缓存。生产环境在 HTTPS 入口配置 `COOKIE_SECURE=true`，代理应保留外部 Host。

| 方法和路径                  | 请求                           | 成功响应                                                                               |
| --------------------------- | ------------------------------ | -------------------------------------------------------------------------------------- |
| POST /api/session           | 无                             | 新会话 201，并设置 HttpOnly、SameSite=Lax Cookie；已有身份 200，返回 ready             |
| GET /api/assessment         | 无                             | answers、从 0 开始的 step 和 status；step 为 5 表示字段均已填写，status 区分是否已提交 |
| PATCH /api/assessment       | 一个或多个答案字段的 JSON 对象 | 200，saved 为 true；仅更新传入字段                                                     |
| POST /api/assessment/submit | 无                             | 200，status 为 complete；重复提交返回相同状态                                          |
| GET /api/result             | 无                             | 免费返回 access、bmi、message。会员返回 access、bmi、kcal、targetDate、duration、energy、milestones 和 profile。 |
| POST /pay                   | 无                             | 200，subscription_status 为 active；重复回调保持已激活                                 |

PATCH 接受 goal（lose、maintain、gain）、sex（female、male）、age（18–90 的整数）、height（120–230 cm）、weight 和 targetWeight（35–250 kg）、activity（low、regular、high）。数值以 JSON number 传输。每个步骤独立保存；只在最终提交时要求全部字段并验证目标方向。失败响应为 `{"error":"说明"}`：400 表示 JSON 无效，401 表示缺失或无效会话，403 表示写入来源不符，409 表示状态不允许操作，422 表示数据校验失败。

### 从免费到付费的可重放示例

以下命令适用于 Bash 或 Git Bash。部署后将 BASE 改为线上地址即可。使用临时 Cookie 文件可避免污染浏览器的体验进度。

```bash
BASE=http://127.0.0.1:3000
JAR=$(mktemp)
curl -fsS -c "$JAR" -X POST "$BASE/api/session"
curl -fsS -b "$JAR" -X PATCH "$BASE/api/assessment" -H 'Content-Type: application/json' \
  -d '{"goal":"lose","sex":"male","age":30,"height":180,"weight":80,"targetWeight":75,"activity":"regular"}'
curl -fsS -b "$JAR" -X POST "$BASE/api/assessment/submit"
curl -fsS -b "$JAR" "$BASE/api/result"
curl -fsS -b "$JAR" -X POST "$BASE/pay"
curl -fsS -b "$JAR" "$BASE/api/result"
```

跨平台也可运行 `npm run demo:paid`。该脚本通过真实 HTTP API 新建虚构样本、分别打印两次结果和已支付 sessionId。可通过环境变量 DEMO_URL 指定部署地址。

## 数据模型和一致性

```mermaid
erDiagram
    User ||--|| Assessment : fills
    Assessment ||--o| Result : generates
    User ||--|| Subscription : holds
    User {
        uuid id PK
        string sessionHash UK
    }
    Assessment {
        uuid id PK
        uuid userId FK,UK
        enum status
        datetime updatedAt
    }
    Result {
        uuid assessmentId PK,FK
        float bmi
        int kcal
        date targetDate
    }
    Subscription {
        uuid userId PK,FK
        enum status
        datetime activatedAt
    }
```

创建用户时原子创建草稿和免费订阅。当前产品每个身份完成一份测评，userId 唯一约束落实这一范围。草稿字段允许 NULL，进度由首个不完整步骤推导。PATCH 仅更新对应列，同列并发取后一次成功更新，不同列互不覆盖。提交事务锁定测评行、验证持久化快照、写入唯一结果并标记完成。PATCH 的写入条件包含 draft，因此并发提交完成后无法改写原始答案。模拟支付只将 free 更新为 active，重放保持原激活时间。

### 演示算法

BMI 为体重 kg 除以身高 m 的平方，保留一位小数。基础能量采用 10 × 体重 + 6.25 × 身高 cm − 5 × 年龄，再按参数加 5 或减 161。活动系数依次为 1.2、1.375、1.55；按减重、维持、增重分别调整 −200、0、+200 kcal 后取整。演示日期按每周 0.5 kg 的固定变化速度估算，以 UTC 日历日向上取整。维持体重返回提交当天。变化目标限定目标 BMI 在 18.5–30；这些范围是本演示的适用条件。结果不用于制定医疗或膳食方案。

## 测试

安装依赖后执行 **`npm test`**。Windows 使用本机 Edge；其他系统先执行一次 `npx playwright install --with-deps chromium`。测试从头创建独立 PostgreSQL 集群、迁移、构建应用、启动生产服务器并清理本次测试集群。预留端口 55433 和 3401。测试会重新生成 .next，宜在启动演示服务器前运行。

| 覆盖                                                                            | 为什么验证                                                     |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 固定输入与固定 UTC 日期，缺字段、错误类型、非有限数、极端值、目标方向和目标 BMI | 确保计算结果可以独立复算，非法输入不会生成报告                 |
| 真实 HTTP 和数据库中的乱序、重复、并发分步保存，进度恢复、不完整提交            | 检查刷新时数据来自持久层，两个同时写入的不同字段均被保留       |
| 非法 JSON、伪造字段、无会话调用、提前支付、提交后改写                           | 确保服务端独立执行校验和状态约束                               |
| 并发提交、重复支付，以及两个用户的付费权限隔离                                  | 验证状态可重放，免费响应只含允许字段，另一个用户不会被一并解锁 |
| Playwright 移动端宽度下填写、关闭标签页、恢复、付款、刷新                       | 验证用户入口和真实响应能组成完整闭环                           |

GitHub Actions 配置在 .github/workflows/test.yml，每次 push 或 pull request 都会运行。可从页首状态徽章进入对应运行日志。未覆盖真实扣费、退款与续期（题目为模拟支付）、临床预测精度（演示公式）、大规模压测及跨浏览器矩阵（两天范围优先验证核心一致性和权限）。

## AI 协作复盘

AI 根据流程起草四张表的关系、Prisma Schema、迁移、事务处理、虚构测评数据和自动化测试。固定样本给出了可手算的 BMI 和热量断言；并发测试通过独立 HTTP 请求核对最终保存的字段；浏览器脚本复现关闭后恢复和付费解锁。面试时可沿 tests/api.test.ts 和 e2e/funnel.spec.ts 对照实现逐步演示。

一次实际修正发生在本地 PostgreSQL 初始化。最初直接使用项目绝对路径，initdb 在中文目录的 Windows 环境中报告 UTF-8 编码错误。项目保留在原目录，脚本改用 Windows 提供的短路径，随后重新初始化、运行迁移并完成端到端测试。数据库引擎实际运行，测试可以检出事务或查询行为的问题。

## 线上交付

云端使用独立的 Docker Compose 项目，应用映射到主机 8084，PostgreSQL 只在项目网络内可达，数据由命名卷保存。部署时在目标目录的 .env 中设置随机生成的 POSTGRES_PASSWORD（十六进制字符串），执行 docker compose up -d --build。应用启动时自动执行版本化迁移。当前入口使用 HTTP，评审请使用虚构数据；迁到 HTTPS 入口时应设置 COOKIE_SECURE=true。

浏览器测试中曾出现一次错误的 AI 断言：按页面文字定位“保存暂时失败”，同时匹配到了可见提示和隐藏弹窗。查看真实浏览器的可访问性树后，将断言改为查询带有目标文字的可见 alert，保留对输入保留和重试成功的检查。
