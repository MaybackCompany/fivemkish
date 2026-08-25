import type { ReactNode } from "react";
import styles from "./operational-pages.module.css";

export function OperationalPageShell({ children }: { children: ReactNode }) {
  return (
    <div className={`landing-page-shell fcm-marketing-scope ${styles.shell}`}>
      <div className={`lv2-root lv3-root ${styles.root}`}>
        {children}
      </div>
    </div>
  );
}
