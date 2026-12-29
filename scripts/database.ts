import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

// Use pg_ctl so PostgreSQL inherits the normal Windows environment and shuts down cleanly.
export async function database(test: boolean) {
  const root =
    process.platform === "win32"
      ? execFileSync("cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], {
          encoding: "utf8",
        }).trim()
      : process.cwd();
  const local = join(root, ".local-db");
  mkdirSync(local, { recursive: true });
  const dir = test ? mkdtempSync(join(local, "test-")) : local;
  mkdirSync(dir, { recursive: true });
  const cluster = join(dir, "data"),
    port = test ? 55433 : 55432;
  const platform = process.platform === "win32" ? "windows" : process.platform;
  const native = await import(`@embedded-postgres/${platform}-${process.arch}`);
  const bin = {
    initdb: resolve(root, relative(process.cwd(), native.initdb)),
    pg_ctl: resolve(root, relative(process.cwd(), native.pg_ctl)),
  };
  const passwordFile = join(dir, "initial-password");
  if (!existsSync(join(cluster, "PG_VERSION"))) {
    writeFileSync(passwordFile, "stride\n", { mode: 0o600 });
    try {
      execFileSync(
        bin.initdb,
        [
          "-D",
          cluster,
          "--locale=C",
          "-E",
          "UTF8",
          "-U",
          "stride",
          "-A",
          "scram-sha-256",
          "--pwfile",
          passwordFile,
        ],
        { stdio: "inherit" },
      );
    } finally {
      unlinkSync(passwordFile);
    }
  }
  execFileSync(
    bin.pg_ctl,
    [
      "-D",
      cluster,
      "-l",
      join(dir, "postgres.log"),
      "-o",
      `-h 127.0.0.1 -p ${port}`,
      "-w",
      "start",
    ],
    { stdio: "inherit" },
  );
  const stop = () =>
    execFileSync(bin.pg_ctl, ["-D", cluster, "-m", "fast", "-w", "stop"], {
      stdio: "inherit",
    });
  const base = `postgresql://stride:stride@127.0.0.1:${port}`;
  const admin = new PrismaClient({ datasourceUrl: base + "/postgres" });
  try {
    const rows = await admin.$queryRaw<
      { exists: boolean }[]
    >`SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = 'stride') AS exists`;
    if (!rows[0].exists)
      await admin.$executeRawUnsafe("CREATE DATABASE stride");
  } catch (e) {
    stop();
    throw e;
  } finally {
    await admin.$disconnect();
  }
  return { url: base + "/stride", stop, dir };
}
