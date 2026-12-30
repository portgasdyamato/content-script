import { BookProject, Chapter, FrameBeat, StyleBible } from "./types";

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

export const MASTER_HYBRID_VISUAL_STYLE = {
  backgroundStyle:
    "Soft, airy hand-painted watercolor washes on subtle cold-press paper texture — pale pastel skies, misty wet-on-wet distant trees with feathered edges, rolling sage and meadow-green hills with delicate pigment blooms, loose organic wildflowers, and diffused warm daylight.",
  characterStyle:
    "Clean, polished 2D digital animation characters (NOT watercolor — no bleeding paint edges on characters): smooth matte soft-airbrush shading, crisp clean silhouettes with delicate muted brown outlines, appealing children's animation proportions (~1:3 head-to-body ratio), large expressive dark eyes with bright white catchlights, soft rosy cheeks, finely textured layered hair strands, and crisp clean clothing folds.",
  integrationRule:
    "Hybrid 2D animation look: crisp, clean soft-shaded 2D digital animation characters cleanly composited against a dreamy hand-painted watercolor landscape background. Full-bleed widescreen 2D animation video frame landscape. Strictly no text, no captions, no letters, no speech bubbles, no watermarks.",
};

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

export function buildFullStyleLockedFramePrompt(
  frame: FrameBeat,
  styleBible: StyleBible | null
): string {
  const resolvedFrame = resolvePromptTemplate(frame.framePromptTemplate, frame.placeholders);
  const parts: string[] = [];

  parts.push(
    `HYBRID 2D ANIMATION VISUAL STYLE LOCK:\n- BACKGROUND (Watercolor): ${MASTER_HYBRID_VISUAL_STYLE.backgroundStyle}\n- CHARACTERS (Clean 2D Digital Animation, NOT Watercolor): ${MASTER_HYBRID_VISUAL_STYLE.characterStyle}\n- COMPOSITION: ${MASTER_HYBRID_VISUAL_STYLE.integrationRule}`
  );

  if (styleBible) {
    if (styleBible.styleLockPrompt) {
      parts.push(`PROJECT STYLE NOTES:\n${styleBible.styleLockPrompt}`);
    }
    if (styleBible.colorPalette?.length) {
      const paletteLine = styleBible.colorPalette
        .map((c) => `${c.name} (${c.hex}) for ${c.usage}`)
        .join("; ");
      parts.push(`COLOR PALETTE: ${paletteLine}`);
    }
    if (styleBible.characters?.length) {
      const charsLine = styleBible.characters
        .map((ch) => `${ch.name}: ${ch.visualDescription} (${ch.clothing}; ${ch.distinctiveTraits})`)
        .join(" | ");
      parts.push(`CHARACTER CONSISTENCY: ${charsLine}`);
    }
  }

  parts.push(
    `VIDEO FRAME LANDSCAPE PROMPT (${frame.aspectRatio} widescreen, strictly no text, no captions, no letters, no watermarks):\n${resolvedFrame}`
  );

  if (styleBible?.negativeConstraints) {
    parts.push(
      `AVOID: watercolor wash on characters, messy paint bleed on faces, ${styleBible.negativeConstraints}`
    );
  } else {
    parts.push(
      "AVOID: watercolor wash on characters, messy paint bleed on faces, text, letters, subtitles, captions, speech bubbles, book borders, page edges, watermarks, 3D CGI"
    );
  }

  return parts.join("\n\n");
}

export function buildFullChapterAudioScript(
  frames: FrameBeat[],
  mode: "clean" | "timed" = "clean"
): string {
  if (!frames.length) return "";
  let elapsed = 0;
  const blocks: string[] = [];

  for (const frame of frames) {
    const raw = (frame.audioScript || frame.rhymeLine || "").trim();
    const startSec = elapsed;
    const dur = Number(frame.durationSeconds) || 5;
    elapsed += dur;
    if (!raw) continue;

    if (mode === "clean") {
      // Strip bracketed direction/SFX cues for clean TTS copy-paste (e.g. ElevenLabs)
      const spoken = raw.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
      if (spoken) blocks.push(spoken);
    } else {
      const mmss = (s: number) =>
        `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      const tag = `[${mmss(startSec)}–${mmss(elapsed)} | FR ${String(frame.index).padStart(2, "0")}${
        frame.subsceneCode ? ` · SC ${frame.sceneNumber || 1} · ${frame.subsceneCode}` : ""
      } — ${frame.title}]`;
      blocks.push(`${tag}\n${raw}`);
    }
  }

  return blocks.join("\n\n");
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
    lines.push("## 2. Storyline — Scenes & Subscenes");
    if (chapter.digitizedContent.storySummary) {
      lines.push(`**Chapter Summary:** ${chapter.digitizedContent.storySummary}`);
      lines.push("");
    }
    const scenes = chapter.digitizedContent.scenes || [];
    if (scenes.length > 0) {
      for (const scene of scenes) {
        lines.push(`### Scene ${scene.sceneNumber}: ${scene.title}`);
        lines.push(`*Setting:* ${scene.setting || "—"} | *Mood:* ${scene.mood || "—"}`);
        if (scene.summary) lines.push(scene.summary);
        lines.push("");
        for (const sub of scene.subscenes || []) {
          lines.push(`#### Subscene ${sub.code}: ${sub.title} (${sub.pageRef || "Book Page"})`);
          if (sub.storylineBeat) lines.push(`- **Storyline:** ${sub.storylineBeat}`);
          if (sub.rhymeLines) {
            lines.push("```text");
            lines.push(sub.rhymeLines);
            lines.push("```");
          }
          if (sub.visualAction) lines.push(`- **Visual Action:** ${sub.visualAction}`);
          if (sub.rhythmNotes) lines.push(`- **Narration / Rhythm:** ${sub.rhythmNotes}`);
          lines.push("");
        }
      }
    } else if (chapter.digitizedContent.rhymes?.length) {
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
    lines.push("## 3. Frame Generation & Scene-from-Frame Prompts");
    for (const frame of chapter.frames) {
      const resolvedFrame = resolvePromptTemplate(frame.framePromptTemplate, frame.placeholders);
      const resolvedScene = resolvePromptTemplate(frame.scenePromptTemplate, frame.placeholders);
      const sceneTag = frame.subsceneCode
        ? ` [Scene ${frame.sceneNumber || 1} · Subscene ${frame.subsceneCode}]`
        : "";
      lines.push(`### Frame ${String(frame.index).padStart(2, "0")}: ${frame.title}${sceneTag}`);
      if (frame.storylineBeat) lines.push(`- **Storyline Beat:** ${frame.storylineBeat}`);
      if (frame.rhymeLine) lines.push(`- **Rhyme / Narration:** "${frame.rhymeLine}"`);
      lines.push(
        `- **Duration:** ${frame.durationSeconds}s | **Aspect Ratio:** ${frame.aspectRatio} | **Camera:** ${frame.cameraMovement} | **Transition:** ${frame.transitionType}`
      );
      lines.push("");
      lines.push("#### 1. Frame Generation Prompt (Video Frame Landscape — No Text)");
      lines.push(resolvedFrame);
      lines.push("");
      lines.push("#### 2. Scene & Transition Prompt (Image-to-Video From This Frame — No Text)");
      lines.push(resolvedScene);
      lines.push("");
      if (frame.audioScript || frame.rhymeLine) {
        lines.push("#### 3. Audio / Voiceover Script");
        lines.push(frame.audioScript || frame.rhymeLine);
        lines.push("");
      }
    }

    const fullVo = buildFullChapterAudioScript(chapter.frames, "timed");
    if (fullVo) {
      lines.push("## 4. Full Chapter Master Audio Script");
      lines.push("```text");
      lines.push(fullVo);
      lines.push("```");
      lines.push("");
    }
  }

  return lines.join("\n");
}
