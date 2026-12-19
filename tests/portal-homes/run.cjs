// Run from the dashboard root after npm run build. Only the child uses the sample API.
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const serve = spawn(
  process.execPath,
  [
    "--require",
    "./tests/portal-homes/api.cjs",
    "./node_modules/@react-router/serve/bin.js",
    "./build/server/index.js",
  ],
  {
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOST: "127.0.0.1",
      PORT: "5326",
      API_BASE_URL: "http://127.0.0.1:4326/api/v1",
      PORTAL_CLIENT_HOME: "client,viewer,empty,failure,long",
      PORTAL_EMPLOYEE_HOME: "remote,partner,onsite,former,setup,submitted,draft,holiday,offline",
      PORTAL_SESSION_SECRET: randomUUID(),
      ADMIN_SESSION_SECRET: randomUUID(),
      INTERNAL_API_SECRET: "",
      SENTRY_DSN: "",
    },
  },
);
const stop = () => serve.kill();
process.on("exit", stop);
process.on("SIGINT", () => process.exit(130));
(async () => {
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Fixture startup timeout")), 20000);
      timeout.unref();
      serve.once("exit", () => reject(new Error("Fixture server exited early")));
      serve.stdout.on("data", (chunk) => {
        if (chunk.toString().includes("[react-router-serve]")) {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
    const suite = process.argv.includes("--finance") ? "finance-browser" : "browser";
    const test = spawn(process.execPath, [`tests/portal-homes/${suite}.cjs`], {
      stdio: "inherit",
      windowsHide: true,
    });
    const [code] = await once(test, "exit");
    process.exitCode = code ?? 1;
  } finally {
    stop();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
