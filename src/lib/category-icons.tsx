import {
  MessageSquare,
  Package,
  HelpCircle,
  Palette,
  BookOpen,
  Server,
  DollarSign,
  Megaphone,
  Circle,
} from "lucide-react";

/**
 * Maps category emoji strings (from the database) to Lucide icon components.
 * Falls back to a generic Circle icon for unknown emoji.
 */
export function getCategoryIcon(
  emoji: string,
  className = "h-4 w-4",
): React.ReactNode {
  const iconMap: Record<string, React.ReactNode> = {
    "\u{1F4AC}": <MessageSquare className={className} />,
    "\u{1F4E6}": <Package className={className} />,
    "\u{1F198}": <HelpCircle className={className} />,
    "\u{1F3A8}": <Palette className={className} />,
    "\u{1F4DA}": <BookOpen className={className} />,
    "\u{1F5A5}\uFE0F": <Server className={className} />,
    "\u{1F4B0}": <DollarSign className={className} />,
    "\u{1F4E2}": <Megaphone className={className} />,
  };
  return iconMap[emoji] ?? <Circle className={className} />;
}

