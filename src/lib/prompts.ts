import { BookProject, Chapter, FrameBeat, StyleBible } from "./types";

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

export function extractPlaceholderKeys(...templates: string[]): string[] {
  const keys = new Set<string>();
  for (const tpl of templates) {
    if (!tpl) continue;
    let match: RegExpExecArray | null;
    const regex = new RegExp(PLACEHOLDER_REGEX.source, "g");
    while ((match = regex.exec(tpl)) !== null) {
      keys.add(match[1]);
    }
  }
  return Array.from(keys);
}

export function resolvePromptTemplate(
  template: string,
  placeholders: Record<string, string>
): string {
  if (!template) return "";
  return template.replace(PLACEHOLDER_REGEX, (full, key: string) => {
    const value = placeholders?.[key];
    return value && value.trim().length > 0 ? value.trim() : full;
  });
}

export function buildFullFrameGenerationPrompt(
  frame: FrameBeat,
  styleBible: StyleBible | null
): string {
  const resolvedFrame = resolvePromptTemplate(frame.framePromptTemplate, frame.placeholders);
  const parts: string[] = [];

  if (styleBible) {
    parts.push(
      `MASTER ART STYLE LOCK (MUST MATCH REFERENCE ILLUSTRATIONS 1-TO-1):\n${styleBible.styleLockPrompt}`
    );
    if (styleBible.artMedium) {
      parts.push(`MEDIUM & TECHNIQUE: ${styleBible.artMedium}. ${styleBible.lineworkAndTexture}`);
    }
    if (styleBible.colorPalette?.length) {
      const paletteLine = styleBible.colorPalette
        .map((c) => `${c.name} (${c.hex}) for ${c.usage}`)
        .join("; ");
      parts.push(`EXACT COLOR PALETTE: ${paletteLine}`);
    }
    if (styleBible.characters?.length) {
      const charsLine = styleBible.characters
        .map((ch) => `${ch.name}: ${ch.visualDescription} (${ch.clothing}; ${ch.distinctiveTraits})`)
        .join(" | ");
      parts.push(`CHARACTER CONSISTENCY: ${charsLine}`);
    }
  }

  parts.push(`SCENE FRAME SPECIFICATION:\n${resolvedFrame}`);

  if (frame.rhymeLine) {
    parts.push(`STORY BEAT / RHYME CONTEXT: "${frame.rhymeLine}"`);
  }

  if (styleBible?.negativeConstraints) {
    parts.push(`STRICTLY AVOID: ${styleBible.negativeConstraints}`);
  }

  parts.push(
    "CRITICAL INSTRUCTION: Preserve the exact hand-crafted illustration style, brush/ink texture, paper grain, proportions, and character designs shown in the attached reference book pages. Do NOT render text, speech bubbles, watermarks, or page borders unless explicitly requested."
  );

  return parts.join("\n\n");
}

export function formatChapterExportMarkdown(project: BookProject, chapter: Chapter): string {
  const lines: string[] = [];
  lines.push(`# ${project.title} — Chapter ${chapter.number}: ${chapter.title}`);
  lines.push(`*Author:* ${project.author || "—"} | *Age Group:* ${project.ageGroup || "—"}`);
  lines.push("");

  if (project.styleBible) {
    lines.push("## 1. Master Art Style Bible (1-to-1 Lock)");
    lines.push(`- **Art Medium:** ${project.styleBible.artMedium}`);
    lines.push(`- **Linework & Texture:** ${project.styleBible.lineworkAndTexture}`);
    lines.push(`- **Lighting & Mood:** ${project.styleBible.lightingAndMood}`);
    lines.push(`- **Composition Rules:** ${project.styleBible.compositionRules}`);
    if (project.styleBible.colorPalette.length > 0) {
      lines.push(
        `- **Color Palette:** ${project.styleBible.colorPalette
          .map((c) => `${c.name} (\`${c.hex}\` — ${c.usage})`)
          .join(", ")}`
      );
    }
    lines.push("");
    lines.push("**Master Style-Lock Directive:**");
    lines.push(`> ${project.styleBible.styleLockPrompt}`);
    lines.push("");
    if (project.styleBible.negativeConstraints) {
      lines.push(`**Avoid:** ${project.styleBible.negativeConstraints}`);
      lines.push("");
    }
    if (project.styleBible.characters.length > 0) {
      lines.push("### Characters");
      for (const ch of project.styleBible.characters) {
        lines.push(
          `- **${ch.name}**: ${ch.visualDescription} | Clothing: ${ch.clothing} | Traits: ${ch.distinctiveTraits}`
        );
      }
      lines.push("");
    }
  }

  if (chapter.digitizedContent) {
    lines.push("## 2. Digitized Storyline & Rhymes");
    if (chapter.digitizedContent.storySummary) {
      lines.push(`**Summary:** ${chapter.digitizedContent.storySummary}`);
      lines.push("");
    }
    if (chapter.digitizedContent.rhymes.length > 0) {
      for (const stanza of chapter.digitizedContent.rhymes) {
        lines.push(`### Stanza ${stanza.stanzaNumber} (${stanza.pageRef || "Book Page"})`);
        lines.push("```text");
        lines.push(stanza.text);
        lines.push("```");
        if (stanza.rhythmNotes) lines.push(`*Rhythm/Delivery:* ${stanza.rhythmNotes}`);
        if (stanza.visualCue) lines.push(`*Visual Cue:* ${stanza.visualCue}`);
        lines.push("");
      }
    }
  }

  if (chapter.frames.length > 0) {
    lines.push("## 3. Frame-by-Frame Production Prompts");
    for (const frame of chapter.frames) {
      const resolvedFrame = resolvePromptTemplate(frame.framePromptTemplate, frame.placeholders);
      const resolvedScene = resolvePromptTemplate(frame.scenePromptTemplate, frame.placeholders);
      const resolvedTrans = resolvePromptTemplate(frame.transitionPromptTemplate, frame.placeholders);
      lines.push(`### Frame ${String(frame.index).padStart(2, "0")}: ${frame.title}`);
      lines.push(
        `- **Rhyme / Beat:** "${frame.rhymeLine}"\n- **Duration:** ${frame.durationSeconds}s | **Aspect Ratio:** ${frame.aspectRatio} | **Camera:** ${frame.cameraMovement} | **Transition:** ${frame.transitionType}`
      );
      lines.push("");
      lines.push("#### Frame Generation Prompt (Image)");
      lines.push(resolvedFrame);
      lines.push("");
      lines.push("#### Scene Generation Prompt (Video / Animation)");
      lines.push(resolvedScene);
      lines.push("");
      lines.push("#### Transition Prompt (To Next Frame)");
      lines.push(resolvedTrans);
      lines.push("");
    }
  }

  return lines.join("\n");
}
