import { supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";

export interface StudentRecord {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_date: string | null;
  status: string;
  phone: string | null;
  email: string | null;
  blood_group: string | null;
  photo_path: string | null;
  present_address: string | null;
  permanent_address: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  class_name: string | null;
  section_name: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  previous_school: string | null;
  notes: string | null;
}
export interface StudentGuardian {
  full_name: string; phone?: string; email?: string; occupation?: string;
  relationship?: string; is_primary?: boolean;
}
export interface StudentDocument {
  id: string; document_type: string; file_name: string; storage_path: string;
  mime_type: string | null; file_size: number | null; created_at: string;
}
export interface StudentProfile {
  student: StudentRecord & Record<string, unknown>;
  guardians: StudentGuardian[];
  documents: StudentDocument[];
  enrollments: Array<{ id: string; roll_number: string | null; status: string; enrolled_at: string; class_name: string | null; section_name: string | null }>;
}
export type StudentDraft = {
  student_code: string; first_name: string; last_name: string; date_of_birth: string;
  gender: string; admission_date: string; status: string; phone: string; email: string;
  blood_group: string; present_address: string; permanent_address: string;
  emergency_contact_name?: string; emergency_contact_phone?: string;
  previous_school: string; notes?: string; photo_path?: string;
};
const rpcUntyped = supabase.rpc as unknown as (\n  functionName: string,\n  args: Record<string, unknown>,\n) => Promise<{ data: unknown; error: { message: string } | null }>;\n\nexport async function listSchoolStudents(
  schoolId: string, search = "", limit = 50, offset = 0,
): Promise<StudentRecord[]> {
  const { data, error } = await rpcUntyped("search_school_students", {
    p_school_id: schoolId, p_search: search.trim(), p_limit: limit, p_offset: offset,
  });
  if (error) throw error;
  return Array.isArray(data) ? (data as unknown as StudentRecord[]) : [];
}
export async function getSchoolStudentProfile(schoolId: string, studentId: string): Promise<StudentProfile> {
  const { data, error } = await supabase.rpc("get_school_student_profile", {
    p_school_id: schoolId, p_student_id: studentId,
  });
  if (error) throw error;
  return data as unknown as StudentProfile;
}
export async function saveSchoolStudent(
  schoolId: string, studentId: string | null, profile: StudentDraft, guardians: StudentGuardian[],
): Promise<string> {
  const { data, error } = await supabase.rpc("save_school_student", {
    p_school_id: schoolId, p_student_id: studentId as string, p_profile: profile, p_guardians: guardians as unknown as Json,
  });
  if (error) throw error;
  return data as string;
}
export async function registerStudentDocument(
  schoolId: string, studentId: string, documentType: string, file: File, storagePath: string,
) {
  const { data, error } = await supabase.rpc("register_student_document", {
    p_school_id: schoolId, p_student_id: studentId, p_document_type: documentType,
    p_file_name: file.name, p_storage_path: storagePath, p_mime_type: file.type || undefined,
    p_file_size: file.size,
  });
  if (error) {
    const { error: cleanupError } = await supabase.storage.from("student-files").remove([storagePath]);
    if (cleanupError) {
      throw new Error(error.message + " The uploaded file could not be cleaned up: " + cleanupError.message);
    }
    throw error;
  }
  return data as string;
}

export async function setSchoolStudentPhoto(schoolId: string, studentId: string, photoPath: string) {
  const { error } = await supabase.rpc("set_school_student_photo", {
    p_school_id: schoolId, p_student_id: studentId, p_photo_path: photoPath,
  });
  if (error) throw error;
}

export async function deleteSchoolStudentDocument(schoolId: string, studentId: string, documentId: string) {
  const { error } = await supabase.functions.invoke("delete-student-document", {
    body: { school_id: schoolId, student_id: studentId, document_id: documentId },
  });
  if (error) throw error;
}
