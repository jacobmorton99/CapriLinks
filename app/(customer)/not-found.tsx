import { PortalNotFoundState } from "@/components/portal/portal-states";

export default function CustomerNotFound() {
  return <div className="page-shell"><PortalNotFoundState title="Portal record not found" description="This record does not exist in the selected workspace or is not accessible to your role." /></div>;
}
