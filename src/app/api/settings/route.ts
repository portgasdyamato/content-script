import { NextResponse } from "next/server";
import { readSettings, saveSettings, toPublicSettings } from "@/lib/storage";

export async function GET() {
  try {
    const settings = await readSettings();
    return NextResponse.json(toPublicSettings(settings));
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const updated = await saveSettings({
      openRouterApiKey:
        typeof body.openRouterApiKey === "string" ? body.openRouterApiKey : undefined,
      geminiApiKey: typeof body.geminiApiKey === "string" ? body.geminiApiKey : undefined,
      visionModel: typeof body.visionModel === "string" ? body.visionModel : undefined,
      defaultAspectRatio:
        typeof body.defaultAspectRatio === "string" ? body.defaultAspectRatio : undefined,
      promptTuning:
        body.promptTuning && typeof body.promptTuning === "object"
          ? body.promptTuning
          : undefined,
    });
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save settings" }, { status: 500 });
  }
}
