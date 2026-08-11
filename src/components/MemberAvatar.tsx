import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type AvatarSize = "sm" | "md" | "lg" | "xl";

interface SizeTokens {
  avatar: string;
  online: string;
}

const SIZE_TOKENS: Record<AvatarSize, SizeTokens> = {
  sm: { avatar: "size-7", online: "size-2.5" },
  md: { avatar: "size-10", online: "size-3" },
  lg: { avatar: "size-11", online: "size-3" },
  xl: { avatar: "size-20", online: "size-3.5" },
};

interface MemberAvatarProps {
  /** Avatar image URL; falls back to the name initial when absent. */
  src?: string | null;
  /** Display name, used for alt text and the fallback initial. */
  name: string;
  size?: AvatarSize;
  /** Show a green online indicator in the top-right corner. */
  online?: boolean;
  className?: string;
}

export function MemberAvatar({
  src,
  name,
  size = "md",
  online = false,
  className,
}: MemberAvatarProps) {
  const tokens = SIZE_TOKENS[size];
  const initial = name.charAt(0).toUpperCase();

  return (
    <div className={cn("relative shrink-0", className)}>
      <Avatar className={cn(tokens.avatar, "bg-muted")}>
        {src ? <AvatarImage src={src} alt={name} /> : null}
        <AvatarFallback className="font-semibold text-muted-foreground">
          {initial}
        </AvatarFallback>
      </Avatar>

      {online ? (
        <span
          className={cn(
            "absolute -top-0.5 -right-0.5 rounded-full border-2 border-card bg-success",
            tokens.online,
          )}
          aria-label="Online"
        />
      ) : null}
    </div>
  );
}

