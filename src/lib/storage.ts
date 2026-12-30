import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { del, get, list, put } from "@vercel/blob";
import {
  AppSettings,
  BookProject,
  DatabaseSchema,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_PROMPT_TUNING,
  DEFAULT_VISION_MODEL,
  PromptTuningConfig,
  PublicAppSettings,
} from "./types";

const USE_BLOB = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const BLOB_DB_PREFIX = "storyframe/db/v-";
const BLOB_SETTINGS_PREFIX = "storyframe/settings/v-";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "storyframe-data")
    : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const SETTINGS_PATH = path.join(DATA_DIR, "settings.json");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

async function atomicWriteJson(filePath: string, data: unknown) {
  await ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, filePath);
}

/**
 * Strongly-consistent JSON reads on Vercel Blob:
 * Instead of overwriting a single cached URL, every write creates a unique immutable
 * timestamped blob (`v-<paddedTimestamp>-<rand>.json`), and reads use `list()` (which
 * hits the Blob index directly with zero CDN staleness) to fetch the latest immutable URL.
 */
async function readLatestBlobJson<T>(prefix: string, legacyPathname?: string): Promise<T | null> {
  try {
    const { blobs } = await list({ prefix, limit: 25 });
    if (blobs && blobs.length > 0) {
      const sorted = [...blobs].sort((a, b) => b.pathname.localeCompare(a.pathname));
      const latest = sorted[0];
      const res = await fetch(latest.url, { cache: "no-store" });
      if (res.ok) return (await res.json()) as T;
    }
    // Seamless migration fallback from pre-versioned blob path
    if (legacyPathname) {
      const legacy = await get(legacyPathname, { access: "public", useCache: false });
      if (legacy && legacy.statusCode === 200 && legacy.stream) {
        const text = await new Response(legacy.stream).text();
        return JSON.parse(text) as T;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function writeVersionedBlobJson(prefix: string, data: unknown): Promise<void> {
  const ts = String(Date.now()).padStart(15, "0");
  const rand = crypto.randomBytes(4).toString("hex");
  const pathname = `${prefix}${ts}-${rand}.json`;

  await put(pathname, JSON.stringify(data, null, 2), {
    access: "public",
    addRandomSuffix: false,
    contentType: "application/json",
  });

  // Prune older snapshots (keep latest 4) without blocking the response
  list({ prefix, limit: 30 })
    .then(({ blobs }) => {
      if (blobs.length <= 4) return;
      const sorted = [...blobs].sort((a, b) => b.pathname.localeCompare(a.pathname));
      const toDelete = sorted.slice(4).map((b) => b.url);
      if (toDelete.length > 0) return del(toDelete);
    })
    .catch(() => {});
}

export async function readDb(): Promise<DatabaseSchema> {
  if (USE_BLOB) {
    const parsed = await readLatestBlobJson<DatabaseSchema>(BLOB_DB_PREFIX, "storyframe/db.json");
    if (!parsed || !Array.isArray(parsed.projects)) {
      return { projects: [] };
    }
    return parsed;
  }

  await ensureDir(DATA_DIR);
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || !Array.isArray(parsed.projects)) {
      return { projects: [] };
    }
    return parsed;
  } catch {
    return { projects: [] };
  }
}

export async function mutateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = await readDb();
    const result = await mutator(db);
    if (USE_BLOB) {
      await writeVersionedBlobJson(BLOB_DB_PREFIX, db);
    } else {
      await atomicWriteJson(DB_PATH, db);
    }
    return result;
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.catch(() => {});
  return next;
}

export async function getProject(projectId: string): Promise<BookProject | null> {
  const db = await readDb();
  return db.projects.find((p) => p.id === projectId) ?? null;
}

const RETIRED_VISION_MODELS = new Set([
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
]);

function maskKey(key: string): string {
  if (!key) return "";
  return key.length > 10 ? `${key.slice(0, 6)}...${key.slice(-4)}` : "••••••";
}

function normalizePromptTuning(
  raw?: Partial<PromptTuningConfig> | null
): PromptTuningConfig {
  const temp = Number(raw?.temperature);
  const detail =
    raw?.detailLevel === "concise" ||
    raw?.detailLevel === "balanced" ||
    raw?.detailLevel === "rich"
      ? raw.detailLevel
      : DEFAULT_PROMPT_TUNING.detailLevel;

  return {
    backgroundStyle:
      typeof raw?.backgroundStyle === "string" && raw.backgroundStyle.trim()
        ? raw.backgroundStyle.trim()
        : DEFAULT_PROMPT_TUNING.backgroundStyle,
    characterStyle:
      typeof raw?.characterStyle === "string" && raw.characterStyle.trim()
        ? raw.characterStyle.trim()
        : DEFAULT_PROMPT_TUNING.characterStyle,
    customInstructions:
      typeof raw?.customInstructions === "string"
        ? raw.customInstructions.trim()
        : DEFAULT_PROMPT_TUNING.customInstructions,
    bannedWords:
      typeof raw?.bannedWords === "string" && raw.bannedWords.trim()
        ? raw.bannedWords.trim()
        : DEFAULT_PROMPT_TUNING.bannedWords,
    temperature: Number.isFinite(temp)
      ? Math.min(1, Math.max(0.05, temp))
      : DEFAULT_PROMPT_TUNING.temperature,
    detailLevel: detail,
  };
}

export async function readSettings(): Promise<AppSettings> {
  const envKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  const envGemini = process.env.GEMINI_API_KEY?.trim() || "";

  let parsed: Partial<AppSettings> | null = null;
  if (USE_BLOB) {
    parsed = await readLatestBlobJson<Partial<AppSettings>>(
      BLOB_SETTINGS_PREFIX,
      "storyframe/settings.json"
    );
  } else {
    await ensureDir(DATA_DIR);
    try {
      const raw = await fs.readFile(SETTINGS_PATH, "utf8");
      parsed = JSON.parse(raw) as Partial<AppSettings>;
    } catch {
      parsed = null;
    }
  }

  const rawVision = parsed?.visionModel?.trim() || DEFAULT_VISION_MODEL;
  return {
    openRouterApiKey: parsed?.openRouterApiKey?.trim() || envKey,
    geminiApiKey: parsed?.geminiApiKey?.trim() || envGemini,
    visionModel: RETIRED_VISION_MODELS.has(rawVision) ? DEFAULT_VISION_MODEL : rawVision,
    defaultAspectRatio: parsed?.defaultAspectRatio?.trim() || DEFAULT_ASPECT_RATIO,
    promptTuning: normalizePromptTuning(parsed?.promptTuning),
  };
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<PublicAppSettings> {
  const current = await readSettings();
  const next: AppSettings = {
    openRouterApiKey:
      partial.openRouterApiKey !== undefined
        ? partial.openRouterApiKey.trim()
        : current.openRouterApiKey,
    geminiApiKey:
      partial.geminiApiKey !== undefined ? partial.geminiApiKey.trim() : current.geminiApiKey,
    visionModel: partial.visionModel?.trim() || current.visionModel,
    defaultAspectRatio: partial.defaultAspectRatio?.trim() || current.defaultAspectRatio,
    promptTuning: partial.promptTuning
      ? normalizePromptTuning({ ...current.promptTuning, ...partial.promptTuning })
      : current.promptTuning,
  };
  if (USE_BLOB) {
    await writeVersionedBlobJson(BLOB_SETTINGS_PREFIX, next);
  } else {
    await atomicWriteJson(SETTINGS_PATH, next);
  }
  return toPublicSettings(next);
}

export function toPublicSettings(settings: AppSettings): PublicAppSettings {
  const envKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  const activeKey = settings.openRouterApiKey || envKey;
  const activeGemini = settings.geminiApiKey || process.env.GEMINI_API_KEY?.trim() || "";
  return {
    hasApiKey: Boolean(activeKey),
    maskedApiKey: maskKey(activeKey),
    envKeyActive: Boolean(envKey && !settings.openRouterApiKey),
    hasGeminiKey: Boolean(activeGemini),
    maskedGeminiKey: maskKey(activeGemini),
    visionModel: settings.visionModel,
    defaultAspectRatio: settings.defaultAspectRatio,
    promptTuning: settings.promptTuning,
  };
}

export async function saveUploadedPage(params: {
  projectId: string;
  chapterId: string;
  buffer: Buffer;
  originalName: string;
  mimeType: string;
}): Promise<{ id: string; filename: string; url: string; relativePath: string }> {
  const id = crypto.randomUUID();
  const ext = getSafeExtension(params.originalName, params.mimeType);
  const filename = `${id}.${ext}`;
  const relativePath = `uploads/${params.projectId}/${params.chapterId}/${filename}`;

  if (USE_BLOB) {
    const blob = await put(`storyframe/${relativePath}`, params.buffer, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: params.mimeType || "image/jpeg",
    });
    return {
      id,
      filename,
      relativePath,
      url: blob.url,
    };
  }

  const targetDir = path.join(UPLOADS_DIR, params.projectId, params.chapterId);
  await ensureDir(targetDir);
  const fullPath = path.join(targetDir, filename);
  await fs.writeFile(fullPath, params.buffer);
  return {
    id,
    filename,
    relativePath,
    url: `/api/files/${relativePath}`,
  };
}

export async function readAssetAsDataUrl(assetUrl: string): Promise<string> {
  if (assetUrl.startsWith("http://") || assetUrl.startsWith("https://")) {
    const res = await fetch(assetUrl, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Failed to fetch reference page (${res.status})`);
    }
    const contentType = res.headers.get("content-type") || "image/png";
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${contentType};base64,${buf.toString("base64")}`;
  }

  const rel = assetUrl.replace(/^\/api\/files\//, "");
  const fullPath = resolveSafeDataPath(rel);
  const buf = await fs.readFile(fullPath);
  const ext = path.extname(fullPath).toLowerCase().replace(".", "");
  const mime =
    ext === "jpg" || ext === "jpeg"
      ? "image/jpeg"
      : ext === "webp"
      ? "image/webp"
      : ext === "gif"
      ? "image/gif"
      : "image/png";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export async function deleteAssetFile(assetUrl: string): Promise<void> {
  try {
    if (USE_BLOB && (assetUrl.startsWith("http://") || assetUrl.startsWith("https://"))) {
      await del(assetUrl);
      return;
    }
    const rel = assetUrl.replace(/^\/api\/files\//, "");
    const fullPath = resolveSafeDataPath(rel);
    await fs.unlink(fullPath);
  } catch {
    // Ignore if already deleted
  }
}

export function resolveSafeDataPath(relativePath: string): string {
  const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(DATA_DIR, normalized);
  const resolvedDataDir = path.resolve(DATA_DIR);
  if (!fullPath.startsWith(resolvedDataDir + path.sep)) {
    throw new Error("Invalid file path");
  }
  return fullPath;
}

function getSafeExtension(originalName: string, mimeType: string): string {
  const lowerMime = mimeType.toLowerCase();
  if (lowerMime.includes("jpeg") || lowerMime.includes("jpg")) return "jpg";
  if (lowerMime.includes("webp")) return "webp";
  if (lowerMime.includes("gif")) return "gif";
  if (lowerMime.includes("heic")) return "heic";
  if (lowerMime.includes("heif")) return "heif";
  if (lowerMime.includes("png")) return "png";
  const ext = path.extname(originalName).replace(".", "").toLowerCase();
  if (["png", "jpg", "jpeg", "webp", "gif", "heic", "heif"].includes(ext)) {
    return ext === "jpeg" ? "jpg" : ext;
  }
  return "png";
}
