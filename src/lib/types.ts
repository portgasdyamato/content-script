export interface ColorSwatch {
  name: string;
  hex: string;
  usage: string;
}

export interface CharacterSheet {
  id: string;
  name: string;
  visualDescription: string;
  clothing: string;
  colors: string;
  distinctiveTraits: string;
}

export interface StyleBible {
  artMedium: string;
  colorPalette: ColorSwatch[];
  lineworkAndTexture: string;
  lightingAndMood: string;
  compositionRules: string;
  typographyAndLayout: string;
  characters: CharacterSheet[];
  styleLockPrompt: string;
  negativeConstraints: string;
  decodedAt: string;
  decodedBy: string;
}

export interface ReferencePage {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  pageNumber: number;
  caption: string;
  uploadedBy: string;
  uploadedAt: string;
  url: string;
}

export interface RhymeStanza {
  id: string;
  stanzaNumber: number;
  text: string;
  rhymeScheme: string;
  rhythmNotes: string;
  visualCue: string;
  pageRef: string;
}

export interface DigitizedContent {
  storySummary: string;
  fullText: string;
  rhymes: RhymeStanza[];
  digitizedAt: string;
  digitizedBy: string;
}

export interface GeneratedFrameImage {
  id: string;
  filename: string;
  url: string;
  promptUsed: string;
  model: string;
  aspectRatio: string;
  referencePageIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface FrameBeat {
  id: string;
  index: number;
  title: string;
  rhymeLine: string;
  durationSeconds: number;
  aspectRatio: string;
  cameraMovement: string;
  transitionType: string;
  framePromptTemplate: string;
  scenePromptTemplate: string;
  transitionPromptTemplate: string;
  placeholders: Record<string, string>;
  referencePageIds: string[];
  generatedImages: GeneratedFrameImage[];
  activeImageId: string | null;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  notes: string;
  referencePages: ReferencePage[];
  digitizedContent: DigitizedContent | null;
  frames: FrameBeat[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  authorName: string;
  chapterId?: string;
  content: string;
  createdAt: string;
}

export interface BookProject {
  id: string;
  title: string;
  author: string;
  ageGroup: string;
  description: string;
  styleBible: StyleBible | null;
  chapters: Chapter[];
  chatMessages: ChatMessage[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  openRouterApiKey: string;
  visionModel: string;
  imageModel: string;
  defaultAspectRatio: string;
}

export interface PublicAppSettings {
  hasApiKey: boolean;
  maskedApiKey: string;
  envKeyActive: boolean;
  visionModel: string;
  imageModel: string;
  defaultAspectRatio: string;
}

export interface DatabaseSchema {
  projects: BookProject[];
}

export const DEFAULT_VISION_MODEL = "google/gemini-2.5-flash";
export const DEFAULT_IMAGE_MODEL = "google/gemini-2.5-flash-image-preview";
export const DEFAULT_ASPECT_RATIO = "16:9";

export const RECOMMENDED_VISION_MODELS = [
  { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash (Fast & Accurate Vision)" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro (Deep Style Analysis)" },
  { id: "openai/gpt-4o", label: "OpenAI GPT-4o (Multimodal Vision)" },
  { id: "anthropic/claude-sonnet-4", label: "Claude Sonnet 4 (Nuanced Writing & Vision)" },
];

export const RECOMMENDED_IMAGE_MODELS = [
  { id: "google/gemini-2.5-flash-image-preview", label: "Gemini 2.5 Flash Image (Nano Banana — 1-to-1 Style Lock)" },
  { id: "google/gemini-3-pro-image-preview", label: "Gemini 3 Pro Image (High-Detail Style Lock)" },
  { id: "openai/gpt-image-1", label: "OpenAI GPT Image 1" },
];

export const ASPECT_RATIOS = ["16:9", "4:3", "3:2", "1:1", "9:16", "2:3"];
