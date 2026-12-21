import { supabase } from "@/lib/supabase/client";

export interface SchoolMembership {
  school_id: string;
  school_name: string;
  slug: string;
  school_status?: string;
  role_name: string | null;
}

export async function getMySchools(): Promise<SchoolMembership[]> {
  const { data, error } = await supabase.rpc("get_my_schools");
  if (error) throw error;
  return (data ?? []) as SchoolMembership[];
}
