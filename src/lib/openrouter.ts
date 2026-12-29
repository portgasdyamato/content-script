import crypto from "node:crypto";
import {
  BookProject,
  Chapter,
  ChatMessage,
  DigitizedContent,
  FrameBeat,
  ReferencePage,
  StyleBible,
} from "./types";
import { readAssetAsDataUrl } from "./storage";
import { buildFullFrameGenerationPrompt } from "./prompts";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_IMAGES_URL = "https://openrouter.ai/api/v1/images";

const FREE_VISION_FALLBACKS = [
  "google/gemma-4-26b-a4b-it:free",
  "particle-ai/particle-1:free",
  "google/gemma-4-31b-it:free",
];

const FREE_TEXT_FALLBACKS = [
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
  "particle-ai/particle-1:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-4-31b-it:free",
];

function messagesContainImages(
  messages: Array<{ role: string; content: MessageContent }>
): boolean {
  return messages.some(
    (m) => Array.isArray(m.content) && m.content.some((part) => part.type === "image_url")
  );
}

interface ContentPartText {
  type: "text";
  text: string;
}

interface ContentPartImage {
  type: "image_url";
  image_url: { url: string };
}

type MessageContent = string | Array<ContentPartText | ContentPartImage>;

async function callOpenRouter(params: {
  apiKey: string;
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: MessageContent }>;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  modalities?: string[];
  imageConfig?: Record<string, string>;
  _retried402?: boolean;
  _triedModels?: string[];
}): Promise<any> {
  if (!params.apiKey) {
    throw new Error(
      "OpenRouter API key is not configured. Click Settings in the top bar and add your OpenRouter API key."
    );
  }

  const isFreeModel = params.model.endsWith(":free") || params.model === "openrouter/free";
  const hasImages = messagesContainImages(params.messages);
  const fallbackPool = hasImages ? FREE_VISION_FALLBACKS : FREE_TEXT_FALLBACKS;

  const body: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    max_tokens: params.maxTokens ?? 2000,
  };

  if (params.model === "nvidia/nemotron-3.5-lightning:free") {
    body.reasoning = { enabled: false };
  }
  if (typeof params.temperature === "number") {
    body.temperature = params.temperature;
  }
  if (params.jsonMode && !isFreeModel) {
    body.response_format = { type: "json_object" };
  }
  if (params.modalities) {
    body.modalities = params.modalities;
  }
  if (params.imageConfig) {
    body.image_config = params.imageConfig;
  }

  let response: Response;
  let text: string;
  try {
    response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Storyframe Picture Book Studio",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
    text = await response.text();
  } catch (fetchErr: any) {
    if (isFreeModel && !params.modalities) {
      const tried = new Set([...(params._triedModels || []), params.model]);
      const nextFallback = fallbackPool.find((m) => !tried.has(m));
      if (nextFallback) {
        return callOpenRouter({
          ...params,
          model: nextFallback,
          _triedModels: Array.from(tried),
        });
      }
    }
    throw new Error(`OpenRouter request timed out or failed: ${fetchErr?.message || "Network error"}`);
  }

  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`OpenRouter returned non-JSON (${response.status}): ${text.slice(0, 300)}`);
  }

  if (!response.ok) {
    const errMsg = String(json?.error?.message || json?.message || text.slice(0, 300));

    // Auto-cap max_tokens on 402 if OpenRouter tells us the affordable token limit
    if (response.status === 402 && !params._retried402) {
      const affordMatch = errMsg.match(/can only afford\s+(\d+)/i);
      if (affordMatch) {
        const affordable = Number(affordMatch[1]);
        const safeCap = Math.max(512, affordable - 128);
        if (affordable >= 512 && safeCap < (params.maxTokens ?? 2000)) {
          return callOpenRouter({
            ...params,
            maxTokens: safeCap,
            _retried402: true,
          });
        }
      }
    }

    // Auto-failover across free models when a free provider returns 429 / 502 / 503
    const isTransientProviderError = [429, 502, 503, 504].includes(response.status);
    if (isFreeModel && isTransientProviderError && !params.modalities) {
      const tried = new Set([...(params._triedModels || []), params.model]);
      const nextFallback = fallbackPool.find((m) => !tried.has(m));
      if (nextFallback) {
        return callOpenRouter({
          ...params,
          model: nextFallback,
          _triedModels: Array.from(tried),
        });
      }
    }

    throw new Error(`OpenRouter error (${response.status}): ${errMsg}`);
  }

  // If a free model returns an empty content string, fail over to the next free model
  const msgContent = json?.choices?.[0]?.message?.content;
  if (
    isFreeModel &&
    !params.modalities &&
    (typeof msgContent !== "string" || !msgContent.trim())
  ) {
    const tried = new Set([...(params._triedModels || []), params.model]);
    const nextFallback = fallbackPool.find((m) => !tried.has(m));
    if (nextFallback) {
      return callOpenRouter({
        ...params,
        model: nextFallback,
        _triedModels: Array.from(tried),
      });
    }
  }

  return json;
}

function extractJsonFromText<T>(raw: string): T {
  const trimmed = raw.trim();
  // Strip markdown code fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Could not parse structured JSON from OpenRouter response.");
  }
}

async function buildPageImageParts(
  pages: ReferencePage[],
  maxPages = 8
): Promise<Array<ContentPartText | ContentPartImage>> {
  const selected = pages.slice(0, maxPages);
  const parts: Array<ContentPartText | ContentPartImage> = [];
  for (const page of selected) {
    const dataUrl = await readAssetAsDataUrl(page.url);
    parts.push({
      type: "text",
      text: `[Reference Page #${page.pageNumber} — "${page.originalName}"${
        page.caption ? ` | Note: ${page.caption}` : ""
      }]`,
    });
    parts.push({
      type: "image_url",
      image_url: { url: dataUrl },
    });
  }
  return parts;
}

export async function decodeStyleFromPages(params: {
  apiKey: string;
  model: string;
  pages: ReferencePage[];
  bookTitle: string;
  decodedBy: string;
}): Promise<StyleBible> {
  const imageParts = await buildPageImageParts(params.pages, 2);

  const systemPrompt = `You are a master children's picture-book art director and visual style decoder.
Analyze the uploaded picture book reference pages and produce a 1-to-1 Art Style Bible so an AI image & video generator can recreate new frames in the EXACT same visual universe.
Return ONLY valid JSON matching this exact schema:
{
  "artMedium": "Exact traditional/digital medium (e.g. hand-painted watercolor with soft sepia ink outlines on cold-press cotton paper)",
  "colorPalette": [
    { "name": "Warm Honey Ochre", "hex": "#D9A441", "usage": "Sunlight accents and character scarf" }
  ],
  "lineworkAndTexture": "Detailed description of brush strokes, ink weight, paper grain, cross-hatching, edges",
  "lightingAndMood": "Ambient lighting direction, shadow softness, emotional warmth, atmosphere",
  "compositionRules": "Framing habits, perspective, depth layering, focal hierarchy, whitespace",
  "typographyAndLayout": "Observed book typography style and illustration layout notes",
  "characters": [
    {
      "name": "Character Name or Role",
      "visualDescription": "Age/species, facial features, proportions, hair/fur, silhouette",
      "clothing": "Exact outfit pieces and accessories",
      "colors": "Signature colors tied to this character",
      "distinctiveTraits": "Unmistakable visual anchors to preserve across every frame"
    }
  ],
  "styleLockPrompt": "A dense, reusable 3-5 sentence master style prompt that locks 1-to-1 to this book's art style, medium, brush texture, palette, and proportions.",
  "negativeConstraints": "Comma-separated list of styles/artifacts to forbid so the style never drifts (e.g. 3D CGI, glossy plastic shading, photorealism, modern neon gradients, text overlays)"
}`;

  const userParts: Array<ContentPartText | ContentPartImage> = [
    {
      type: "text",
      text: `Book Title: "${params.bookTitle}". Decode the complete 1-to-1 Art Style Bible from these ${params.pages.length} reference page(s). Include 5-8 exact hex color swatches and every recurring character visible.`,
    },
    ...imageParts,
  ];

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    model: params.model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userParts },
    ],
    temperature: 0.3,
    maxTokens: 1800,
    jsonMode: true,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Empty response from OpenRouter during style decoding.");
  }

  const parsed = extractJsonFromText<Partial<StyleBible>>(content);
  return {
    artMedium: parsed.artMedium || "Hand-illustrated picture book art",
    colorPalette: Array.isArray(parsed.colorPalette) ? parsed.colorPalette : [],
    lineworkAndTexture: parsed.lineworkAndTexture || "",
    lightingAndMood: parsed.lightingAndMood || "",
    compositionRules: parsed.compositionRules || "",
    typographyAndLayout: parsed.typographyAndLayout || "",
    characters: Array.isArray(parsed.characters)
      ? parsed.characters.map((ch) => ({
          id: ch.id || crypto.randomUUID(),
          name: ch.name || "Character",
          visualDescription: ch.visualDescription || "",
          clothing: ch.clothing || "",
          colors: ch.colors || "",
          distinctiveTraits: ch.distinctiveTraits || "",
        }))
      : [],
    styleLockPrompt: parsed.styleLockPrompt || "",
    negativeConstraints:
      parsed.negativeConstraints ||
      "3D CGI, photorealistic photography, glossy plastic lighting, watermarks, overlaid book text",
    decodedAt: new Date().toISOString(),
    decodedBy: params.decodedBy,
  };
}

export async function digitizeChapterFromPages(params: {
  apiKey: string;
  model: string;
  pages: ReferencePage[];
  bookTitle: string;
  chapterTitle: string;
  digitizedBy: string;
}): Promise<DigitizedContent> {
  const imageParts = await buildPageImageParts(params.pages, 5);

  const systemPrompt = `You are a meticulous children's book archivist and story editor.
Examine all uploaded reference pages for this chapter. Perform accurate OCR and transcribe EVERY line of story text and rhyme verbatim, preserving line breaks, stanza groupings, and rhyme cadence. If a page is purely illustrative without printed text, note the visual story beat so the team has a complete chapter storyline.
Return ONLY valid JSON matching this schema:
{
  "storySummary": "2-3 sentence narrative summary of this chapter",
  "fullText": "Complete cleaned digital transcription of the chapter text and rhymes in reading order",
  "rhymes": [
    {
      "stanzaNumber": 1,
      "text": "Exact stanza or rhyme lines with \\n between lines",
      "rhymeScheme": "e.g. AABB, ABCB, Free verse, or Narrative beat",
      "rhythmNotes": "Pacing, cadence, voiceover inflection, and pause timing for video narration",
      "visualCue": "What is visually happening in the illustration for this stanza",
      "pageRef": "Page 1"
    }
  ]
}`;

  const userParts: Array<ContentPartText | ContentPartImage> = [
    {
      type: "text",
      text: `Book: "${params.bookTitle}" | Chapter: "${params.chapterTitle}". Digitize all storylines, rhymes, and visual beats from these ${params.pages.length} reference page(s).`,
    },
    ...imageParts,
  ];

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    model: params.model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userParts },
    ],
    temperature: 0.2,
    maxTokens: 1800,
    jsonMode: true,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Empty response from OpenRouter during chapter digitization.");
  }

  const parsed = extractJsonFromText<Partial<DigitizedContent>>(content);
  return {
    storySummary: parsed.storySummary || "",
    fullText: parsed.fullText || "",
    rhymes: Array.isArray(parsed.rhymes)
      ? parsed.rhymes.map((r, idx) => ({
          id: r.id || crypto.randomUUID(),
          stanzaNumber: r.stanzaNumber ?? idx + 1,
          text: r.text || "",
          rhymeScheme: r.rhymeScheme || "",
          rhythmNotes: r.rhythmNotes || "",
          visualCue: r.visualCue || "",
          pageRef: r.pageRef || `Page ${idx + 1}`,
        }))
      : [],
    digitizedAt: new Date().toISOString(),
    digitizedBy: params.digitizedBy,
  };
}

export async function generateChapterPrompts(params: {
  apiKey: string;
  model: string;
  project: BookProject;
  chapter: Chapter;
  beatCount?: number;
  aspectRatio: string;
}): Promise<FrameBeat[]> {
  // Only send reference page images if we don't have digitized text yet;
  // sending multi-MB images alongside digitized rhymes slows down and rate-limits free vision models.
  const needsImages = !params.chapter.digitizedContent;
  const imageParts = needsImages ? await buildPageImageParts(params.chapter.referencePages, 2) : [];

  const styleContext = params.project.styleBible
    ? JSON.stringify(params.project.styleBible, null, 2)
    : "No Style Bible decoded yet — describe a warm, consistent hand-illustrated picture-book style matching the chapter's visual cues.";

  const storyContext = params.chapter.digitizedContent
    ? JSON.stringify(params.chapter.digitizedContent, null, 2)
    : "No digitized text yet — infer story beats directly from the attached reference pages.";

  const targetBeatsInstruction =
    params.beatCount && params.beatCount > 0
      ? `Produce exactly ${params.beatCount} sequential frame beats covering the entire chapter.`
      : "Produce 1 frame beat per rhyme stanza or major visual beat (4 to 6 beats covering the entire chapter).";

  const systemPrompt = `You are a senior storyboard director and AI prompt engineer specializing in converting classic picture books into animated story videos while keeping the book's art style 1-to-1.

For EVERY beat in the chapter, generate concise, production-ready prompts (2-3 vivid sentences each):
1. "framePromptTemplate": Still-image generation prompt describing composition, character placement, pose, expression, background, lighting, and the book's exact art style. Include 3-4 editable {{placeholder}} tokens (like {{character_pose}}, {{lighting_accent}}, {{background_detail}}).
2. "scenePromptTemplate": Video/scene generation prompt (for Runway / Kling / Veo / Sora) describing subtle 2D picture-book animation: character micro-movements, camera motion ({{camera_move}}), environmental motion, synced to the rhyme.
3. "transitionPromptTemplate": Seamless transition prompt bridging THIS frame into the NEXT frame (visual bridge, camera continuity, dissolve/pan/match-cut/page-turn). For the final beat, write a warm chapter-closing transition.
4. "placeholders": JSON object mapping EVERY {{placeholder_name}} used to a vivid default value.

Return ONLY valid JSON:
{
  "frames": [
    {
      "index": 1,
      "title": "Short evocative beat title",
      "rhymeLine": "The exact rhyme line(s) or story beat for this frame",
      "durationSeconds": 5,
      "cameraMovement": "e.g. Slow gentle push-in",
      "transitionType": "e.g. Match-cut pan right / Soft watercolor dissolve / Illustrated page turn",
      "framePromptTemplate": "...",
      "scenePromptTemplate": "...",
      "transitionPromptTemplate": "...",
      "placeholders": {
        "character_pose": "...",
        "camera_move": "..."
      }
    }
  ]
}`;

  const userContent: MessageContent =
    imageParts.length > 0
      ? [
          {
            type: "text",
            text: `Book: "${params.project.title}" | Chapter ${params.chapter.number}: "${params.chapter.title}"
Target Aspect Ratio: ${params.aspectRatio}
${targetBeatsInstruction}

--- ART STYLE BIBLE ---
${styleContext}

--- DIGITIZED STORYLINE & RHYMES ---
${storyContext}`,
          },
          ...imageParts,
        ]
      : `Book: "${params.project.title}" | Chapter ${params.chapter.number}: "${params.chapter.title}"
Target Aspect Ratio: ${params.aspectRatio}
${targetBeatsInstruction}

--- ART STYLE BIBLE ---
${styleContext}

--- DIGITIZED STORYLINE & RHYMES ---
${storyContext}`;

  const preferredModel =
    !needsImages && params.model.endsWith(":free")
      ? "nvidia/nemotron-3.5-lightning:free"
      : params.model;

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    model: preferredModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    temperature: 0.4,
    maxTokens: 4096,
    jsonMode: true,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Empty response from OpenRouter during prompt generation.");
  }

  const parsed = extractJsonFromText<{ frames?: Array<Partial<FrameBeat>> }>(content);
  const defaultRefIds = params.chapter.referencePages.slice(0, 3).map((p) => p.id);

  return (parsed.frames || []).map((f, idx) => ({
    id: crypto.randomUUID(),
    index: f.index ?? idx + 1,
    title: f.title || `Beat ${idx + 1}`,
    rhymeLine: f.rhymeLine || "",
    durationSeconds: Number(f.durationSeconds) || 5,
    aspectRatio: params.aspectRatio,
    cameraMovement: f.cameraMovement || "Gentle push-in",
    transitionType: f.transitionType || "Soft watercolor dissolve",
    framePromptTemplate: f.framePromptTemplate || "",
    scenePromptTemplate: f.scenePromptTemplate || "",
    transitionPromptTemplate: f.transitionPromptTemplate || "",
    placeholders:
      f.placeholders && typeof f.placeholders === "object" ? (f.placeholders as Record<string, string>) : {},
    referencePageIds: defaultRefIds,
    generatedImages: [],
    activeImageId: null,
  }));
}

function usesDedicatedImagesEndpoint(model: string): boolean {
  return /^(black-forest-labs\/|qwen\/qwen-image|recraft\/|bytedance-seed\/|sourceful\/|meta\/muse|minimax\/|krea\/|microsoft\/mai-image)/i.test(
    model
  );
}

export async function generateStylePreservedFrame(params: {
  apiKey: string;
  model: string;
  frame: FrameBeat;
  styleBible: StyleBible | null;
  referencePages: ReferencePage[];
  aspectRatio: string;
}): Promise<{ imageUrl: string; promptUsed: string }> {
  if (!params.apiKey) {
    throw new Error(
      "OpenRouter API key is not configured. Click Settings in the top bar and add your OpenRouter API key."
    );
  }

  const fullPrompt = buildFullFrameGenerationPrompt(params.frame, params.styleBible);

  // Dedicated OpenRouter Images API (/api/v1/images) for FLUX, Qwen Image, Recraft, Seedream, etc.
  if (usesDedicatedImagesEndpoint(params.model)) {
    const refDataUrls: string[] = [];
    for (const page of params.referencePages.slice(0, 4)) {
      refDataUrls.push(await readAssetAsDataUrl(page.url));
    }

    const body: Record<string, unknown> = {
      model: params.model,
      prompt: fullPrompt,
      aspect_ratio: params.aspectRatio,
      output_format: "png",
      n: 1,
    };
    if (refDataUrls.length > 0) {
      body.input_references = refDataUrls;
    }

    const response = await fetch(OPENROUTER_IMAGES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Storyframe Picture Book Studio",
      },
      body: JSON.stringify(body),
    });

    const text = await response.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`OpenRouter Images returned non-JSON (${response.status}): ${text.slice(0, 300)}`);
    }
    if (!response.ok) {
      const errMsg = String(json?.error?.message || json?.message || text.slice(0, 300));
      throw new Error(`OpenRouter error (${response.status}): ${errMsg}`);
    }

    const first = json?.data?.[0];
    const imageSource =
      first?.url ||
      (first?.b64_json ? `data:image/png;base64,${first.b64_json}` : null) ||
      first?.image_url?.url ||
      null;

    if (!imageSource) {
      throw new Error(`Image model "${params.model}" returned no image data.`);
    }
    return { imageUrl: imageSource, promptUsed: fullPrompt };
  }

  // Multimodal Chat Completions API for Gemini / OpenAI image models
  const imageParts = await buildPageImageParts(params.referencePages, 2);

  const userContent: Array<ContentPartText | ContentPartImage> = [
    {
      type: "text",
      text: `You are illustrating a single high-resolution animation keyframe for a picture book adaptation.
Study the attached reference book page(s) carefully. Your generated image MUST replicate the EXACT illustration medium, brush texture, ink linework, color palette, paper grain, lighting, and character proportions 1-to-1.
Generate ONLY the clean full-bleed illustration (no printed text, no borders, no watermarks).

${fullPrompt}`,
    },
    ...imageParts,
  ];

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    model: params.model,
    messages: [{ role: "user", content: userContent }],
    maxTokens: 1024,
    modalities: ["image", "text"],
    imageConfig: { aspect_ratio: params.aspectRatio },
  });

  const message = data?.choices?.[0]?.message;
  const imageSource = extractImageSourceFromMessage(message);

  if (!imageSource) {
    const textReply = typeof message?.content === "string" ? message.content.slice(0, 200) : "";
    throw new Error(
      `Model "${params.model}" did not return an image. Make sure an image-capable OpenRouter model (e.g. black-forest-labs/flux-3-1-image, qwen/qwen-image-3, or google/gemini-3.1-flash-lite-image) is selected in Settings. ${
        textReply ? `Model said: ${textReply}` : ""
      }`
    );
  }

  return { imageUrl: imageSource, promptUsed: fullPrompt };
}

export async function generateFrameWithGemini(params: {
  apiKey: string;
  model: string;
  frame: FrameBeat;
  styleBible: StyleBible | null;
  referencePages: ReferencePage[];
  aspectRatio: string;
}): Promise<{ imageUrl: string; promptUsed: string }> {
  if (!params.apiKey) {
    throw new Error(
      "Google AI Studio (Gemini) API key is not configured. Open Settings → Google AI Studio (Free) and paste your key from aistudio.google.com/apikey."
    );
  }

  const fullPrompt = buildFullFrameGenerationPrompt(params.frame, params.styleBible);
  const parts: Array<Record<string, unknown>> = [
    {
      text: `You are illustrating a single high-resolution animation keyframe for a picture book adaptation.
Study the attached reference book page(s) carefully. Your generated image MUST replicate the EXACT illustration medium, brush texture, ink linework, color palette, paper grain, lighting, and character proportions 1-to-1.
Generate ONLY the clean full-bleed illustration (no printed text, no borders, no watermarks).

${fullPrompt}`,
    },
  ];

  for (const page of params.referencePages.slice(0, 3)) {
    const dataUrl = await readAssetAsDataUrl(page.url);
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  async function callGemini(includeAspect: boolean) {
    const generationConfig: Record<string, unknown> = {
      responseModalities: ["IMAGE", "TEXT"],
    };
    if (includeAspect && params.aspectRatio) {
      generationConfig.imageConfig = { aspectRatio: params.aspectRatio };
    }
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    const text = await res.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Gemini API returned non-JSON (${res.status}): ${text.slice(0, 250)}`);
    }
    return { ok: res.ok, status: res.status, json, text };
  }

  let result = await callGemini(true);
  if (!result.ok && result.status === 400 && /imageConfig|aspectRatio/i.test(result.text)) {
    result = await callGemini(false);
  }
  if (!result.ok) {
    const msg = result.json?.error?.message || result.text.slice(0, 300);
    throw new Error(`Google AI Studio error (${result.status}): ${msg}`);
  }

  const candParts: any[] = result.json?.candidates?.[0]?.content?.parts || [];
  const imgPart = candParts.find((p) => p?.inlineData?.data);
  if (!imgPart) {
    const textPart = candParts.find((p) => p?.text)?.text || "";
    throw new Error(
      `Gemini model "${params.model}" did not return an image. ${
        textPart ? `Model said: ${String(textPart).slice(0, 180)}` : ""
      }`
    );
  }

  const mime = imgPart.inlineData.mimeType || "image/png";
  return {
    imageUrl: `data:${mime};base64,${imgPart.inlineData.data}`,
    promptUsed: fullPrompt,
  };
}

export async function generateFrameWithHuggingFace(params: {
  apiKey: string;
  model: string;
  frame: FrameBeat;
  styleBible: StyleBible | null;
  aspectRatio: string;
}): Promise<{ imageUrl: string; promptUsed: string }> {
  if (!params.apiKey) {
    throw new Error(
      "Hugging Face token is not configured. Open Settings → Hugging Face and paste your token from huggingface.co/settings/tokens."
    );
  }

  const fullPrompt = buildFullFrameGenerationPrompt(params.frame, params.styleBible);
  const [w, h] = aspectToDimensions(params.aspectRatio);

  // Discover live Inference Provider mapping (e.g. fal-ai or hf-inference) from HF Hub
  let providerName = "hf-inference";
  let providerId = params.model;
  try {
    const metaRes = await fetch(
      `https://huggingface.co/api/models/${params.model}?expand[]=inferenceProviderMapping`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (metaRes.ok) {
      const meta = await metaRes.json();
      const mapping = meta?.inferenceProviderMapping || {};
      if (mapping["fal-ai"]?.status === "live" && mapping["fal-ai"]?.providerId) {
        providerName = "fal-ai";
        providerId = mapping["fal-ai"].providerId;
      } else if (mapping["hf-inference"]?.status === "live" && mapping["hf-inference"]?.providerId) {
        providerName = "hf-inference";
        providerId = mapping["hf-inference"].providerId;
      }
    }
  } catch {
    // Fallback to hf-inference
  }

  if (providerName === "fal-ai") {
    const endpoint = `https://router.huggingface.co/fal-ai/${providerId}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: fullPrompt,
        image_size: { width: w, height: h },
      }),
      signal: AbortSignal.timeout(90_000),
    });

    const text = await response.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Hugging Face (${providerName}) returned non-JSON (${response.status}): ${text.slice(0, 250)}`);
    }
    if (!response.ok) {
      throw new Error(
        `Hugging Face error (${response.status}): ${json?.error || json?.message || text.slice(0, 250)}`
      );
    }
    const imgUrl = json?.images?.[0]?.url || json?.image?.url || json?.url;
    if (!imgUrl) {
      throw new Error(`Hugging Face (${params.model}) returned no image URL.`);
    }
    return { imageUrl: imgUrl, promptUsed: fullPrompt };
  }

  const endpoint = `https://router.huggingface.co/hf-inference/models/${providerId}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
      Accept: "image/png",
    },
    body: JSON.stringify({
      inputs: fullPrompt,
      parameters: { width: w, height: h },
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const errText = await response.text();
    let msg = errText.slice(0, 300);
    try {
      const parsed = JSON.parse(errText);
      msg = parsed.error || parsed.message || msg;
    } catch {}
    throw new Error(`Hugging Face error (${response.status}): ${msg}`);
  }

  const contentType = response.headers.get("content-type") || "image/png";
  if (!contentType.startsWith("image/")) {
    const errText = await response.text();
    throw new Error(`Hugging Face returned non-image response: ${errText.slice(0, 250)}`);
  }

  const buf = Buffer.from(await response.arrayBuffer());
  return {
    imageUrl: `data:${contentType};base64,${buf.toString("base64")}`,
    promptUsed: fullPrompt,
  };
}

export async function generateFrameWithPollinations(params: {
  model: string;
  frame: FrameBeat;
  styleBible: StyleBible | null;
  aspectRatio: string;
}): Promise<{ imageUrl: string; promptUsed: string }> {
  const fullPrompt = buildFullFrameGenerationPrompt(params.frame, params.styleBible);
  const [w, h] = aspectToDimensions(params.aspectRatio);

  // Build a crisp <= 900-char prompt for URL-based GET requests while keeping Style Bible + Frame details
  const compactParts: string[] = [];
  if (params.styleBible?.artMedium) {
    compactParts.push(`Children's picture book illustration in ${params.styleBible.artMedium}.`);
  } else {
    compactParts.push("Hand-painted 2D children's picture book illustration, warm painterly storybook art.");
  }
  if (params.styleBible?.styleLockPrompt) {
    compactParts.push(params.styleBible.styleLockPrompt.slice(0, 260));
  }
  const resolvedFrame = params.frame.framePromptTemplate.replace(
    /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    (full, key: string) => params.frame.placeholders?.[key]?.trim() || full
  );
  compactParts.push(resolvedFrame.slice(0, 480));
  compactParts.push("No text, no watermarks, clean full-bleed 2D book illustration.");

  const compactPrompt = compactParts.join(" ").replace(/\s+/g, " ").trim().slice(0, 900);
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    compactPrompt
  )}?width=${w}&height=${h}&model=${encodeURIComponent(params.model || "flux")}&seed=${seed}&nologo=true`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Pollinations error (${response.status}): ${errText.slice(0, 200)}`);
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Pollinations returned non-image response: ${errText.slice(0, 200)}`);
  }

  const buf = Buffer.from(await response.arrayBuffer());
  return {
    imageUrl: `data:${contentType};base64,${buf.toString("base64")}`,
    promptUsed: fullPrompt,
  };
}

export async function generateFrameWithAiHorde(params: {
  apiKey: string;
  model: string;
  frame: FrameBeat;
  styleBible: StyleBible | null;
  aspectRatio: string;
}): Promise<{ imageUrl: string; promptUsed: string }> {
  const fullPrompt = buildFullFrameGenerationPrompt(params.frame, params.styleBible);
  const resolvedFrame = params.frame.framePromptTemplate.replace(
    /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    (full, key: string) => params.frame.placeholders?.[key]?.trim() || full
  );

  const positiveParts: string[] = [];
  if (params.styleBible?.artMedium) {
    positiveParts.push(`Children's picture book illustration in ${params.styleBible.artMedium}.`);
  } else {
    positiveParts.push("Hand-painted 2D children's picture book illustration.");
  }
  if (params.styleBible?.styleLockPrompt) {
    positiveParts.push(params.styleBible.styleLockPrompt.slice(0, 300));
  }
  positiveParts.push(resolvedFrame);

  const negative =
    params.styleBible?.negativeConstraints ||
    "text, watermark, signature, 3D CGI, photorealistic, blurry, low quality";
  const hordePrompt = `${positiveParts.join(" ").replace(/\s+/g, " ").trim()} ### ${negative}`;

  // AI Horde anonymous tier works cleanly up to 768x512 (multiples of 64)
  const [rawW, rawH] = aspectToDimensions(params.aspectRatio);
  const scale = Math.min(1, 768 / Math.max(rawW, rawH));
  const width = Math.max(512, Math.round((rawW * scale) / 64) * 64);
  const height = Math.max(512, Math.round((rawH * scale) / 64) * 64);
  const isTurboOrSchnell = /schnell|turbo/i.test(params.model);
  const steps = isTurboOrSchnell ? 8 : 20;

  const key = params.apiKey?.trim() || "0000000000";
  const headers = {
    apikey: key,
    "Client-Agent": "Storyframe:1.0:local",
    "Content-Type": "application/json",
  };

  const submitRes = await fetch("https://aihorde.net/api/v2/generate/async", {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt: hordePrompt,
      models: [params.model || "AlbedoBase XL (SDXL)"],
      params: {
        width,
        height,
        steps,
        n: 1,
      },
      nsfw: false,
      censor_nsfw: true,
      r2: true,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const submitJson = await submitRes.json().catch(() => ({}));
  if (!submitRes.ok || !submitJson.id) {
    throw new Error(
      `AI Horde error (${submitRes.status}): ${submitJson.message || JSON.stringify(submitJson).slice(0, 200)}`
    );
  }

  const jobId: string = submitJson.id;
  const maxPolls = 45; // up to ~135s
  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const checkRes = await fetch(`https://aihorde.net/api/v2/generate/check/${jobId}`, {
      headers: { "Client-Agent": "Storyframe:1.0:local" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!checkRes.ok) continue;
    const check = await checkRes.json();
    if (check.faulted || !check.is_possible) {
      throw new Error(
        `AI Horde could not fulfill "${params.model}" right now (no worker available). Try another model or Free FLUX.`
      );
    }
    if (check.done) break;
  }

  const statusRes = await fetch(`https://aihorde.net/api/v2/generate/status/${jobId}`, {
    headers: { "Client-Agent": "Storyframe:1.0:local" },
    signal: AbortSignal.timeout(15_000),
  });
  const statusJson = await statusRes.json().catch(() => ({}));
  const gen = statusJson?.generations?.[0];
  if (!gen?.img) {
    throw new Error(
      `AI Horde job timed out in queue (ETA was long on anonymous tier). Tip: get a free key at aihorde.net/register for priority, or switch back to Free FLUX.`
    );
  }

  const imageUrl =
    gen.img.startsWith("http://") || gen.img.startsWith("https://")
      ? gen.img
      : `data:image/webp;base64,${gen.img}`;

  return { imageUrl, promptUsed: fullPrompt };
}

function aspectToDimensions(ratio: string): [number, number] {
  switch (ratio) {
    case "16:9":
      return [1024, 576];
    case "4:3":
      return [1024, 768];
    case "3:2":
      return [1024, 680];
    case "9:16":
      return [576, 1024];
    case "2:3":
      return [680, 1024];
    default:
      return [1024, 1024];
  }
}

function extractImageSourceFromMessage(message: any): string | null {
  if (!message) return null;

  // Standard OpenRouter normalized format: message.images[0].image_url.url
  if (Array.isArray(message.images) && message.images.length > 0) {
    const first = message.images[0];
    if (typeof first === "string") return first;
    if (first?.image_url?.url) return first.image_url.url;
    if (first?.url) return first.url;
    if (first?.b64_json) return `data:image/png;base64,${first.b64_json}`;
  }

  // Multimodal content array format
  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (part?.type === "image_url" && part?.image_url?.url) {
        return part.image_url.url;
      }
      if (part?.type === "image" && part?.url) {
        return part.url;
      }
    }
  }

  // Fallback: base64 data URI inside string content
  if (typeof message.content === "string") {
    const dataUriMatch = message.content.match(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/);
    if (dataUriMatch) return dataUriMatch[0];
  }

  return null;
}

export async function chatWithDirector(params: {
  apiKey: string;
  model: string;
  project: BookProject;
  chapter: Chapter | null;
  history: ChatMessage[];
  userMessage: string;
  authorName: string;
}): Promise<string> {
  const styleSummary = params.project.styleBible
    ? `Art Medium: ${params.project.styleBible.artMedium}
Linework & Texture: ${params.project.styleBible.lineworkAndTexture}
Style Lock: ${params.project.styleBible.styleLockPrompt}
Characters: ${params.project.styleBible.characters.map((c) => `${c.name} (${c.visualDescription})`).join("; ")}`
    : "No Style Bible decoded yet.";

  const chapterSummary = params.chapter
    ? `Active Chapter ${params.chapter.number}: "${params.chapter.title}"
Reference Pages: ${params.chapter.referencePages.length}
Digitized Story Summary: ${params.chapter.digitizedContent?.storySummary || "Not digitized yet"}
Rhymes Count: ${params.chapter.digitizedContent?.rhymes.length || 0}
Generated Frame Beats: ${params.chapter.frames
        .map(
          (f) =>
            `[Frame ${f.index}: ${f.title} | Rhyme: "${f.rhymeLine}" | Transition: ${f.transitionType}]`
        )
        .join("\n")}`
    : "No active chapter selected.";

  const systemPrompt = `You are the AI Director inside Storyframe, collaborating with a creative team digitizing the picture book "${params.project.title}".
Your mission: help the team preserve the book's art style 1-to-1, refine rhymes and pacing, sharpen frame generation prompts, scene/video motion prompts, and seamless transitions between frames.
Keep replies concise, actionable, and creative. When suggesting a revised prompt, format it clearly so the team can copy or apply it right away.

--- BOOK STYLE BIBLE ---
${styleSummary}

--- ACTIVE CHAPTER CONTEXT ---
${chapterSummary}`;

  const recentHistory = params.history.slice(-14).map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.role === "user" ? `[${m.authorName}]: ${m.content}` : m.content,
  }));

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    model: params.model,
    messages: [
      { role: "system", content: systemPrompt },
      ...recentHistory,
      { role: "user", content: `[${params.authorName}]: ${params.userMessage}` },
    ],
    temperature: 0.6,
    maxTokens: 1024,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("AI Director returned an empty response.");
  }
  return content.trim();
}
