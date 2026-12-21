import type { ReactNode } from "react";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import type { SchoolPermission } from "@/lib/rbac/permissions";

interface PermissionGateProps {
  schoolId: string;
  permission: SchoolPermission;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGate({
  schoolId,
  permission,
  children,
  fallback = null,
}: PermissionGateProps) {
  const access = useSchoolPermissions(schoolId);
  if (access.loading) return null;
  return access.can(permission) ? <>{children}</> : <>{fallback}</>;
}
