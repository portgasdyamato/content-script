import crypto from "node:crypto";
import {
  BookProject,
  Chapter,
  ChatMessage,
  DEFAULT_PROMPT_TUNING,
  DigitizedContent,
  FrameBeat,
  PromptTuningConfig,
  ReferencePage,
  StoryScene,
  StyleBible,
} from "./types";
import { readAssetAsDataUrl } from "./storage";
import { MASTER_HYBRID_VISUAL_STYLE } from "./prompts";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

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

interface ContentPartText {
  type: "text";
  text: string;
}

interface ContentPartImage {
  type: "image_url";
  image_url: { url: string };
}

type MessageContent = string | Array<ContentPartText | ContentPartImage>;

function messagesContainImages(
  messages: Array<{ role: string; content: MessageContent }>
): boolean {
  return messages.some(
    (m) => Array.isArray(m.content) && m.content.some((part) => part.type === "image_url")
  );
}

async function callGeminiDirect(params: {
  geminiApiKey: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: MessageContent }>;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}) {
  const systemMsg = params.messages.find((m) => m.role === "system");
  const systemText =
    typeof systemMsg?.content === "string"
      ? systemMsg.content
      : Array.isArray(systemMsg?.content)
      ? systemMsg.content
          .filter((p): p is ContentPartText => p.type === "text")
          .map((p) => p.text)
          .join("\n")
      : "";

  const contents = params.messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const role = m.role === "assistant" ? "model" : "user";
      const parts: Array<Record<string, unknown>> = [];
      if (typeof m.content === "string") {
        parts.push({ text: m.content });
      } else if (Array.isArray(m.content)) {
        for (const p of m.content) {
          if (p.type === "text") {
            parts.push({ text: p.text });
          } else if (p.type === "image_url" && p.image_url?.url) {
            const match = p.image_url.url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
            if (match) {
              parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
            }
          }
        }
      }
      return { role, parts };
    });

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: Math.max(params.maxTokens ?? 2400, 3000),
  };
  if (typeof params.temperature === "number") {
    generationConfig.temperature = params.temperature;
  }
  if (params.jsonMode) {
    generationConfig.responseMimeType = "application/json";
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig,
  };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      params.geminiApiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    }
  );

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Gemini fallback error (${res.status}): ${text.slice(0, 250)}`);
  }
  const json = JSON.parse(text);
  const outParts: any[] = json?.candidates?.[0]?.content?.parts || [];
  const replyText = outParts
    .filter((p) => typeof p?.text === "string" && !p?.thought)
    .map((p) => p.text)
    .join("");
  if (!replyText.trim()) {
    throw new Error("Gemini fallback returned an empty response.");
  }
  return {
    choices: [{ message: { role: "assistant", content: replyText } }],
  };
}

async function callOpenRouter(params: {
  apiKey: string;
  geminiApiKey?: string;
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: MessageContent }>;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  _retried402?: boolean;
  _triedModels?: string[];
}): Promise<any> {
  const effectiveGeminiKey = params.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";
  const isFreeModel = params.model.endsWith(":free") || params.model === "openrouter/free";
  const hasImages = messagesContainImages(params.messages);

  // If the user has a Gemini API key and is on a rate-limited :free OpenRouter vision model,
  // use direct Gemini 2.5 Flash immediately for fast, 429-free vision & structured JSON!
  if (effectiveGeminiKey && (isFreeModel || !params.apiKey)) {
    try {
      return await callGeminiDirect({
        geminiApiKey: effectiveGeminiKey,
        messages: params.messages,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
        jsonMode: params.jsonMode,
      });
    } catch {
      if (!params.apiKey) {
        throw new Error(
          "Gemini API call failed and no OpenRouter API key is configured. Check your keys in Settings."
        );
      }
      // Otherwise fall through to OpenRouter
    }
  }

  if (!params.apiKey) {
    throw new Error(
      "No API key configured. Click Settings in the top bar and add your OpenRouter or Google Gemini API key."
    );
  }

  const fallbackPool = hasImages ? FREE_VISION_FALLBACKS : FREE_TEXT_FALLBACKS;

  const body: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    max_tokens: params.maxTokens ?? 2400,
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
      signal: AbortSignal.timeout(isFreeModel ? 24_000 : 50_000),
    });
    text = await response.text();
  } catch (fetchErr: any) {
    if (isFreeModel) {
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
    throw new Error(
      `OpenRouter request timed out or failed: ${fetchErr?.message || "Network error"}`
    );
  }

  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`OpenRouter returned non-JSON (${response.status}): ${text.slice(0, 300)}`);
  }

  if (!response.ok) {
    const errMsg = String(json?.error?.message || json?.message || text.slice(0, 300));

    if (response.status === 402 && !params._retried402) {
      const affordMatch = errMsg.match(/can only afford\s+(\d+)/i);
      if (affordMatch) {
        const affordable = Number(affordMatch[1]);
        const safeCap = Math.max(512, affordable - 128);
        if (affordable >= 512 && safeCap < (params.maxTokens ?? 2400)) {
          return callOpenRouter({
            ...params,
            maxTokens: safeCap,
            _retried402: true,
          });
        }
      }
    }

    const isTransientProviderError = [429, 502, 503, 504].includes(response.status);
    if (isFreeModel && isTransientProviderError) {
      const tried = new Set([...(params._triedModels || []), params.model]);
      const nextFallback = fallbackPool.find((m) => !tried.has(m));
      if (nextFallback) {
        return callOpenRouter({
          ...params,
          model: nextFallback,
          _triedModels: Array.from(tried),
        });
      }
      if (effectiveGeminiKey) {
        return callGeminiDirect({
          geminiApiKey: effectiveGeminiKey,
          messages: params.messages,
          temperature: params.temperature,
          maxTokens: params.maxTokens,
          jsonMode: params.jsonMode,
        });
      }
    }

    throw new Error(`OpenRouter error (${response.status}): ${errMsg}`);
  }

  const msgContent = json?.choices?.[0]?.message?.content;
  if (isFreeModel && (typeof msgContent !== "string" || !msgContent.trim())) {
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
  maxPages = 5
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
  geminiApiKey?: string;
  model: string;
  pages: ReferencePage[];
  bookTitle: string;
  decodedBy: string;
  promptTuning?: PromptTuningConfig;
}): Promise<StyleBible> {
  const imageParts = await buildPageImageParts(params.pages, 2);
  const tuning = params.promptTuning || DEFAULT_PROMPT_TUNING;

  const systemPrompt = `You are a master 2D animation art director and visual style decoder.
Analyze the uploaded reference illustrations and produce an Art Style Bible tailored to our MANDATORY HYBRID 2D ANIMATION VISUAL STYLE:
- BACKGROUNDS / ENVIRONMENTS MUST ALWAYS BE: ${tuning.backgroundStyle}
- CHARACTERS MUST ALWAYS BE (NOT watercolor): ${tuning.characterStyle}
- INTEGRATION: ${MASTER_HYBRID_VISUAL_STYLE.integrationRule}
- BANNED WORDS / CONSTRAINTS: ${tuning.bannedWords}
${tuning.customInstructions ? `- CUSTOM DIRECTOR INSTRUCTIONS: ${tuning.customInstructions}` : ""}

Extract the specific character designs, outfits, and color palette from the uploaded pages, while enforcing the hybrid visual style above!
Return ONLY valid JSON matching this exact schema:
{
  "artMedium": "Exact 2D illustration/animation medium (e.g. hand-painted 2D watercolor animation with soft sepia ink outlines)",
  "colorPalette": [
    { "name": "Warm Honey Ochre", "hex": "#D9A441", "usage": "Sunlight accents and character scarf" }
  ],
  "lineworkAndTexture": "Detailed description of brush strokes, ink weight, surface texture, edges",
  "lightingAndMood": "Ambient lighting direction, shadow softness, emotional warmth, atmosphere",
  "compositionRules": "Widescreen landscape framing habits, perspective, depth layering, focal hierarchy",
  "typographyAndLayout": "Visual layout and staging notes (strictly no overlaid text on video frames)",
  "characters": [
    {
      "name": "Character Name or Role",
      "visualDescription": "Age/species, facial features, proportions, hair/fur, silhouette",
      "clothing": "Exact outfit pieces and accessories",
      "colors": "Signature colors tied to this character",
      "distinctiveTraits": "Unmistakable visual anchors to preserve across every video frame"
    }
  ],
  "styleLockPrompt": "A dense, reusable 3-5 sentence master 2D animation style directive for widescreen video frame landscape generation that locks 1-to-1 to this exact art medium, brush texture, palette, and character proportions. Strictly no text, no captions, no borders.",
  "negativeConstraints": "Comma-separated list of artifacts to forbid: text, typography, letters, subtitles, captions, speech bubbles, book borders, page edges, watermarks, 3D CGI, photorealistic photography, glossy plastic lighting"
}`;

  const userParts: Array<ContentPartText | ContentPartImage> = [
    {
      type: "text",
      text: `Book Title: "${params.bookTitle}". Decode the complete 1-to-1 Art Style Bible from these reference page(s). Include 5-8 exact hex color swatches and every recurring character visible.`,
    },
    ...imageParts,
  ];

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    geminiApiKey: params.geminiApiKey,
    model: params.model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userParts },
    ],
    temperature: 0.3,
    maxTokens: 2000,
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
      "text, letters, subtitles, captions, speech bubbles, watermarks, book borders, page edges, 3D CGI, photorealistic photography, glossy plastic lighting",
    decodedAt: new Date().toISOString(),
    decodedBy: params.decodedBy,
  };
}

export async function digitizeChapterFromPages(params: {
  apiKey: string;
  geminiApiKey?: string;
  model: string;
  pages: ReferencePage[];
  bookTitle: string;
  chapterTitle: string;
  digitizedBy: string;
}): Promise<DigitizedContent> {
  const imageParts = await buildPageImageParts(params.pages, 5);

  const systemPrompt = `You are a children's picture-book story director and scriptwriter.
Examine all uploaded reference pages for this chapter.
1. Transcribe the printed story text and rhymes verbatim in reading order.
2. Structure the entire chapter's storyline clearly into **Scenes** (major narrative moments/locations) and **Subscenes** (1A, 1B, 2A, 2B... individual visual shots/beats ready to become frames and animated scenes).

Return ONLY valid JSON matching this exact schema:
{
  "storySummary": "2-3 sentence narrative summary of this chapter",
  "fullText": "Complete cleaned digital transcription of the chapter text and rhymes in reading order",
  "scenes": [
    {
      "sceneNumber": 1,
      "title": "Scene title (e.g. The Lion Calls a Jungle Council)",
      "setting": "Location & time of day",
      "mood": "Emotional tone and atmosphere",
      "summary": "1-2 sentence overview of what happens in this scene",
      "subscenes": [
        {
          "code": "1A",
          "title": "Short subscene shot title",
          "storylineBeat": "Clear 1-2 sentence storyline description of what happens in this exact subscene",
          "rhymeLines": "Exact rhyme lines or dialogue for this subscene (preserve original language/rhymes verbatim)",
          "rhythmNotes": "Narration pacing, tone, or pause cue",
          "visualAction": "Concrete visual action happening in the illustration for this subscene",
          "pageRef": "Page 1"
        }
      ]
    }
  ]
}`;

  const userParts: Array<ContentPartText | ContentPartImage> = [
    {
      type: "text",
      text: `Book: "${params.bookTitle}" | Chapter: "${params.chapterTitle}". Digitize the text/rhymes and write the structured storyline organized into Scenes and Subscenes from these ${params.pages.length} reference page(s).`,
    },
    ...imageParts,
  ];

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    geminiApiKey: params.geminiApiKey,
    model: params.model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userParts },
    ],
    temperature: 0.25,
    maxTokens: 2800,
    jsonMode: true,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Empty response from OpenRouter during chapter digitization.");
  }

  const parsed = extractJsonFromText<Partial<DigitizedContent>>(content);
  const scenes: StoryScene[] = Array.isArray(parsed.scenes)
    ? parsed.scenes.map((sc, sIdx) => ({
        id: sc.id || crypto.randomUUID(),
        sceneNumber: sc.sceneNumber ?? sIdx + 1,
        title: sc.title || `Scene ${sIdx + 1}`,
        setting: sc.setting || "",
        mood: sc.mood || "",
        summary: sc.summary || "",
        subscenes: Array.isArray(sc.subscenes)
          ? sc.subscenes.map((sub, subIdx) => ({
              id: sub.id || crypto.randomUUID(),
              code: sub.code || `${sIdx + 1}${String.fromCharCode(65 + subIdx)}`,
              title: sub.title || `Subscene ${sIdx + 1}${String.fromCharCode(65 + subIdx)}`,
              storylineBeat: sub.storylineBeat || "",
              rhymeLines: sub.rhymeLines || "",
              rhythmNotes: sub.rhythmNotes || "",
              visualAction: sub.visualAction || "",
              pageRef: sub.pageRef || `Page ${sIdx + 1}`,
            }))
          : [],
      }))
    : [];

  return {
    storySummary: parsed.storySummary || "",
    fullText: parsed.fullText || "",
    scenes,
    rhymes: Array.isArray(parsed.rhymes) ? parsed.rhymes : [],
    digitizedAt: new Date().toISOString(),
    digitizedBy: params.digitizedBy,
  };
}

export async function generateChapterPrompts(params: {
  apiKey: string;
  geminiApiKey?: string;
  model: string;
  project: BookProject;
  chapter: Chapter;
  beatCount?: number;
  aspectRatio: string;
  promptTuning?: PromptTuningConfig;
}): Promise<FrameBeat[]> {
  const tuning = params.promptTuning || DEFAULT_PROMPT_TUNING;
  const needsImages = !params.chapter.digitizedContent;
  const imageParts = needsImages ? await buildPageImageParts(params.chapter.referencePages, 2) : [];

  const detailDirective =
    tuning.detailLevel === "concise"
      ? "Keep each prompt crisp and concise (2 tight sentences)."
      : tuning.detailLevel === "rich"
      ? "Write rich, cinematic, highly detailed prompts (4-5 vivid sentences each)."
      : "Write balanced, production-ready prompts (2-4 vivid sentences each).";

  const styleContext = params.project.styleBible
    ? JSON.stringify(params.project.styleBible, null, 2)
    : "No Style Bible decoded yet — describe a warm, consistent hand-crafted 2D animation art style matching the chapter's visual cues.";

  const storyContext = params.chapter.digitizedContent
    ? JSON.stringify(params.chapter.digitizedContent, null, 2)
    : "No digitized storyline yet — infer scenes, subscenes, and story beats directly from the attached reference pages.";

  const hasScenes = Boolean(params.chapter.digitizedContent?.scenes?.length);
  const targetBeatsInstruction =
    params.beatCount && params.beatCount > 0
      ? `Produce exactly ${params.beatCount} sequential frame beats covering the chapter's scenes and subscenes.`
      : hasScenes
      ? "Produce 1 frame beat for EVERY subscene in the chapter's Scenes & Subscenes breakdown, keeping exact sceneNumber and subsceneCode alignment."
      : "Produce 4 to 6 sequential frame beats organized into Scenes & Subscenes covering the entire chapter.";

  const systemPrompt = `You are a senior 2D animation director and AI video prompt engineer turning stories into widescreen animated videos.

MANDATORY HYBRID VISUAL STYLE (MUST APPLY TO EVERY SINGLE FRAME AND SCENE PROMPT):
- BACKGROUND / ENVIRONMENT: ${tuning.backgroundStyle}
- CHARACTERS (NEVER watercolor): ${tuning.characterStyle}
- INTEGRATION: ${MASTER_HYBRID_VISUAL_STYLE.integrationRule}
${tuning.customInstructions ? `- CUSTOM DIRECTOR FINE-TUNING: ${tuning.customInstructions}` : ""}

STRICT RULES (MUST FOLLOW IN EVERY PROMPT):
- NEVER use any of these banned terms or artifacts: ${tuning.bannedWords}
- ALWAYS frame still image prompts explicitly as a "video frame landscape" (full-bleed widescreen 2D animation video frame in landscape orientation).
- ALWAYS enforce "no text, no captions, no letters, no speech bubbles, no watermarks" on both frames and videos.
- INCLUDE the transition directly at the end of "scenePromptTemplate" (do NOT generate a separate transition prompt).
- ${detailDirective}

For EVERY subscene/frame in the chapter:
1. "framePromptTemplate" (Prompt for Generating the Frame — Still Image):
   - Start with or explicitly include "2D animation video frame landscape" in widescreen full-bleed framing.
   - Apply the Background Style and Character Style rules above with exact pose, expression, and placement.
   - End with "No text, no captions, no watermarks."
   - Include 2-4 editable {{placeholder}} tokens (e.g. {{character_pose}}, {{lighting_accent}}, {{background_detail}}).
2. "scenePromptTemplate" (Prompt for Generating the Scene + Transition FROM that Frame — Image-to-Video):
   - Written explicitly to animate starting FROM the generated video frame landscape above.
   - Describe smooth 2D character animation over the gently breathing watercolor background, camera motion ({{camera_move}}), environmental motion, and strictly no text on the video.
   - End with the seamless cinematic transition into the next subscene's frame (e.g. "Transition smoothly via {{transition_move}} into the next scene."). For the final frame, end with a gentle closing pull-back and soft fade out.
3. "audioScript" (Voiceover / Audio Narration Script for this Frame — ready for TTS or voice actor):
   - Write the exact spoken narration / rhyme / dialogue for this frame synced to its durationSeconds (preserving the story's original language and rhymes verbatim if present).
   - Prefix with a brief delivery cue in square brackets like [Warm, cheerful narrator] and optional subtle ambient cue like [SFX: gentle birdsong].
4. "placeholders": JSON object mapping EVERY {{placeholder_name}} used to a vivid default value.

Return ONLY valid JSON:
{
  "frames": [
    {
      "index": 1,
      "sceneNumber": 1,
      "sceneTitle": "Scene title",
      "subsceneCode": "1A",
      "title": "Short evocative frame title",
      "storylineBeat": "1-sentence storyline action for this subscene",
      "rhymeLine": "The exact rhyme line(s) or narration for this frame",
      "durationSeconds": 5,
      "cameraMovement": "e.g. Slow gentle push-in",
      "transitionType": "e.g. Soft cross-dissolve / Smooth pan right / Match-cut",
      "framePromptTemplate": "2D animation video frame landscape ...",
      "scenePromptTemplate": "Starting from this video frame landscape, ... Transition smoothly via ...",
      "audioScript": "[Warm narrator, gentle pace] ... [SFX: soft morning breeze]",
      "placeholders": {
        "character_pose": "...",
        "camera_move": "...",
        "transition_move": "..."
      }
    }
  ]
}`;

  const promptBody = `Book: "${params.project.title}" | Chapter ${params.chapter.number}: "${params.chapter.title}"
Target Aspect Ratio: ${params.aspectRatio}
${targetBeatsInstruction}

--- ART STYLE BIBLE ---
${styleContext}

--- STORYLINE (SCENES, SUBSCENES & RHYMES) ---
${storyContext}`;

  const userContent: MessageContent =
    imageParts.length > 0 ? [{ type: "text", text: promptBody }, ...imageParts] : promptBody;

  const preferredModel =
    !needsImages && params.model.endsWith(":free")
      ? "nvidia/nemotron-3.5-lightning:free"
      : params.model;

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    geminiApiKey: params.geminiApiKey,
    model: preferredModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    temperature: tuning.temperature,
    maxTokens: 4096,
    jsonMode: true,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Empty response from OpenRouter during prompt generation.");
  }

  const parsed = extractJsonFromText<{ frames?: Array<Partial<FrameBeat>> }>(content);

  return (parsed.frames || []).map((f, idx) => ({
    id: crypto.randomUUID(),
    index: f.index ?? idx + 1,
    sceneNumber: f.sceneNumber ?? 1,
    sceneTitle: f.sceneTitle || `Scene ${f.sceneNumber ?? 1}`,
    subsceneCode: f.subsceneCode || `${f.sceneNumber ?? 1}${String.fromCharCode(65 + (idx % 26))}`,
    title: f.title || `Frame ${idx + 1}`,
    storylineBeat: f.storylineBeat || "",
    rhymeLine: f.rhymeLine || "",
    durationSeconds: Number(f.durationSeconds) || 5,
    aspectRatio: params.aspectRatio,
    cameraMovement: f.cameraMovement || "Gentle push-in",
    transitionType: f.transitionType || "Soft cross-dissolve",
    framePromptTemplate: f.framePromptTemplate || "",
    scenePromptTemplate: f.scenePromptTemplate || "",
    transitionPromptTemplate: "",
    audioScript: f.audioScript || f.rhymeLine || "",
    placeholders:
      f.placeholders && typeof f.placeholders === "object"
        ? (f.placeholders as Record<string, string>)
        : {},
  }));
}

export async function chatWithDirector(params: {
  apiKey: string;
  geminiApiKey?: string;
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
Characters: ${params.project.styleBible.characters
        .map((c) => `${c.name} (${c.visualDescription})`)
        .join("; ")}`
    : "No Style Bible decoded yet.";

  const chapterSummary = params.chapter
    ? `Active Chapter ${params.chapter.number}: "${params.chapter.title}"
Reference Pages: ${params.chapter.referencePages.length}
Story Summary: ${params.chapter.digitizedContent?.storySummary || "Not written yet"}
Scenes: ${params.chapter.digitizedContent?.scenes?.length || 0}
Generated Frame Prompts: ${params.chapter.frames
        .map(
          (f) =>
            `[Frame ${f.index} (${f.subsceneCode || "—"}): ${f.title} | Rhyme: "${f.rhymeLine}"]`
        )
        .join("\n")}`
    : "No active chapter selected.";

  const systemPrompt = `You are the AI Director inside Storyframe, collaborating with a creative team adapting the picture book "${params.project.title}".
Your mission: help the team write crisp scene & subscene storylines, preserve the book's art style 1-to-1 in frame generation prompts, craft image-to-video scene generation prompts animated from each frame, and polish transitions.
Keep replies concise, actionable, and copy-ready.

--- BOOK STYLE BIBLE ---
${styleSummary}

--- ACTIVE CHAPTER CONTEXT ---
${chapterSummary}`;

  const recentHistory = params.history.slice(-14).map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.role === "user" ? `[${m.authorName}]: ${m.content}` : m.content,
  }));

  const preferredModel = params.model.endsWith(":free")
    ? "nvidia/nemotron-3.5-lightning:free"
    : params.model;

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    geminiApiKey: params.geminiApiKey,
    model: preferredModel,
    messages: [
      { role: "system", content: systemPrompt },
      ...recentHistory,
      { role: "user", content: `[${params.authorName}]: ${params.userMessage}` },
    ],
    temperature: 0.6,
    maxTokens: 1200,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("AI Director returned an empty response.");
  }
  return content.trim();
}

export async function polishPromptSelection(params: {
  apiKey: string;
  geminiApiKey?: string;
  model: string;
  project: BookProject;
  selectedText: string;
  fullPrompt: string;
  fieldType: "frame" | "scene" | "transition" | "audio";
  instruction: string;
  promptTuning?: PromptTuningConfig;
}): Promise<string> {
  const tuning = params.promptTuning || DEFAULT_PROMPT_TUNING;
  const styleHint = params.project.styleBible
    ? `Art Medium: ${params.project.styleBible.artMedium}. Style Lock: ${params.project.styleBible.styleLockPrompt}`
    : "2D hand-crafted animation video frame landscape style.";

  const fieldLabel =
    params.fieldType === "audio"
      ? "Audio / Voiceover Narration Script (for TTS or voice actor)"
      : params.fieldType === "frame"
      ? "Frame Generation Prompt (still 2D animation video frame landscape, no text)"
      : "Scene & Transition Generation Prompt (image-to-video animated from the frame, including the closing transition, no text)";

  const systemPrompt = `You are a precision 2D animation video prompt editor for "${params.project.title}".
The user highlighted a specific span of text inside a ${fieldLabel} and asked you to update or polish ONLY that highlighted span.
Rules:
- Return ONLY the exact replacement text for the highlighted span — no quotes, no markdown fences, no commentary, no preamble.
- NEVER use banned terms: ${tuning.bannedWords}
- Enforce background style: ${tuning.backgroundStyle}
- Enforce character style: ${tuning.characterStyle}
${tuning.customInstructions ? `- Follow custom direction: ${tuning.customInstructions}` : ""}
- Preserve any {{placeholder}} tokens if they still fit, and match the grammatical flow of the surrounding prompt.
- Style context: ${styleHint}`;

  const userPrompt = `--- FULL PROMPT CONTEXT ---
${params.fullPrompt}

--- HIGHLIGHTED SELECTION TO REPLACE ---
${params.selectedText}

--- USER INSTRUCTION ---
${params.instruction || "Polish and improve clarity, visual precision, and cinematic flow."}

Return ONLY the replacement text for the highlighted selection:`;

  const preferredModel = params.model.endsWith(":free")
    ? "nvidia/nemotron-3.5-lightning:free"
    : params.model;

  const data = await callOpenRouter({
    apiKey: params.apiKey,
    geminiApiKey: params.geminiApiKey,
    model: preferredModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.45,
    maxTokens: 600,
  });

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("AI returned an empty rewrite.");
  }
  return content.trim().replace(/^["'`]+|["'`]+$/g, "");
}
