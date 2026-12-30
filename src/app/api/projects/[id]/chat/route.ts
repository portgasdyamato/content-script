import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getProject, mutateDb, readSettings } from "@/lib/storage";
import { chatWithDirector } from "@/lib/openrouter";
import { ChatMessage } from "@/lib/types";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const content = String(body.content || "").trim();
    const authorName = String(body.authorName || "Team Member").trim() || "Team Member";
    const chapterId = typeof body.chapterId === "string" ? body.chapterId : undefined;

    if (!content) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    const [project, settings] = await Promise.all([getProject(id), readSettings()]);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const chapter = chapterId
      ? project.chapters.find((c) => c.id === chapterId) || null
      : project.chapters[0] || null;

    const reply = await chatWithDirector({
      apiKey: settings.openRouterApiKey,
      geminiApiKey: settings.geminiApiKey,
      model: settings.visionModel,
      project,
      chapter,
      history: project.chatMessages,
      userMessage: content,
      authorName,
    });

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      authorName,
      chapterId,
      content,
      createdAt: now,
    };
    const aiMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      authorName: "AI Director",
      chapterId,
      content: reply,
      createdAt: new Date(Date.now() + 1).toISOString(),
    };

    const updated = await mutateDb((db) => {
      const proj = db.projects.find((p) => p.id === id);
      if (!proj) return null;
      proj.chatMessages.push(userMsg, aiMsg);
      proj.updatedAt = aiMsg.createdAt;
      return proj;
    });

    return NextResponse.json({ project: updated, messages: [userMsg, aiMsg] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Chat request failed" }, { status: 500 });
  }
}
