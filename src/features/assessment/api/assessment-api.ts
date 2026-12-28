import { supabase } from "@/lib/supabase/client";

export interface Exam {
  id: string;
  school_id: string;
  session_id: string;
  name: string;
  exam_date: string | null;
  exam_type: string;
  class_id: string | null;
  section_id: string | null;
  status: "draft" | "published";
  published_at: string | null;
}
export interface ExamSubject {
  id: string;
  school_id: string;
  exam_id: string;
  subject_id: string;
  total_marks: number;
  pass_marks: number;
  exam_date: string | null;
}
export interface ExamMark {
  id: string;
  school_id: string;
  exam_subject_id: string;
  student_id: string;
  obtained_marks: number;
}
export interface ExamStudent {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string | null;
  class_id: string;
  section_id: string;
  roll_number: string | null;
}
const assessmentTable = (name: "exams" | "exam_subjects" | "marks") =>
  // Generated database types do not yet include the assessment schema.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (supabase as any).schema("assessment").from(name);

export async function listExams(schoolId: string): Promise<Exam[]> {
  const { data, error } = await assessmentTable("exams").select("*").eq("school_id", schoolId).order("exam_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Exam[];
}
export async function createExam(input: Pick<Exam, "school_id" | "session_id" | "name" | "exam_date" | "exam_type" | "class_id" | "section_id">) {
  const { error } = await assessmentTable("exams").insert({ ...input, status: "draft" });
  if (error) throw error;
}
export async function listExamSubjects(schoolId: string, examId: string): Promise<ExamSubject[]> {
  const { data, error } = await assessmentTable("exam_subjects").select("*").eq("school_id", schoolId).eq("exam_id", examId);
  if (error) throw error;
  return (data ?? []) as ExamSubject[];
}
export async function addExamSubject(input: Pick<ExamSubject, "school_id" | "exam_id" | "subject_id" | "total_marks" | "pass_marks" | "exam_date">) {
  const { error } = await assessmentTable("exam_subjects").insert(input);
  if (error) throw error;
}
export async function listExamMarks(schoolId: string, examSubjectIds: string[]): Promise<ExamMark[]> {
  if (examSubjectIds.length === 0) return [];
  const { data, error } = await assessmentTable("marks").select("*").eq("school_id", schoolId).in("exam_subject_id", examSubjectIds);
  if (error) throw error;
  return (data ?? []) as ExamMark[];
}
export async function saveExamMarksBatch(input: { school_id: string; exam_subject_id: string; records: { student_id: string; obtained_marks: number }[] }) {
  if (input.records.length === 0) return;
  // @ts-expect-error custom schema RPC is not in generated Supabase types yet.
  const { error } = await (supabase as any).schema("assessment").rpc("save_exam_marks_batch", {
    p_school_id: input.school_id,
    p_exam_subject_id: input.exam_subject_id,
    p_records: input.records,
  });
  if (error) throw error;
}

export async function saveExamMark(input: Pick<ExamMark, "school_id" | "exam_subject_id" | "student_id" | "obtained_marks">) {
  return saveExamMarksBatch({
    school_id: input.school_id,
    exam_subject_id: input.exam_subject_id,
    records: [{ student_id: input.student_id, obtained_marks: input.obtained_marks }],
  });
}
export async function listExamStudents(schoolId: string, exam: Exam): Promise<ExamStudent[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- people schema is not yet represented in generated Database types.
  const { data, error } = await (supabase as any).schema("people").from("student_enrollments")
    .select("student_id,class_id,section_id,roll_number,students:students!inner(id,student_code,first_name,last_name)")
    .eq("school_id", schoolId).eq("session_id", exam.session_id).eq("enrollment_status", "active")
    .eq(exam.class_id ? "class_id" : "session_id", exam.class_id ?? exam.session_id);
  if (error) throw error;
  return (data ?? []).filter((row: { section_id: string; students: unknown }) => !exam.section_id || row.section_id === exam.section_id)
    .map((row: { student_id: string; class_id: string; section_id: string; roll_number: string | null; students: { id: string; student_code: string; first_name: string; last_name: string | null } }) => ({ ...row.students, class_id: row.class_id, section_id: row.section_id, roll_number: row.roll_number }));
}
export async function publishExamResult(schoolId: string, examId: string) {
  // The assessment schema is not yet represented in generated Supabase types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const assessmentClient: any = (supabase as any).schema("assessment");
  const { error } = await assessmentClient.rpc("publish_exam_result", {
    p_school_id: schoolId,
    p_exam_id: examId,
  });
  if (error) throw error;
}
