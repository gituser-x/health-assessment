import { spawn, execFileSync } from "node:child_process";
import { realpathSync, rmSync } from "node:fs";
import { basename, dirname } from "node:path";
import { database } from "./database";
async function main() {
  const pg = await database(true);
  const env = {
    ...process.env,
    DATABASE_URL: pg.url,
    TEST_URL: "http://127.0.0.1:3401",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  const run = (file: string, ...args: string[]) =>
    execFileSync(process.execPath, [file, ...args], { env, stdio: "inherit" });
  let app;
  try {
    run("node_modules/prisma/build/index.js", "migrate", "deploy");
    run("node_modules/next/dist/bin/next", "build");
    app = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "3401",
      ],
      { env, stdio: "inherit" },
    );
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (app.exitCode !== null) throw Error("测试应用启动失败");
      await new Promise((r) => setTimeout(r, 200));
      if (
        await fetch(env.TEST_URL)
          .then((r) => r.ok)
          .catch(() => false)
      ) {
        ready = true;
        break;
      }
    }
    if (!ready) throw Error("等待测试应用超时");
    run("node_modules/tsx/dist/cli.mjs", "--test", "tests/model.test.ts", "tests/api.test.ts");
    run("node_modules/@playwright/test/cli.js", "test");
  } finally {
    if (app && app.exitCode === null) {
      const closed = new Promise((r) => app!.once("exit", r));
      app.kill();
      await closed;
    }
    pg.stop();
    const target = realpathSync.native(pg.dir);
    if (dirname(target) !== realpathSync.native(".local-db") || !/^test-[a-zA-Z0-9]+$/.test(basename(target))) {
      throw Error("测试数据清理路径校验失败");
    }
    rmSync(target, { recursive: true, force: true });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
