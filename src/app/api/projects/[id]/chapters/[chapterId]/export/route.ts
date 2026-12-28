import { NextResponse } from "next/server";
import { getProject } from "@/lib/storage";
import { formatChapterExportMarkdown } from "@/lib/prompts";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "md";

    const project = await getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const chapter = project.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }

    const safeSlug = `${project.title}-ch${chapter.number}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (format === "json") {
      return new NextResponse(
        JSON.stringify({ project: { title: project.title, styleBible: project.styleBible }, chapter }, null, 2),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="${safeSlug}-prompts.json"`,
          },
        }
      );
    }

    const md = formatChapterExportMarkdown(project, chapter);
    return new NextResponse(md, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-script.md"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Export failed" }, { status: 500 });
  }
}
