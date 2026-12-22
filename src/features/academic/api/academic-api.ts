import { supabase } from "@/lib/supabase/client";

export interface AcademicSession { id: string; school_id: string; name: string; start_date: string; end_date: string; is_active: boolean | null; }
export interface AcademicClass { id: string; school_id: string; name: string; numeric_level: number | null; }
export interface AcademicSection { id: string; school_id: string; class_id: string; name: string; }
export interface AcademicSubject { id: string; school_id: string; name: string; code: string | null; }

type AcademicTable = "academic_sessions" | "classes" | "sections" | "subjects";
function table(name: AcademicTable) {
  return (supabase as any).schema("academics").from(name);
}
async function listRows<T>(name: AcademicTable, schoolId: string): Promise<T[]> {
  const { data, error } = await table(name).select("*").eq("school_id", schoolId).order("name");
  if (error) throw error;
  return (data ?? []) as T[];
}
export const listAcademicSessions = (schoolId: string) => listRows<AcademicSession>("academic_sessions", schoolId);
export const listAcademicClasses = (schoolId: string) => listRows<AcademicClass>("classes", schoolId);
export const listAcademicSections = (schoolId: string) => listRows<AcademicSection>("sections", schoolId);
export const listAcademicSubjects = (schoolId: string) => listRows<AcademicSubject>("subjects", schoolId);

async function createRow(name: AcademicTable, schoolId: string, values: Record<string, unknown>) {
  const { error } = await table(name).insert({ ...values, school_id: schoolId });
  if (error) throw error;
}
export const createAcademicSession = (schoolId: string, values: Pick<AcademicSession, "name" | "start_date" | "end_date">) =>
  createRow("academic_sessions", schoolId, { ...values, is_active: false });
export const createAcademicClass = (schoolId: string, values: Pick<AcademicClass, "name" | "numeric_level">) =>
  createRow("classes", schoolId, values);
export const createAcademicSection = (schoolId: string, values: Pick<AcademicSection, "class_id" | "name">) =>
  createRow("sections", schoolId, values);
export const createAcademicSubject = (schoolId: string, values: Pick<AcademicSubject, "name" | "code">) =>
  createRow("subjects", schoolId, values);

export async function deleteAcademicRecord(name: AcademicTable, schoolId: string, id: string) {
  const { error } = await table(name).delete().eq("school_id", schoolId).eq("id", id);
  if (error) throw error;
}
