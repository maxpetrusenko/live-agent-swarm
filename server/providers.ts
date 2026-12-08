import { spawn } from "node:child_process";
import type { ProviderId } from "./types.js";

export interface LlmGenerateParams {
  provider: ProviderId;
  systemPrompt: string;
  userPrompt: string;
  onToken?: (delta: string, fullText: string) => void;
  signal?: AbortSignal;
}

export interface LlmGenerateResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  latencyMs: number;
  model: string;
}

export interface ParsedComponent {
  html: string;
  css: string;
  js: string;
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

async function runDeepSeek(params: LlmGenerateParams): Promise<LlmGenerateResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is not set in environment");
  }

  const startedAt = Date.now();
  const model = "deepseek-chat";
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 8192,
      stream: true,
      stream_options: { include_usage: true },
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userPrompt }
      ]
    }),
    signal: params.signal
  });

  if (!response.ok || !response.body) {
    const errText = await response.text().catch(() => "");
    throw new Error(`DeepSeek HTTP ${response.status}: ${errText.slice(0, 240)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";
  let tokensIn = estimateTokens(params.systemPrompt + params.userPrompt);
  let tokensOut = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let lineEnd = buffer.indexOf("\n");
    while (lineEnd !== -1) {
      const rawLine = buffer.slice(0, lineEnd).trim();
      buffer = buffer.slice(lineEnd + 1);
      lineEnd = buffer.indexOf("\n");

      if (!rawLine.startsWith("data:")) continue;
      const dataStr = rawLine.slice(5).trim();
      if (!dataStr || dataStr === "[DONE]") continue;

      try {
        const parsed = JSON.parse(dataStr);
        const delta: string | undefined = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          params.onToken?.(delta, fullText);
        }
        if (parsed.usage) {
          tokensIn = parsed.usage.prompt_tokens ?? tokensIn;
          tokensOut = parsed.usage.completion_tokens ?? tokensOut;
        }
      } catch {
        // Ignore partial SSE JSON fragments
      }
    }
  }

  if (tokensOut === 0) {
    tokensOut = estimateTokens(fullText);
  }

  // DeepSeek V3 list pricing: $0.27 / 1M input, $1.10 / 1M output
  const costUsd = (tokensIn * 0.27 + tokensOut * 1.1) / 1_000_000;

  return {
    text: fullText,
    tokensIn,
    tokensOut,
    costUsd,
    latencyMs: Date.now() - startedAt,
    model
  };
}

async function runClaudeCli(params: LlmGenerateParams): Promise<LlmGenerateResult> {
  const startedAt = Date.now();
  const combinedPrompt = `${params.systemPrompt}\n\n${params.userPrompt}`;
  const model = "haiku";

  return new Promise<LlmGenerateResult>((resolve, reject) => {
    const child = spawn(
      "claude",
      ["-p", combinedPrompt, "--model", model, "--output-format", "json"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env }
      }
    );

    let stdout = "";
    let stderr = "";

    const onAbort = () => {
      child.kill("SIGTERM");
      reject(new Error("Claude CLI execution aborted"));
    };
    params.signal?.addEventListener("abort", onAbort, { once: true });

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      params.signal?.removeEventListener("abort", onAbort);
      reject(err);
    });

    child.on("close", (code) => {
      params.signal?.removeEventListener("abort", onAbort);
      if (code !== 0) {
        reject(new Error(`claude -p exited with ${code}: ${stderr.slice(0, 240)}`));
        return;
      }

      try {
        const parsed = JSON.parse(stdout);
        const text: string = parsed.result ?? "";
        params.onToken?.(text, text);
        const tokensIn =
          (parsed.usage?.input_tokens ?? 0) +
          (parsed.usage?.cache_read_input_tokens ?? 0);
        const tokensOut = parsed.usage?.output_tokens ?? estimateTokens(text);
        const costUsd = typeof parsed.total_cost_usd === "number" ? parsed.total_cost_usd : 0;
        resolve({
          text,
          tokensIn: tokensIn || estimateTokens(combinedPrompt),
          tokensOut,
          costUsd,
          latencyMs: Date.now() - startedAt,
          model: `claude-${model}`
        });
      } catch {
        params.onToken?.(stdout, stdout);
        resolve({
          text: stdout,
          tokensIn: estimateTokens(combinedPrompt),
          tokensOut: estimateTokens(stdout),
          costUsd: 0,
          latencyMs: Date.now() - startedAt,
          model: `claude-${model}`
        });
      }
    });
  });
}

async function runCodexCli(params: LlmGenerateParams): Promise<LlmGenerateResult> {
  const startedAt = Date.now();
  const combinedPrompt = `${params.systemPrompt}\n\n${params.userPrompt}`;

  return new Promise<LlmGenerateResult>((resolve, reject) => {
    const child = spawn("codex", ["exec", "--skip-git-repo-check", combinedPrompt], {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env }
    });

    let stdout = "";
    let stderr = "";

    const onAbort = () => {
      child.kill("SIGTERM");
      reject(new Error("Codex CLI execution aborted"));
    };
    params.signal?.addEventListener("abort", onAbort, { once: true });

    child.stdout.on("data", (chunk: Buffer) => {
      const s = chunk.toString("utf8");
      stdout += s;
      params.onToken?.(s, stdout);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      params.signal?.removeEventListener("abort", onAbort);
      reject(err);
    });

    child.on("close", (code) => {
      params.signal?.removeEventListener("abort", onAbort);
      if (code !== 0) {
        reject(new Error(`codex exec exited with ${code}: ${stderr.slice(0, 240)}`));
        return;
      }
      resolve({
        text: stdout.trim(),
        tokensIn: estimateTokens(combinedPrompt),
        tokensOut: estimateTokens(stdout),
        costUsd: 0,
        latencyMs: Date.now() - startedAt,
        model: "codex-cli"
      });
    });
  });
}

export async function generateWithProvider(
  params: LlmGenerateParams
): Promise<LlmGenerateResult> {
  if (params.provider === "claude") {
    return runClaudeCli(params);
  }
  if (params.provider === "codex") {
    return runCodexCli(params);
  }
  return runDeepSeek(params);
}

export function extractComponentBlocks(raw: string): ParsedComponent {
  const htmlMatch = raw.match(/```html\s*([\s\S]*?)(?:```|$)/i);
  const cssMatch = raw.match(/```css\s*([\s\S]*?)(?:```|$)/i);
  const jsMatch = raw.match(/```(?:js|javascript)\s*([\s\S]*?)(?:```|$)/i);

  let html = htmlMatch?.[1]?.trim() ?? "";
  let css = cssMatch?.[1]?.trim() ?? "";
  let js = jsMatch?.[1]?.trim() ?? "";

  if (!html) {
    // Try JSON fallback if model returned JSON
    const jsonMatch = raw.match(/\{[\s\S]*"html"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        html = String(parsed.html ?? "").trim();
        css = String(parsed.css ?? "").trim();
        js = String(parsed.js ?? "").trim();
      } catch {
        // fallback below
      }
    }
  }

  if (!html && raw.includes("<")) {
    html = raw.trim();
  }

  // Strip accidental <script> or <style> tags if embedded inside html block
  const inlineStyleMatches = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)];
  for (const m of inlineStyleMatches) {
    css = `${css}\n${m[1]}`.trim();
    html = html.replace(m[0], "");
  }
  const inlineScriptMatches = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of inlineScriptMatches) {
    js = `${js}\n${m[1]}`.trim();
    html = html.replace(m[0], "");
  }

  return {
    html: html.trim(),
    css: css.trim(),
    js: js.trim()
  };
}

export function extractStreamingHtmlPreview(raw: string): string {
  const startIdx = raw.search(/```html\s*/i);
  if (startIdx === -1) return "";
  const afterFence = raw.slice(startIdx).replace(/^```html\s*/i, "");
  const endIdx = afterFence.indexOf("```");
  const partial = endIdx === -1 ? afterFence : afterFence.slice(0, endIdx);
  // Remove incomplete trailing tag for clean DOM rendering
  return partial.replace(/<[^>]*$/, "").trim();
}
