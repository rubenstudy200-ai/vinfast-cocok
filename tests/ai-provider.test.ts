import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  AI_DEFAULTS,
  createDeepSeekProvider,
  getDeepSeekConfig,
  type AiMessage,
} from "@/lib/ai/provider";

const MESSAGES: AiMessage[] = [
  { role: "system", content: "sistem" },
  { role: "user", content: "halo" },
];

function okResponse(content: string, extra: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      model: "deepseek-flash",
      choices: [{ message: { content } }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      ...extra,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function makeProvider(fetchImpl: typeof fetch, overrides?: { model?: string; apiKey?: string }) {
  return createDeepSeekProvider({
    config: {
      apiKey: overrides?.apiKey ?? "test-key",
      baseUrl: "https://api.example.test",
      model: overrides?.model ?? "deepseek-flash",
    },
    fetchImpl,
  });
}

function parsedBody(mock: ReturnType<typeof vi.fn>, callIndex = 0): Record<string, unknown> {
  const call = mock.mock.calls[callIndex] as [string, RequestInit];
  return JSON.parse(String(call[1].body)) as Record<string, unknown>;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("konfigurasi DeepSeek", () => {
  it("default model deepseek-flash (bukan deepseek-chat) dan base URL resmi", () => {
    vi.stubEnv("DEEPSEEK_MODEL", "");
    vi.stubEnv("DEEPSEEK_BASE_URL", "");
    const cfg = getDeepSeekConfig();
    expect(cfg.model).toBe("deepseek-flash");
    expect(cfg.model).not.toBe("deepseek-chat");
    expect(cfg.baseUrl).toBe("https://api.deepseek.com");
    expect(AI_DEFAULTS.model).toBe("deepseek-flash");
  });

  it("membaca DEEPSEEK_MODEL dari env", () => {
    vi.stubEnv("DEEPSEEK_MODEL", "deepseek-flash");
    vi.stubEnv("DEEPSEEK_BASE_URL", "https://api.deepseek.com/");
    const cfg = getDeepSeekConfig();
    expect(cfg.model).toBe("deepseek-flash");
    expect(cfg.baseUrl).toBe("https://api.deepseek.com");
  });
});

describe("chat() — request ke DeepSeek", () => {
  it("mengirim thinking disabled, temperature, max_tokens, tanpa response_format", async () => {
    const fetchMock = vi.fn(async () => okResponse("Jawaban"));
    const provider = makeProvider(fetchMock as unknown as typeof fetch);

    const result = await provider.chat(MESSAGES, { temperature: 0.15, maxTokens: 600 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example.test/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");

    const body = parsedBody(fetchMock);
    expect(body.model).toBe("deepseek-flash");
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.temperature).toBe(0.15);
    expect(body.max_tokens).toBe(600);
    expect(body.stream).toBe(false);
    expect(body.response_format).toBeUndefined();
    expect(body.messages).toEqual(MESSAGES);

    expect(result.content).toBe("Jawaban");
    expect(result.model).toBe("deepseek-flash");
    expect(result.tokenUsage).toEqual({ promptTokens: 10, completionTokens: 5, totalTokens: 15 });
  });

  it("memakai model dari env/konfigurasi", async () => {
    const fetchMock = vi.fn(async () => okResponse("ok"));
    const provider = makeProvider(fetchMock as unknown as typeof fetch, { model: "deepseek-flash" });
    await provider.chat(MESSAGES);
    expect(parsedBody(fetchMock).model).toBe("deepseek-flash");
    expect(provider.model).toBe("deepseek-flash");
  });

  it("retry 1x untuk error jaringan", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(okResponse("berhasil setelah retry"));
    const provider = makeProvider(fetchMock as unknown as typeof fetch);

    const result = await provider.chat(MESSAGES);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.content).toBe("berhasil setelah retry");
  });

  it("menyerah setelah retry jaringan kedua gagal", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    await expect(provider.chat(MESSAGES)).rejects.toThrow(/Gagal menghubungi DeepSeek/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("tidak retry untuk error HTTP", async () => {
    const fetchMock = vi.fn(async () => new Response("err", { status: 500 }));
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    await expect(provider.chat(MESSAGES)).rejects.toThrow(/HTTP 500/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tidak retry untuk timeout", async () => {
    const timeoutError = new DOMException("The operation timed out", "TimeoutError");
    const fetchMock = vi.fn().mockRejectedValue(timeoutError);
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    await expect(provider.chat(MESSAGES, { timeoutMs: 1234 })).rejects.toThrow(/timeout/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("menolak tanpa memanggil jaringan bila API key kosong", async () => {
    const fetchMock = vi.fn(async () => okResponse("x"));
    const provider = makeProvider(fetchMock as unknown as typeof fetch, { apiKey: "" });
    await expect(provider.chat(MESSAGES)).rejects.toThrow(/DEEPSEEK_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menolak respons kosong", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 }),
    );
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    await expect(provider.chat(MESSAGES)).rejects.toThrow(/kosong/i);
  });
});

describe("chatJSON()", () => {
  const schema = z.object({ kategori: z.enum(["terjawab", "tidak_tahu", "ditolak"]), jawaban: z.string().min(1) });

  it("mengirim response_format json_object dan memvalidasi dengan Zod", async () => {
    const fetchMock = vi.fn(async () =>
      okResponse('{"kategori":"terjawab","jawaban":"Harga Rp 230.130.000 [S1]."}'),
    );
    const provider = makeProvider(fetchMock as unknown as typeof fetch);

    const result = await provider.chatJSON(MESSAGES, schema, { temperature: 0.15, maxTokens: 600 });

    expect(parsedBody(fetchMock).response_format).toEqual({ type: "json_object" });
    expect(parsedBody(fetchMock).thinking).toEqual({ type: "disabled" });
    expect(result.data.kategori).toBe("terjawab");
    expect(result.data.jawaban).toContain("[S1]");
  });

  it("menerima JSON yang dibungkus pagar kode", async () => {
    const fetchMock = vi.fn(async () =>
      okResponse('```json\n{"kategori":"tidak_tahu","jawaban":"tidak ada"}\n```'),
    );
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    const result = await provider.chatJSON(MESSAGES, schema);
    expect(result.data.kategori).toBe("tidak_tahu");
  });

  it("menolak JSON tidak valid", async () => {
    const fetchMock = vi.fn(async () => okResponse("bukan json"));
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    await expect(provider.chatJSON(MESSAGES, schema)).rejects.toThrow(/JSON/i);
  });

  it("menolak JSON yang tidak sesuai skema", async () => {
    const fetchMock = vi.fn(async () => okResponse('{"kategori":"ngawur","jawaban":""}'));
    const provider = makeProvider(fetchMock as unknown as typeof fetch);
    await expect(provider.chatJSON(MESSAGES, schema)).rejects.toThrow(/skema/i);
  });
});
