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
 * Supports crop/aspect-ratio, zoom, rotate, enhance, denoise, background removal (transparent PNG),
 * background replacement (solid hex), and multi-photo collage compositing.
 */
export async function applyLocalSharpEdit(params: {
  inputBuffer: Buffer;
  operation: "crop_resize" | "enhance" | "background_removal" | "background_replacement";
  brightness?: number;
  contrast?: number;
  saturation?: number;
  rotation?: 0 | 90 | 180 | 270;
  denoise?: boolean;
  zoom?: number;
  aspectRatio?: "original" | "1:1" | "4:5" | "3:2" | "16:9";
  bgColour?: string;
  targetWidth?: number;
  targetHeight?: number;
}): Promise<{ buffer: Buffer; mimeType: string; widthPx: number; heightPx: number }> {
  let base = sharp(params.inputBuffer).rotate(params.rotation ?? 0);

  if (params.denoise) {
    base = base.median(3);
  }

  // Apply zoom and/or aspect ratio crop using REAL source pixels (never fakes higher resolution).
  const preMeta = await base.metadata();
  const srcW = preMeta.width ?? 0;
  const srcH = preMeta.height ?? 0;
  const safeZoom = Math.min(3, Math.max(1, params.zoom ?? 1));
  if (srcW > 0 && srcH > 0 && (safeZoom > 1 || (params.aspectRatio && params.aspectRatio !== "original"))) {
    const ratioMap: Record<string, number> = { "1:1": 1, "4:5": 4 / 5, "3:2": 3 / 2, "16:9": 16 / 9 };
    const targetRatio = params.aspectRatio && params.aspectRatio !== "original" ? ratioMap[params.aspectRatio] : srcW / srcH;
    let cropW = Math.floor(srcW / safeZoom);
    let cropH = Math.floor(srcH / safeZoom);
    if (targetRatio && cropW / cropH > targetRatio) {
      cropW = Math.max(1, Math.floor(cropH * targetRatio));
    } else if (targetRatio) {
      cropH = Math.max(1, Math.floor(cropW / targetRatio));
    }
    const left = Math.max(0, Math.floor((srcW - cropW) / 2));
    const top = Math.max(0, Math.floor((srcH - cropH) / 2));
    base = base.extract({ left, top, width: cropW, height: cropH });
  }

  if (params.operation === "enhance") {
    base = base
      .modulate({
        brightness: Math.min(1.5, Math.max(0.6, params.brightness ?? 1.06)),
        saturation: Math.min(1.5, Math.max(0.5, params.saturation ?? 1.08)),
      })
      .linear(Math.min(1.4, Math.max(0.7, params.contrast ?? 1.08)), 0)
      .sharpen({ sigma: 0.9 });
  } else {
    base = base.modulate({
      brightness: Math.min(1.5, Math.max(0.6, params.brightness ?? 1)),
      saturation: Math.min(1.5, Math.max(0.5, params.saturation ?? 1)),
    });
    if (params.contrast && params.contrast !== 1) {
      base = base.linear(Math.min(1.4, Math.max(0.7, params.contrast)), 0);
    }
  }

  if (params.targetWidth && params.targetHeight) {
    // Downscale only — never silently upscale low-res artwork to fake print readiness.
    const current = await base.metadata();
    const cw = current.width ?? params.targetWidth;
    const ch = current.height ?? params.targetHeight;
    base = base.resize({
      width: Math.min(cw, params.targetWidth),
      height: Math.min(ch, params.targetHeight),
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  if (params.operation === "background_removal" || params.operation === "background_replacement") {
    // Sample corner pixels to estimate uniform/studio backdrop colour and produce alpha cutout.
    const { data: raw, info } = await base.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = info.width;
    const h = info.height;
    const sample = (x: number, y: number) => {
      const idx = (y * w + x) * 4;
      return [raw[idx] ?? 255, raw[idx + 1] ?? 255, raw[idx + 2] ?? 255] as const;
    };
    const corners = [
      sample(0, 0),
      sample(Math.max(0, w - 1), 0),
      sample(0, Math.max(0, h - 1)),
      sample(Math.max(0, w - 1), Math.max(0, h - 1)),
    ];
    const bgR = Math.round(corners.reduce((s, c) => s + c[0], 0) / 4);
    const bgG = Math.round(corners.reduce((s, c) => s + c[1], 0) / 4);
    const bgB = Math.round(corners.reduce((s, c) => s + c[2], 0) / 4);
    const low = 38;
    const high = 72;
    for (let i = 0; i < raw.length; i += 4) {
      const dr = (raw[i] ?? 0) - bgR;
      const dg = (raw[i + 1] ?? 0) - bgG;
      const db = (raw[i + 2] ?? 0) - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= low) {
        raw[i + 3] = 0;
      } else if (dist < high) {
        raw[i + 3] = Math.round(((dist - low) / (high - low)) * 255);
      }
    }
    const cutout = sharp(raw, { raw: { width: w, height: h, channels: 4 } });
    const output =
      params.operation === "background_replacement"
        ? await cutout
            .flatten({ background: /^#[0-9A-Fa-f]{6}$/.test(params.bgColour ?? "") ? params.bgColour! : "#F4EFE8" })
            .png()
            .toBuffer()
        : await cutout.png().toBuffer();
    const meta = await sharp(output).metadata();
    return { buffer: output, mimeType: "image/png", widthPx: meta.width ?? w, heightPx: meta.height ?? h };
  }

  const output = await base.png().toBuffer();
  const meta = await sharp(output).metadata();
  return {
    buffer: output,
    mimeType: "image/png",
    widthPx: meta.width ?? 0,
    heightPx: meta.height ?? 0,
  };
}

/**
 * Multi-photo collage composition (2–4 customer photos) using sharp.
 */
export async function composeCollageLocalSharp(params: {
  buffers: Buffer[];
  canvasWidth: number;
  canvasHeight: number;
  bgColour?: string;
}): Promise<{ buffer: Buffer; mimeType: string; widthPx: number; heightPx: number }> {
  const count = Math.min(4, Math.max(2, params.buffers.length));
  const w = Math.min(2400, Math.max(800, params.canvasWidth));
  const h = Math.min(2400, Math.max(800, params.canvasHeight));
  const gap = Math.max(16, Math.round(Math.min(w, h) * 0.02));
  const bg = /^#[0-9A-Fa-f]{6}$/.test(params.bgColour ?? "") ? params.bgColour! : "#F4EFE8";

  const cols = count >= 3 ? 2 : 2;
  const rows = count >= 3 ? 2 : 1;
  const cellW = Math.floor((w - gap * (cols + 1)) / cols);
  const cellH = Math.floor((h - gap * (rows + 1)) / rows);

  const composites: sharp.OverlayOptions[] = [];
  for (let i = 0; i < count; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tileW = count === 3 && i === 2 ? w - gap * 2 : cellW;
    const tile = await sharp(params.buffers[i]!).rotate().resize(tileW, cellH, { fit: "cover" }).toBuffer();
    composites.push({
      input: tile,
      left: gap + col * (cellW + gap),
      top: gap + row * (cellH + gap),
    });
  }

  const output = await sharp({
    create: { width: w, height: h, channels: 4, background: bg },
  })
    .composite(composites)
    .png()
    .toBuffer();

  return { buffer: output, mimeType: "image/png", widthPx: w, heightPx: h };
}

/**
 * Official OpenAI Images API adapter (text-to-image & image-to-image edits).
 * Server-side key only; never simulates fake outputs when unconfigured.
 */
export async function generateWithOpenAi(params: {
  prompt: string;
  size?: "1024x1024" | "1024x1536" | "1536x1024";
  inputImageBuffer?: Buffer;
}): Promise<{ buffer: Buffer; mimeType: string; widthPx: number; heightPx: number }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || process.env.AI_IMAGE_PROVIDER !== "openai") {
    throw new Error("AI_PROVIDER_NOT_CONFIGURED");
  }
  const model = process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1";

  let response: Response;
  if (params.inputImageBuffer) {
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", params.prompt);
    form.append("size", params.size ?? "1024x1024");
    form.append("n", "1");
    form.append("image", new Blob([new Uint8Array(params.inputImageBuffer)], { type: "image/png" }), "input.png");
    response = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(timeoutMs()),
      body: form,
    });
  } else {
    response = await fetch("https://api.openai.com/v1/images/generations", {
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
  }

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
