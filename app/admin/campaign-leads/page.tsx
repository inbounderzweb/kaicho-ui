import { Suspense } from "react";
import CampaignLeadsClient from "../../components/admin/CampaignLeadsClient";

export default function AdminCampaignLeadsPage() {
  return (
    <Suspense>
      <CampaignLeadsClient />
    </Suspense>
  );
}
