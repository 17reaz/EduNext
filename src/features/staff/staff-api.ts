import { supabase } from "@/lib/supabase/client";

export interface StaffMember {
  id: string;
  employee_code: string;
  full_name: string;
  designation: string | null;
  phone: string | null;
  joining_date: string | null;
  status: string | null;
}

export async function listSchoolStaff(schoolId: string): Promise<StaffMember[]> {
  const { data, error } = await supabase.rpc("get_school_staff", { p_school_id: schoolId });
  if (error) throw error;
  return (data ?? []) as StaffMember[];
}

export async function createSchoolStaff(input: {
  schoolId: string;
  employeeCode: string;
  fullName: string;
  designation?: string;
  phone?: string;
  joiningDate?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_school_staff", {
    p_school_id: input.schoolId,
    p_employee_code: input.employeeCode.trim(),
    p_full_name: input.fullName.trim(),
    p_designation: input.designation?.trim() || undefined,
    p_phone: input.phone?.trim() || undefined,
    p_joining_date: input.joiningDate || undefined,
  });
  if (error) throw error;
  return data as string;
}

export async function inviteSchoolStaff(input: {
  schoolId: string;
  email: string;
  fullName: string;
  employeeCode: string;
  roleName?: "Admin" | "Staff";
}): Promise<{ invited: boolean; email: string }> {
  const { data, error } = await supabase.functions.invoke("invite-school-member", {
    body: {
      school_id: input.schoolId,
      email: input.email.trim().toLowerCase(),
      full_name: input.fullName.trim(),
      employee_code: input.employeeCode.trim(),
      role_name: input.roleName ?? "Staff",
    },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as { invited: boolean; email: string };
}
