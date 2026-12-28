import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveSafeDataPath } from "@/lib/storage";

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: segments } = await context.params;
    const rel = segments.join("/");
    if (!rel.startsWith("uploads/") && !rel.startsWith("generated/")) {
      return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
    }
    const fullPath = resolveSafeDataPath(rel);
    const data = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_MAP[ext] || "application/octet-stream";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
