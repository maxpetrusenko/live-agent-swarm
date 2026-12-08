import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const SERVER = process.env.SWARM_URL ?? "http://127.0.0.1:4177";
const PROVIDER = process.env.SWARM_PROVIDER ?? "deepseek";
const AGENTS = Number(process.env.SWARM_AGENTS ?? 8);

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log(`[benchmark] starting real swarm run (${AGENTS} agents, provider=${PROVIDER})`);

  const startRes = await fetch(`${SERVER}/api/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: PROVIDER,
      agentCount: AGENTS,
      prompt:
        "MeshFlow: a real-time multi-agent orchestration platform where parallel AI workers build, verify, and ship production software concurrently."
    })
  });
  if (!startRes.ok) {
    throw new Error(`Failed to start run: ${startRes.status} ${await startRes.text()}`);
  }

  const deadline = Date.now() + 180_000;
  let snap: any = null;

  while (Date.now() < deadline) {
    await sleep(1500);
    const res = await fetch(`${SERVER}/api/snapshot`);
    snap = await res.json();
    const m = snap.metrics;
    const verifiedCount = snap.sections.filter((s: any) => s.status === "verified").length;
    console.log(
      `[benchmark] status=${m.status} elapsed=${(m.elapsedMs / 1000).toFixed(1)}s concurrency=${m.currentConcurrency}/${m.peakConcurrency} overlapPairs=${m.overlappingSpanPairs} verified=${verifiedCount}/${snap.sections.length} checks=${m.checksPassed}/${m.checksTotal} cost=$${m.totalCostUsd.toFixed(5)}`
    );
    if (m.status === "completed" || m.status === "failed") {
      break;
    }
  }

  if (!snap || snap.metrics.status !== "completed") {
    throw new Error(`Initial build did not complete cleanly: status=${snap?.metrics?.status}`);
  }

  const preFaultFailures = snap.metrics.failureCount;
  const preFaultRecoveries = snap.metrics.recoveryCount;

  // Test real fault injection & automatic recovery!
  console.log("[benchmark] injecting real fault into #pricing on disk to verify detection & auto-recovery...");
  const faultRes = await fetch(`${SERVER}/api/fault`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sectionId: "pricing" })
  });
  if (!faultRes.ok) {
    throw new Error(`Fault injection failed: ${faultRes.status}`);
  }

  const recoveryDeadline = Date.now() + 90_000;
  while (Date.now() < recoveryDeadline) {
    await sleep(1500);
    const res = await fetch(`${SERVER}/api/snapshot`);
    snap = await res.json();
    const m = snap.metrics;
    console.log(
      `[benchmark:recovery] status=${m.status} failures=${m.failureCount} recoveries=${m.recoveryCount} checks=${m.checksPassed}/${m.checksTotal}`
    );
    if (
      m.status === "completed" &&
      m.failureCount > preFaultFailures &&
      m.recoveryCount > preFaultRecoveries
    ) {
      break;
    }
  }

  const m = snap.metrics;
  const passGates = {
    concurrentRealWork: m.peakConcurrency >= 4 && m.overlappingSpanPairs >= 6,
    everySectionVerified: snap.sections.every((s: any) => s.status === "verified"),
    deterministicChecksPass: m.checksTotal >= 18 && m.checksPassed === m.checksTotal,
    faultDetectedAndRecovered:
      m.failureCount > preFaultFailures && m.recoveryCount > preFaultRecoveries,
    builtSiteReachable: (await fetch(`${SERVER}/site`)).ok
  };

  const report = {
    generatedAt: new Date().toISOString(),
    metrics: m,
    passGates,
    allPassed: Object.values(passGates).every(Boolean),
    spansCount: snap.spans.length,
    sampleOverlappingSpans: snap.spans.slice(0, 10).map((s: any) => ({
      agent: s.agentName,
      role: s.role,
      section: s.sectionId,
      kind: s.kind,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      durationMs: s.endedAt ? s.endedAt - s.startedAt : null
    }))
  };

  const outPath = path.join(rootDir, "benchmark-report.json");
  await fs.writeFile(outPath, JSON.stringify(report, null, 2), "utf8");
  console.log("\n=== BENCHMARK SUMMARY ===");
  console.log(JSON.stringify(report, null, 2));

  if (!report.allPassed) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[benchmark] ERROR:", err);
  process.exit(1);
});
