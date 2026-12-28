import { NextResponse } from "next/server";
import { getProject, mutateDb } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const project = await getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load project" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const updated = await mutateDb((db) => {
      const project = db.projects.find((p) => p.id === id);
      if (!project) return null;

      if (typeof body.title === "string") project.title = body.title.trim();
      if (typeof body.author === "string") project.author = body.author.trim();
      if (typeof body.ageGroup === "string") project.ageGroup = body.ageGroup.trim();
      if (typeof body.description === "string") project.description = body.description.trim();
      if (body.styleBible !== undefined) project.styleBible = body.styleBible;
      project.updatedAt = new Date().toISOString();
      return project;
    });

    if (!updated) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update project" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const removed = await mutateDb((db) => {
      const idx = db.projects.findIndex((p) => p.id === id);
      if (idx === -1) return false;
      db.projects.splice(idx, 1);
      return true;
    });
    if (!removed) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete project" }, { status: 500 });
  }
}
