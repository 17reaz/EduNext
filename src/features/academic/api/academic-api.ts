import { supabase } from "@/lib/supabase/client";

export interface AcademicSession { id: string; school_id: string; name: string; start_date: string; end_date: string; is_active: boolean | null; }
export interface AcademicClass { id: string; school_id: string; name: string; numeric_level: number | null; }
export interface AcademicSection { id: string; school_id: string; class_id: string; name: string; }
export interface AcademicSubject { id: string; school_id: string; name: string; code: string | null; }
export interface ClassSubject { school_id: string; class_id: string; subject_id: string; }
export interface StudentOption { id: string; student_code: string; first_name: string; last_name: string | null; }
export interface StudentEnrollment { id: string; school_id: string; student_id: string; session_id: string; class_id: string; section_id: string; roll_number: string | null; enrollment_status: string | null; }
export interface StaffOption { id: string; employee_code: string; full_name: string; }

type AcademicTable = "academic_sessions" | "classes" | "sections" | "subjects" | "class_subjects";
// Custom schema tables are not yet present in generated Database types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function table(name: AcademicTable) { return (supabase as any).schema("academics").from(name); }
// People schema tables are not yet present in generated Database types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function peopleTable(name: "student_enrollments" | "staff") { return (supabase as any).schema("people").from(name); }
async function listRows<T>(name: AcademicTable, schoolId: string): Promise<T[]> {
  const { data, error } = await table(name).select("*").eq("school_id", schoolId);
  if (error) throw error;
  return (data ?? []) as T[];
}
export const listAcademicSessions = (schoolId: string) => listRows<AcademicSession>("academic_sessions", schoolId);
export const listAcademicClasses = (schoolId: string) => listRows<AcademicClass>("classes", schoolId);
export const listAcademicSections = (schoolId: string) => listRows<AcademicSection>("sections", schoolId);
export const listAcademicSubjects = (schoolId: string) => listRows<AcademicSubject>("subjects", schoolId);
export const listClassSubjects = (schoolId: string) => listRows<ClassSubject>("class_subjects", schoolId);
export async function listStudentOptions(schoolId: string): Promise<StudentOption[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).schema("people").from("students").select("id,student_code,first_name,last_name").eq("school_id", schoolId).order("first_name");
  if (error) throw error;
  return (data ?? []) as StudentOption[];
}
export async function listStudentEnrollments(schoolId: string): Promise<StudentEnrollment[]> {
  const { data, error } = await peopleTable("student_enrollments").select("*").eq("school_id", schoolId);
  if (error) throw error;
  return (data ?? []) as StudentEnrollment[];
}
export async function listStaffOptions(schoolId: string): Promise<StaffOption[]> {
  const { data, error } = await peopleTable("staff").select("id,employee_code,full_name").eq("school_id", schoolId).eq("status", "active").order("full_name");
  if (error) throw error;
  return (data ?? []) as StaffOption[];
}
async function createRow(name: AcademicTable, schoolId: string, values: Record<string, unknown>) {
  const { error } = await table(name).insert({ ...values, school_id: schoolId });
  if (error) throw error;
}
export const createAcademicSession = (schoolId: string, values: Pick<AcademicSession, "name" | "start_date" | "end_date">) => createRow("academic_sessions", schoolId, { ...values, is_active: false });
export const createAcademicClass = (schoolId: string, values: Pick<AcademicClass, "name" | "numeric_level">) => createRow("classes", schoolId, values);
export const createAcademicSection = (schoolId: string, values: Pick<AcademicSection, "class_id" | "name">) => createRow("sections", schoolId, values);
export const createAcademicSubject = (schoolId: string, values: Pick<AcademicSubject, "name" | "code">) => createRow("subjects", schoolId, { name: values.name.trim(), code: values.code?.trim().toUpperCase() || null });
export async function setActiveAcademicSession(schoolId: string, sessionId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).schema("academics").rpc("activate_academic_session", {
    p_school_id: schoolId,
    p_session_id: sessionId,
  });
  if (error) throw error;
}
export async function assignSubjectToClass(schoolId: string, classId: string, subjectId: string) {
  const { error } = await table("class_subjects").upsert({ school_id: schoolId, class_id: classId, subject_id: subjectId }, { onConflict: "school_id,class_id,subject_id", ignoreDuplicates: true });
  if (error) throw error;
}
export async function removeSubjectFromClass(schoolId: string, classId: string, subjectId: string) {
  const { error } = await table("class_subjects").delete().eq("school_id", schoolId).eq("class_id", classId).eq("subject_id", subjectId);
  if (error) throw error;
}
export async function createStudentEnrollment(input: { schoolId: string; studentId: string; sessionId: string; classId: string; sectionId: string; rollNumber?: string }) {
  const { data: existing, error: lookupError } = await peopleTable("student_enrollments").select("id").eq("school_id", input.schoolId).eq("student_id", input.studentId).eq("session_id", input.sessionId).limit(1);
  if (lookupError) throw lookupError;
  if (existing?.length) throw new Error("This student already has an enrollment in the selected academic session.");
  const { error } = await peopleTable("student_enrollments").insert({ school_id: input.schoolId, student_id: input.studentId, session_id: input.sessionId, class_id: input.classId, section_id: input.sectionId, roll_number: input.rollNumber?.trim() || null, enrollment_status: "active" });
  if (error) throw error;
}
export async function deleteAcademicRecord(name: "academic_sessions" | "classes" | "sections" | "subjects", schoolId: string, id: string) {
  const { error } = await table(name).delete().eq("school_id", schoolId).eq("id", id);
  if (error) throw error;
}

export async function updateAcademicRecord(name: "academic_sessions" | "classes" | "sections" | "subjects", schoolId: string, id: string, values: Record<string, unknown>) {
  const { error } = await table(name).update(values).eq("school_id", schoolId).eq("id", id);
  if (error) throw error;
}
