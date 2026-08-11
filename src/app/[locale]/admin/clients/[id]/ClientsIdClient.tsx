"use client";

import { useParams } from "next/navigation";
import { Client360 } from "@/components/admin/Client360";

export default function ClientDetailPage() {
  const params = useParams();
  const clientId = params.id as string;
  return <Client360 clientId={clientId} />;
}

