"use client";

// URL-driven shell for the lead record drawer. The pipeline page is a server
// component (?lead=id), so closing is a navigation, not a React callback — this
// client wrapper bridges the CrmDrawer kit's onClose to router navigation and
// renders the server-built body as children.

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CrmDrawer, DrawerHeader } from "../_ui/CrmDrawer";
import type { Tone } from "../_ui/cells";

export default function LeadDrawerShell({
  initials,
  eyebrow,
  name,
  meta,
  status,
  children,
}: {
  initials: string;
  eyebrow: string;
  name: string;
  meta?: string;
  status: { label: string; tone: Tone };
  children: ReactNode;
}) {
  const router = useRouter();
  const close = () => router.push("/admin/pipeline");
  return (
    <CrmDrawer open onClose={close}>
      <DrawerHeader
        initials={initials}
        eyebrow={eyebrow}
        name={name}
        meta={meta}
        status={status}
        onClose={close}
      />
      {children}
    </CrmDrawer>
  );
}

