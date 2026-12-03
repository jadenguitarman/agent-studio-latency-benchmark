import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/run/route.js";
import { liveModeOptedIn, webConfig } from "../src/web-runner.mjs";

async function withBenchmarkMode(value, run) {
  const previous = process.env.BENCHMARK_WEB_MODE;
  if (value === undefined) delete process.env.BENCHMARK_WEB_MODE;
  else process.env.BENCHMARK_WEB_MODE = value;
  try {
    return await run();
  } finally {
    if (previous === undefined) delete process.env.BENCHMARK_WEB_MODE;
    else process.env.BENCHMARK_WEB_MODE = previous;
  }
}

function requestRun(mode) {
  return new Request("http://localhost/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode })
  });
}

test("live mode requires the exact explicit opt-in flag", () => {
  assert.equal(liveModeOptedIn({}), false);
  assert.equal(liveModeOptedIn({ BENCHMARK_WEB_MODE: "demo" }), false);
  assert.equal(liveModeOptedIn({ BENCHMARK_WEB_MODE: " live " }), true);
});

test("the server route rejects direct live requests when the opt-in is absent", async () => {
  await withBenchmarkMode("demo", async () => {
    const response = await POST(requestRun("live"));
    assert.equal(response.status, 403);
    assert.match((await response.json()).error, /BENCHMARK_WEB_MODE=live/u);
  });
});

test("the server route rejects live requests by default", async () => {
  await withBenchmarkMode(undefined, async () => {
    const response = await POST(requestRun("live"));
    assert.equal(response.status, 403);
  });
});

test("web configuration does not advertise live mode without explicit opt-in", async () => {
  await withBenchmarkMode("demo", async () => {
    const config = await webConfig();
    assert.equal(config.defaultMode, "demo");
    assert.equal(config.liveAvailable, false);
  });
});

test("demo route executes with external fetch disabled", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Unexpected network fetch in demo mode"); };
  try {
    await withBenchmarkMode("demo", async () => {
      const response = await POST(requestRun("demo"));
      const result = await response.json();
      assert.equal(response.status, 200);
      assert.equal(result.ok, true);
      assert.equal(result.mode, "demo");
      assert.equal(result.lines.filter((line) => line.startsWith("[measurement]")).length, 36);
      assert.equal(result.summaries.length, 4);
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
