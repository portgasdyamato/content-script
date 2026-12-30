import { NextResponse } from "next/server";
import { getProject, readSettings } from "@/lib/storage";
import { polishPromptSelection } from "@/lib/openrouter";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const selectedText = String(body.selectedText || "").trim();
    const fullPrompt = String(body.fullPrompt || "");
    const instruction = String(body.instruction || "").trim();
    const fieldType =
      body.fieldType === "scene" ||
      body.fieldType === "transition" ||
      body.fieldType === "audio"
        ? body.fieldType
        : "frame";

    if (!selectedText) {
      return NextResponse.json({ error: "No text selected to polish." }, { status: 400 });
    }

    const [project, settings] = await Promise.all([getProject(id), readSettings()]);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const replacement = await polishPromptSelection({
      apiKey: settings.openRouterApiKey,
      geminiApiKey: settings.geminiApiKey,
      model: settings.visionModel,
      project,
      selectedText,
      fullPrompt,
      fieldType,
      instruction,
      promptTuning: settings.promptTuning,
    });

    return NextResponse.json({ replacement });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to polish selected text" },
      { status: 500 }
    );
  }
}
