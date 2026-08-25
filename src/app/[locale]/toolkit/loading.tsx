import { MemberShell } from "@/components/account/MemberShell";
import { LoadingState } from "@/components/ui/LoadingState";

export default function ToolkitLoading() {
  return (
    <MemberShell>
      <LoadingState size="page" label="Loading tools..." />
    </MemberShell>
  );
}
