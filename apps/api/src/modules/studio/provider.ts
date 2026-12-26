import sharp from "sharp";

export function isAiProviderConfigured(): boolean {
  return process.env.AI_IMAGE_PROVIDER === "openai" && Boolean(process.env.OPENAI_API_KEY);
}

export function activeAiProviderName(): string {
  return isAiProviderConfigured() ? "openai" : "unconfigured";
}

function timeoutMs(): number {
  const val = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? 45000);
  return Number.isFinite(val) && val >= 5000 && val <= 120000 ? val : 45000;
}

/**
 * Local real server-side image editing via sharp (requires NO external AI credentials).
 */
export async function applyLocalSharpEdit(params: {
  inputBuffer: Buffer;
  operation: "crop_resize" | "enhance";
  brightness?: number;
  contrast?: number;
  saturation?: number;
  rotation?: 0 | 90 | 180 | 270;
  targetWidth?: number;
  targetHeight?: number;
}): Promise<{ buffer: Buffer; mimeType: string; widthPx: number; heightPx: number }> {
  let pipeline = sharp(params.inputBuffer).rotate(params.rotation ?? 0);

  if (params.operation === "enhance") {
    pipeline = pipeline
      .modulate({
        brightness: Math.min(1.5, Math.max(0.6, params.brightness ?? 1.06)),
        saturation: Math.min(1.5, Math.max(0.5, params.saturation ?? 1.08)),
      })
      .linear(Math.min(1.4, Math.max(0.7, params.contrast ?? 1.08)), 0)
      .sharpen({ sigma: 0.9 });
  } else {
    pipeline = pipeline.modulate({
      brightness: Math.min(1.5, Math.max(0.6, params.brightness ?? 1)),
      saturation: Math.min(1.5, Math.max(0.5, params.saturation ?? 1)),
    });
    if (params.contrast && params.contrast !== 1) {
      pipeline = pipeline.linear(Math.min(1.4, Math.max(0.7, params.contrast)), 0);
    }
  }

  if (params.targetWidth && params.targetHeight) {
    pipeline = pipeline.resize({
      width: Math.min(4000, Math.max(200, params.targetWidth)),
      height: Math.min(4000, Math.max(200, params.targetHeight)),
      fit: "cover",
    });
  }

  const output = await pipeline.png().toBuffer();
  const meta = await sharp(output).metadata();
  return {
    buffer: output,
    mimeType: "image/png",
    widthPx: meta.width ?? 0,
    heightPx: meta.height ?? 0,
  };
}

/**
 * Official OpenAI Images API adapter.
 * Server-side key only; never simulates fake outputs when unconfigured.
 */
export async function generateWithOpenAi(params: {
  prompt: string;
  size?: "1024x1024" | "1024x1536" | "1536x1024";
}): Promise<{ buffer: Buffer; mimeType: string; widthPx: number; heightPx: number }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || process.env.AI_IMAGE_PROVIDER !== "openai") {
    throw new Error("AI_PROVIDER_NOT_CONFIGURED");
  }
  const model = process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1";

  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(timeoutMs()),
    body: JSON.stringify({
      model,
      prompt: params.prompt,
      size: params.size ?? "1024x1024",
      n: 1,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI_PROVIDER_HTTP_${response.status}`);
  }
  const json = (await response.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
  const first = json.data?.[0];
  if (!first?.b64_json) {
    throw new Error("AI_PROVIDER_EMPTY_RESPONSE");
  }
  const buffer = Buffer.from(first.b64_json, "base64");
  const meta = await sharp(buffer).metadata();
  return {
    buffer,
    mimeType: "image/png",
    widthPx: meta.width ?? 1024,
    heightPx: meta.height ?? 1024,
  };
}
