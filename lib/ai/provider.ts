import type { ZodType } from "zod";

/**
 * Provider AI abstrak (PRD 5.1). Implementasi default: DeepSeek (endpoint
 * OpenAI-compatible). Semua panggilan hanya boleh terjadi di server.
 *
 * Aturan wajib:
 * - model dari env DEEPSEEK_MODEL (default "deepseek-flash"), JANGAN "deepseek-chat"
 * - thinking mode selalu dimatikan: thinking: { type: "disabled" }
 * - chatJSON memakai response_format: { type: "json_object" }
 * - retry 1x khusus error jaringan (bukan timeout) agar tetap < 20 dtk
 */

export type AiRole = "system" | "user" | "assistant";

export type AiMessage = {
  role: AiRole;
  content: string;
};

export type AiChatOptions = {
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
};

export type AiTokenUsage = {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
};

export type AiChatResult = {
  content: string;
  model: string;
  tokenUsage: AiTokenUsage | null;
};

export type AiJsonResult<T> = AiChatResult & { data: T };

export interface AiProvider {
  readonly model: string;
  chat(messages: AiMessage[], options?: AiChatOptions): Promise<AiChatResult>;
  chatJSON<T>(
    messages: AiMessage[],
    schema: ZodType<T>,
    options?: AiChatOptions,
  ): Promise<AiJsonResult<T>>;
}

export const AI_DEFAULTS = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  maxTokens: { chat: 600, classification: 300, explanation: 800 },
  timeoutMs: { chat: 20_000, classification: 10_000, explanation: 8_000 },
  temperature: { chat: 0.15, classification: 0.05, explanation: 0.2 },
} as const;

export type DeepSeekConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

/** Baca konfigurasi DeepSeek dari env saat dipanggil (bukan saat modul diimpor). */
export function getDeepSeekConfig(): DeepSeekConfig {
  return {
    apiKey: process.env.DEEPSEEK_API_KEY?.trim() ?? "",
    baseUrl: (process.env.DEEPSEEK_BASE_URL?.trim() || AI_DEFAULTS.baseUrl).replace(/\/+$/, ""),
    model: process.env.DEEPSEEK_MODEL?.trim() || AI_DEFAULTS.model,
  };
}

type DeepSeekProviderOptions = {
  config?: Partial<DeepSeekConfig>;
  fetchImpl?: typeof fetch;
};

class NonRetryableError extends Error {}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err.name === "AbortError" || err.name === "TimeoutError")
  );
}

function parseTokenUsage(usage: unknown): AiTokenUsage | null {
  if (!usage || typeof usage !== "object") return null;
  const u = usage as Record<string, unknown>;
  return {
    promptTokens: typeof u.prompt_tokens === "number" ? u.prompt_tokens : undefined,
    completionTokens: typeof u.completion_tokens === "number" ? u.completion_tokens : undefined,
    totalTokens: typeof u.total_tokens === "number" ? u.total_tokens : undefined,
  };
}

function extractJsonObject(content: string): unknown {
  const trimmed = content.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(withoutFence);
}

export function createDeepSeekProvider(options: DeepSeekProviderOptions = {}): AiProvider {
  const envConfig = getDeepSeekConfig();
  const apiKey = options.config?.apiKey ?? envConfig.apiKey;
  const baseUrl = (options.config?.baseUrl ?? envConfig.baseUrl).replace(/\/+$/, "");
  const model = options.config?.model ?? envConfig.model;
  const fetchImpl = options.fetchImpl ?? fetch;

  async function request(
    messages: AiMessage[],
    opts: AiChatOptions & { json?: boolean },
  ): Promise<AiChatResult> {
    if (!apiKey) {
      throw new NonRetryableError("DEEPSEEK_API_KEY belum diisi di .env");
    }

    const body = {
      model,
      messages,
      temperature: opts.temperature ?? AI_DEFAULTS.temperature.chat,
      max_tokens: opts.maxTokens ?? AI_DEFAULTS.maxTokens.chat,
      stream: false,
      thinking: { type: "disabled" },
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    };

    const timeoutMs = opts.timeoutMs ?? AI_DEFAULTS.timeoutMs.chat;
    let lastError: unknown;

    // 1 percobaan awal + 1 retry khusus error jaringan (bukan timeout).
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!res.ok) {
          // 4xx/5xx tidak di-retry di sini; pemanggil yang memutuskan fallback.
          throw new NonRetryableError(`DeepSeek API error (HTTP ${res.status})`);
        }

        const json = (await res.json()) as {
          model?: string;
          choices?: Array<{ message?: { content?: unknown } }>;
          usage?: unknown;
        };
        const content = json.choices?.[0]?.message?.content;
        if (typeof content !== "string" || !content.trim()) {
          throw new NonRetryableError("Respons DeepSeek kosong");
        }

        return {
          content,
          model: typeof json.model === "string" && json.model ? json.model : model,
          tokenUsage: parseTokenUsage(json.usage),
        };
      } catch (err) {
        if (err instanceof NonRetryableError) throw err;
        lastError = err;
        if (isAbortError(err)) {
          throw new Error(`DeepSeek timeout setelah ${timeoutMs} ms`);
        }
        // Error jaringan: coba sekali lagi.
        if (attempt === 1) break;
      }
    }

    throw new Error(
      `Gagal menghubungi DeepSeek: ${lastError instanceof Error ? lastError.message : "error jaringan"}`,
    );
  }

  return {
    model,
    chat(messages, opts) {
      return request(messages, { ...opts, json: false });
    },
    async chatJSON(messages, schema, opts) {
      const result = await request(messages, { ...opts, json: true });
      let parsed: unknown;
      try {
        parsed = extractJsonObject(result.content);
      } catch {
        throw new NonRetryableError("Respons DeepSeek bukan JSON yang valid");
      }
      const validated = schema.safeParse(parsed);
      if (!validated.success) {
        throw new NonRetryableError("Respons DeepSeek tidak sesuai skema");
      }
      return { ...result, data: validated.data };
    },
  };
}

let cachedProvider: AiProvider | null = null;

/** Provider DeepSeek default (singleton per proses server). */
export function getAiProvider(): AiProvider {
  if (!cachedProvider) {
    cachedProvider = createDeepSeekProvider();
  }
  return cachedProvider;
}
