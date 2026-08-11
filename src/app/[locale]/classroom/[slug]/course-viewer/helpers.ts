import { createElement } from "react";
import {
  Code2,
  FileText,
  Heading1,
  ImageIcon,
  Lightbulb,
  Link2,
  Minus,
  MonitorPlay,
  Paperclip,
  Type,
} from "lucide-react";
import type { BlockTypeOption, ContentBlock, Lesson, VideoType } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

export const BLOCK_TYPES: BlockTypeOption[] = [
  { type: "video", icon: createElement(MonitorPlay, { className: "h-4 w-4" }), label: "Video" },
  { type: "text", icon: createElement(Type, { className: "h-4 w-4" }), label: "Text" },
  { type: "image", icon: createElement(ImageIcon, { className: "h-4 w-4" }), label: "Image" },
  { type: "code", icon: createElement(Code2, { className: "h-4 w-4" }), label: "Code" },
  { type: "file", icon: createElement(Paperclip, { className: "h-4 w-4" }), label: "File / Resource" },
  { type: "reference", icon: createElement(Link2, { className: "h-4 w-4" }), label: "Reference" },
  { type: "transcript", icon: createElement(FileText, { className: "h-4 w-4" }), label: "Transcript" },
  { type: "callout", icon: createElement(Lightbulb, { className: "h-4 w-4" }), label: "Callout / SOP" },
  { type: "heading", icon: createElement(Heading1, { className: "h-4 w-4" }), label: "Heading" },
  { type: "divider", icon: createElement(Minus, { className: "h-4 w-4" }), label: "Divider" },
];

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function getEmbedUrl(url: string): string {
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
  if (loomMatch) return `https://www.loom.com/embed/${loomMatch[1]}`;
  return url;
}

export function detectVideoType(url: string): VideoType {
  if (/youtube\.com|youtu\.be/.test(url)) return "youtube";
  if (/loom\.com/.test(url)) return "loom";
  return "other";
}

export function getAutoThumbnail(lesson: Lesson): string | null {
  // Check blocks for video URL first
  try {
    const blocks: ContentBlock[] = JSON.parse(lesson.blocksJson || "[]");
    for (const b of blocks) {
      if (b.type === "video" && typeof b.data.url === "string") {
        const url = b.data.url;
        const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/mqdefault.jpg`;
        const loomMatch = url.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/);
        if (loomMatch) return `/api/loom-thumbnail?id=${loomMatch[1]}`;
      }
    }
  } catch { /* ignore */ }
  // Fallback to legacy videoUrl
  if (lesson.videoUrl) {
    const ytMatch = lesson.videoUrl.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/mqdefault.jpg`;
    const loomMatch = lesson.videoUrl.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/);
    if (loomMatch) return `/api/loom-thumbnail?id=${loomMatch[1]}`;
  }
  return null;
}

