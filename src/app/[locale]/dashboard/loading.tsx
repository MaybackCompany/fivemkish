import { LoadingState } from "@/components/ui/LoadingState";
import { MemberShell } from "@/components/account/MemberShell";

export default function DashboardLoading() {
  return (
    <MemberShell>
      <LoadingState size="page" label="Loading your dashboard..." />
    </MemberShell>
  );
}
