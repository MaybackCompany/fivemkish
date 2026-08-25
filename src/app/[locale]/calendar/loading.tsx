import { LoadingState } from "@/components/ui/LoadingState";
import { MemberShell } from "@/components/account/MemberShell";

export default function CalendarLoading() {
  return (
    <MemberShell>
      <LoadingState size="page" label="Loading calendar..." />
    </MemberShell>
  );
}
