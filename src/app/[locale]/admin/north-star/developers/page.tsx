import { RolePreviewPage } from "../_components/RolePreviewPage";
import { northStarAudience } from "@/lib/north-star-preview/audiences";

export default function NorthStarDevelopersPage() {
  return <RolePreviewPage audience={northStarAudience("developer")} />;
}

