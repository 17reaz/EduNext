// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type AssessmentSchema = {
    Tables: {
      exam_routines: {
        Row: {
          created_at: string
          ends_at: string
          exam_id: string
          exam_subject_id: string
          id: string
          invigilator_id: string | null
          notes: string | null
          room: string | null
          school_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          exam_id: string
          exam_subject_id: string
          id?: string
          invigilator_id?: string | null
          notes?: string | null
          room?: string | null
          school_id: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          exam_id?: string
          exam_subject_id?: string
          id?: string
          invigilator_id?: string | null
          notes?: string | null
          room?: string | null
          school_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_routines_exam_fk"
            columns: ["school_id", "exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "exam_routines_subject_fk"
            columns: ["school_id", "exam_subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      exam_subjects: {
        Row: {
          exam_date: string | null
          exam_id: string
          id: string
          pass_marks: number
          school_id: string
          subject_id: string
          total_marks: number
        }
        ComputedFields: never
        Insert: {
          exam_date?: string | null
          exam_id: string
          id?: string
          pass_marks: number
          school_id: string
          subject_id: string
          total_marks: number
        }
        Update: {
          exam_date?: string | null
          exam_id?: string
          id?: string
          pass_marks?: number
          school_id?: string
          subject_id?: string
          total_marks?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_subjects_school_id_exam_id_fkey"
            columns: ["school_id", "exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      exams: {
        Row: {
          class_id: string | null
          exam_date: string | null
          exam_type: string
          id: string
          name: string
          published_at: string | null
          school_id: string
          section_id: string | null
          session_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          exam_date?: string | null
          exam_type?: string
          id?: string
          name: string
          published_at?: string | null
          school_id: string
          section_id?: string | null
          session_id: string
          status?: string
        }
        Update: {
          class_id?: string | null
          exam_date?: string | null
          exam_type?: string
          id?: string
          name?: string
          published_at?: string | null
          school_id?: string
          section_id?: string | null
          session_id?: string
          status?: string
        }
        Relationships: []
      }
      grade_scales: {
        Row: {
          created_at: string
          grade_point: number
          id: string
          letter_grade: string
          max_percentage: number
          min_percentage: number
          remarks: string | null
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade_point?: number
          id?: string
          letter_grade: string
          max_percentage: number
          min_percentage: number
          remarks?: string | null
          school_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          grade_point?: number
          id?: string
          letter_grade?: string
          max_percentage?: number
          min_percentage?: number
          remarks?: string | null
          school_id?: string
          sort_order?: number
        }
        Relationships: []
      }
      marks: {
        Row: {
          exam_subject_id: string
          id: string
          obtained_marks: number
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          exam_subject_id: string
          id?: string
          obtained_marks: number
          school_id: string
          student_id: string
        }
        Update: {
          exam_subject_id?: string
          id?: string
          obtained_marks?: number
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marks_school_id_exam_subject_id_fkey"
            columns: ["school_id", "exam_subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      publish_exam_result: {
        Args: { p_exam_id: string; p_school_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
