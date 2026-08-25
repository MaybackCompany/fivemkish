import type { ReactNode } from "react";
import { Navbar, type NavbarProps } from "@/components/Navbar";
import { cn } from "@/lib/utils";

interface MemberShellProps {
  children: ReactNode;
  className?: string;
  navigation?: NavbarProps;
}

/**
 * Shared boundary for retained member and customer routes.
 *
 * The data attribute activates the product-density V3 token scope while the
 * shared navbar supplies theme, locale, search, notifications and account
 * controls. Data loading, permissions and route-specific main content remain
 * owned by each page.
 */
export function MemberShell({
  children,
  className,
  navigation,
}: MemberShellProps) {
  return (
    <div
      data-surface="app"
      className={cn(
        "fcm-member-scope member-shell min-h-screen bg-background text-foreground",
        className,
      )}
    >
      <Navbar {...navigation} />
      {children}
    </div>
  );
}
