import { RolePreviewPage } from "../_components/RolePreviewPage";
import { northStarAudience } from "@/lib/north-star-preview/audiences";

export default function NorthStarTebexStoresPage() {
  return <RolePreviewPage audience={northStarAudience("store")} />;
}

