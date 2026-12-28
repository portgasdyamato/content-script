import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/storage";
import { Chapter } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const now = new Date().toISOString();

    const result = await mutateDb((db) => {
      const project = db.projects.find((p) => p.id === id);
      if (!project) return null;

      const nextNum =
        project.chapters.length > 0
          ? Math.max(...project.chapters.map((c) => c.number)) + 1
          : 1;

      const chapter: Chapter = {
        id: crypto.randomUUID(),
        number: nextNum,
        title: String(body.title || `Chapter ${nextNum}`).trim() || `Chapter ${nextNum}`,
        notes: String(body.notes || "").trim(),
        referencePages: [],
        digitizedContent: null,
        frames: [],
        createdBy: String(body.createdBy || "Team Member").trim() || "Team Member",
        createdAt: now,
        updatedAt: now,
      };

      project.chapters.push(chapter);
      project.updatedAt = now;
      return { project, chapter };
    });

    if (!result) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to create chapter" }, { status: 500 });
  }
}
