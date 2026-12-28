import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mutateDb, readDb } from "@/lib/storage";
import { BookProject } from "@/lib/types";

export async function GET() {
  try {
    const db = await readDb();
    const sorted = [...db.projects].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return NextResponse.json({ projects: sorted });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list projects" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Book title is required" }, { status: 400 });
    }
    const now = new Date().toISOString();
    const createdBy = String(body.createdBy || "Team Member").trim() || "Team Member";
    const firstChapterTitle = String(body.firstChapterTitle || "Chapter 1").trim() || "Chapter 1";

    const project: BookProject = {
      id: crypto.randomUUID(),
      title,
      author: String(body.author || "").trim(),
      ageGroup: String(body.ageGroup || "Ages 3–7").trim(),
      description: String(body.description || "").trim(),
      styleBible: null,
      chapters: [
        {
          id: crypto.randomUUID(),
          number: 1,
          title: firstChapterTitle,
          notes: "",
          referencePages: [],
          digitizedContent: null,
          frames: [],
          createdBy,
          createdAt: now,
          updatedAt: now,
        },
      ],
      chatMessages: [
        {
          id: crypto.randomUUID(),
          role: "assistant",
          authorName: "AI Director",
          content: `Welcome to **${title}**! Upload up to 10 reference pages for ${firstChapterTitle}, then decode the book's Art Style Bible and digitize the rhymes. I'll help your team keep the art style 1-to-1 across every frame and transition.`,
          createdAt: now,
        },
      ],
      createdBy,
      createdAt: now,
      updatedAt: now,
    };

    await mutateDb((db) => {
      db.projects.unshift(project);
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to create project" }, { status: 500 });
  }
}
