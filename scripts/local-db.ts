import { database } from "./database";
async function main() {
  const pg = await database(false);
  console.log("本地 PostgreSQL 已就绪，使用 Ctrl+C 停止。");
  const close = () => {
    pg.stop();
    process.exit(0);
  };
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
  setInterval(() => {}, 60000);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
