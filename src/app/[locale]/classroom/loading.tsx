import { LoadingState } from "@/components/ui/LoadingState";
import { ClassroomForgeShell } from "@/components/classroom-forge/ClassroomForgeShell";

export default function ClassroomLoading() {
  return (
    <ClassroomForgeShell>
      <LoadingState size="page" label="Loading courses..." />
    </ClassroomForgeShell>
  );
}
