import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface OrcaRuntimeInfo {
  connected: boolean;
  runtimeId: string | null;
  sessionId: string | null;
}

export async function probeOrcaRuntime(): Promise<OrcaRuntimeInfo> {
  try {
    const { stdout } = await execFileAsync("orca", ["status"], {
      timeout: 3000
    });
    const connected = stdout.includes("runtimeConnectionState: connected") || stdout.includes("runtimeState: ready");
    const runtimeMatch = stdout.match(/runtimeId:\s*(\S+)/);
    const sessionMatch = stdout.match(/orcaSessionId:\s*(\S+)/);
    return {
      connected,
      runtimeId: runtimeMatch?.[1] ?? null,
      sessionId: sessionMatch?.[1] ?? null
    };
  } catch {
    return {
      connected: false,
      runtimeId: null,
      sessionId: null
    };
  }
}
