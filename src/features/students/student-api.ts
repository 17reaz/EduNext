import { supabase } from "@/lib/supabase/client";

export interface StudentRecord {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_date: string | null;
  status: string;
}

export async function listSchoolStudents(schoolId: string): Promise<StudentRecord[]> {
  const { data, error } = await supabase.rpc("get_school_students", { p_school_id: schoolId });
  if (error) throw error;
  return (data ?? []) as StudentRecord[];
}

export async function createSchoolStudent(input: {
  schoolId: string;
  studentCode: string;
  firstName: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  admissionDate?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_school_student", {
    p_school_id: input.schoolId,
    p_student_code: input.studentCode.trim(),
    p_first_name: input.firstName.trim(),
    p_last_name: input.lastName?.trim() || undefined,
    p_date_of_birth: input.dateOfBirth || undefined,
    p_gender: input.gender || undefined,
    p_admission_date: input.admissionDate || undefined,
  });
  if (error) throw error;
  return data as string;
}
