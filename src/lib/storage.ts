import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  AppSettings,
  BookProject,
  DatabaseSchema,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_VISION_MODEL,
  PublicAppSettings,
} from "./types";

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

export async function readDb(): Promise<DatabaseSchema> {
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
    await atomicWriteJson(DB_PATH, db);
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

export async function readSettings(): Promise<AppSettings> {
  await ensureDir(DATA_DIR);
  const envKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  try {
    const raw = await fs.readFile(SETTINGS_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawVision = parsed.visionModel?.trim() || DEFAULT_VISION_MODEL;
    return {
      openRouterApiKey: parsed.openRouterApiKey?.trim() || envKey,
      visionModel: RETIRED_VISION_MODELS.has(rawVision) ? DEFAULT_VISION_MODEL : rawVision,
      defaultAspectRatio: parsed.defaultAspectRatio?.trim() || DEFAULT_ASPECT_RATIO,
    };
  } catch {
    return {
      openRouterApiKey: envKey,
      visionModel: DEFAULT_VISION_MODEL,
      defaultAspectRatio: DEFAULT_ASPECT_RATIO,
    };
  }
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<PublicAppSettings> {
  const current = await readSettings();
  const next: AppSettings = {
    openRouterApiKey:
      partial.openRouterApiKey !== undefined
        ? partial.openRouterApiKey.trim()
        : current.openRouterApiKey,
    visionModel: partial.visionModel?.trim() || current.visionModel,
    defaultAspectRatio: partial.defaultAspectRatio?.trim() || current.defaultAspectRatio,
  };
  await atomicWriteJson(SETTINGS_PATH, next);
  return toPublicSettings(next);
}

export function toPublicSettings(settings: AppSettings): PublicAppSettings {
  const envKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  const activeKey = settings.openRouterApiKey || envKey;
  return {
    hasApiKey: Boolean(activeKey),
    maskedApiKey: maskKey(activeKey),
    envKeyActive: Boolean(envKey && !settings.openRouterApiKey),
    visionModel: settings.visionModel,
    defaultAspectRatio: settings.defaultAspectRatio,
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
  const targetDir = path.join(UPLOADS_DIR, params.projectId, params.chapterId);
  await ensureDir(targetDir);
  const fullPath = path.join(targetDir, filename);
  await fs.writeFile(fullPath, params.buffer);
  const relativePath = `uploads/${params.projectId}/${params.chapterId}/${filename}`;
  return {
    id,
    filename,
    relativePath,
    url: `/api/files/${relativePath}`,
  };
}

export async function readAssetAsDataUrl(assetUrl: string): Promise<string> {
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
  if (lowerMime.includes("png")) return "png";
  const ext = path.extname(originalName).replace(".", "").toLowerCase();
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return ext === "jpeg" ? "jpg" : ext;
  return "png";
}
