import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { SchoolPermission } from "@/lib/rbac/permissions";

export function useSchoolPermissions(schoolId: string) {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [resolvedSchoolId, setResolvedSchoolId] = useState("");
  const [loading, setLoading] = useState(Boolean(schoolId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!schoolId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear stale tenant permissions before returning.
      setPermissions([]);
      setResolvedSchoolId("");
      setError(null);
      setLoading(false);
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset stale permission state before the async lookup.
    setLoading(true);
    setPermissions([]);
    setResolvedSchoolId("");
    setError(null);

    void (async () => {
      try {
        const { data, error: rpcError } = await supabase.rpc(
          "get_my_school_permissions",
          { p_school_id: schoolId },
        );

        if (!active) return;
        if (rpcError) {
          setError(rpcError.message);
          setPermissions([]);
        } else {
          setPermissions(
            ((data ?? []) as { permission_key: string }[]).map(
              (row) => row.permission_key,
            ),
          );
          setResolvedSchoolId(schoolId);
        }
      } catch (requestError: unknown) {
        if (!active) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load school permissions.",
        );
        setPermissions([]);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [schoolId]);

  function can(permission: SchoolPermission) {
    return resolvedSchoolId === schoolId && permissions.includes(permission);
  }

  return { permissions, loading, error, can };
}
