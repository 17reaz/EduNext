import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { SchoolPermission } from "@/lib/rbac/permissions";

export function useSchoolPermissions(schoolId: string) {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(Boolean(schoolId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!schoolId) {
      setPermissions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    supabase.rpc("get_my_school_permissions", { p_school_id: schoolId })
      .then(({ data, error: rpcError }) => {
        if (!active) return;
        if (rpcError) {
          setError(rpcError.message);
          setPermissions([]);
        } else {
          setPermissions(((data ?? []) as { permission_key: string }[]).map((row) => row.permission_key));
        }
        setLoading(false);
      });
    return () => { active = false; };
  }, [schoolId]);

  function can(permission: SchoolPermission) {
    return permissions.includes(permission);
  }
  return { permissions, loading, error, can };
}
