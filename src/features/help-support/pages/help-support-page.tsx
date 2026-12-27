import { useEffect, useState } from "react";
import { canManageSupport } from "../api/support-api";
import { ErrorNote } from "../components/support-ui";
import KnowledgeBasePage from "./knowledge-base-page";
import SupportTicketsPage from "./support-tickets-page";

export default function HelpSupportPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const [access, setAccess] = useState<{ schoolId: string; canManage: boolean; error: string }>();

  useEffect(() => {
    if (!schoolId) return;
    let active = true;
    canManageSupport(schoolId)
      .then((canManage) => { if (active) setAccess({ schoolId, canManage, error: "" }); })
      .catch((cause) => { if (active) setAccess({ schoolId, canManage: false, error: cause instanceof Error ? cause.message : "Unable to check access." }); });
    return () => { active = false; };
  }, [schoolId]);

  if (!access || access.schoolId !== schoolId) return <p role="status" className="text-sm text-muted-foreground">Loading…</p>;

  const Page = pageSlug === "support-tickets" ? SupportTicketsPage : KnowledgeBasePage;
  return (
    <div className="space-y-4">
      <ErrorNote message={access.error} />
      <Page key={schoolId} schoolId={schoolId} canManage={access.canManage} />
    </div>
  );
}
