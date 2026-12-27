// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type AcademicsSchema = {
    Tables: {
      academic_book_lists: {
        Row: {
          author: string | null
          class_id: string
          created_at: string
          id: string
          is_required: boolean
          isbn: string | null
          notes: string | null
          publisher: string | null
          school_id: string
          session_id: string
          subject_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          class_id: string
          created_at?: string
          id?: string
          is_required?: boolean
          isbn?: string | null
          notes?: string | null
          publisher?: string | null
          school_id: string
          session_id: string
          subject_id: string
          title: string
        }
        Update: {
          author?: string | null
          class_id?: string
          created_at?: string
          id?: string
          is_required?: boolean
          isbn?: string | null
          notes?: string | null
          publisher?: string | null
          school_id?: string
          session_id?: string
          subject_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_book_lists_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "academic_book_lists_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "academic_book_lists_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      academic_sessions: {
        Row: {
          end_date: string
          id: string
          is_active: boolean | null
          name: string
          school_id: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          end_date: string
          id?: string
          is_active?: boolean | null
          name: string
          school_id: string
          start_date: string
        }
        Update: {
          end_date?: string
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string
          start_date?: string
        }
        Relationships: []
      }
      class_routines: {
        Row: {
          class_id: string
          ends_at: string
          id: string
          period_no: number
          room: string | null
          school_id: string
          section_id: string | null
          staff_id: string | null
          starts_at: string
          subject_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          class_id: string
          ends_at: string
          id?: string
          period_no: number
          room?: string | null
          school_id: string
          section_id?: string | null
          staff_id?: string | null
          starts_at: string
          subject_id: string
          weekday: number
        }
        Update: {
          class_id?: string
          ends_at?: string
          id?: string
          period_no?: number
          room?: string | null
          school_id?: string
          section_id?: string | null
          staff_id?: string | null
          starts_at?: string
          subject_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "class_routines_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "class_routines_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "class_routines_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      class_subjects: {
        Row: {
          class_id: string
          school_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          school_id: string
          subject_id: string
        }
        Update: {
          class_id?: string
          school_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_subjects_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "class_subjects_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      classes: {
        Row: {
          id: string
          name: string
          numeric_level: number | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          numeric_level?: number | null
          school_id: string
        }
        Update: {
          id?: string
          name?: string
          numeric_level?: number | null
          school_id?: string
        }
        Relationships: []
      }
      curriculum_frameworks: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          school_id: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          school_id: string
          version?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          school_id?: string
          version?: string | null
        }
        Relationships: []
      }
      curriculum_plans: {
        Row: {
          class_id: string
          content: string | null
          created_at: string
          end_date: string | null
          framework_id: string | null
          id: string
          learning_outcomes: string | null
          school_id: string
          session_id: string
          start_date: string | null
          status: string
          subject_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          content?: string | null
          created_at?: string
          end_date?: string | null
          framework_id?: string | null
          id?: string
          learning_outcomes?: string | null
          school_id: string
          session_id: string
          start_date?: string | null
          status?: string
          subject_id: string
          title: string
        }
        Update: {
          class_id?: string
          content?: string | null
          created_at?: string
          end_date?: string | null
          framework_id?: string | null
          id?: string
          learning_outcomes?: string | null
          school_id?: string
          session_id?: string
          start_date?: string | null
          status?: string
          subject_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_plans_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "curriculum_plans_school_id_framework_id_fkey"
            columns: ["school_id", "framework_id"]
            isOneToOne: false
            referencedRelation: "curriculum_frameworks"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "curriculum_plans_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "curriculum_plans_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_plans: {
        Row: {
          class_id: string
          created_at: string
          id: string
          learning_objectives: string | null
          lesson_content: string | null
          planned_date: string | null
          school_id: string
          section_id: string | null
          session_id: string
          staff_id: string | null
          status: string
          subject_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          learning_objectives?: string | null
          lesson_content?: string | null
          planned_date?: string | null
          school_id: string
          section_id?: string | null
          session_id: string
          staff_id?: string | null
          status?: string
          subject_id: string
          title: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          learning_objectives?: string | null
          lesson_content?: string | null
          planned_date?: string | null
          school_id?: string
          section_id?: string | null
          session_id?: string
          staff_id?: string | null
          status?: string
          subject_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_plans_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_plans_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_plans_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      sections: {
        Row: {
          class_id: string
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          name: string
          school_id: string
        }
        Update: {
          class_id?: string
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      session_migration_logs: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          from_session_id: string
          id: string
          migrated_by: string | null
          migrated_count: number
          school_id: string
          to_session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          from_session_id: string
          id?: string
          migrated_by?: string | null
          migrated_count?: number
          school_id: string
          to_session_id: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          from_session_id?: string
          id?: string
          migrated_by?: string | null
          migrated_count?: number
          school_id?: string
          to_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_migration_logs_school_id_from_session_id_fkey"
            columns: ["school_id", "from_session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "session_migration_logs_school_id_to_session_id_fkey"
            columns: ["school_id", "to_session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string | null
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          id?: string
          name: string
          school_id: string
        }
        Update: {
          code?: string | null
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: []
      }
      substitutions: {
        Row: {
          absent_staff_id: string
          class_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          period_no: number
          school_id: string
          section_id: string | null
          session_id: string
          status: string
          subject_id: string
          substitute_staff_id: string
          substitution_date: string
        }
        ComputedFields: never
        Insert: {
          absent_staff_id: string
          class_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          period_no: number
          school_id: string
          section_id?: string | null
          session_id: string
          status?: string
          subject_id: string
          substitute_staff_id: string
          substitution_date: string
        }
        Update: {
          absent_staff_id?: string
          class_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          period_no?: number
          school_id?: string
          section_id?: string | null
          session_id?: string
          status?: string
          subject_id?: string
          substitute_staff_id?: string
          substitution_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "substitutions_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "substitutions_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "substitutions_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "substitutions_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      syllabus_units: {
        Row: {
          class_id: string
          created_at: string
          description: string | null
          id: string
          planned_end: string | null
          planned_start: string | null
          school_id: string
          session_id: string
          status: string
          subject_id: string
          title: string
          unit_no: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          description?: string | null
          id?: string
          planned_end?: string | null
          planned_start?: string | null
          school_id: string
          session_id: string
          status?: string
          subject_id: string
          title: string
          unit_no: number
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          description?: string | null
          id?: string
          planned_end?: string | null
          planned_start?: string | null
          school_id?: string
          session_id?: string
          status?: string
          subject_id?: string
          title?: string
          unit_no?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_units_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "syllabus_units_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "syllabus_units_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      teacher_assignments: {
        Row: {
          class_id: string
          created_at: string
          id: string
          school_id: string
          section_id: string | null
          session_id: string
          staff_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          school_id: string
          section_id?: string | null
          session_id: string
          staff_id: string
          subject_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          school_id?: string
          section_id?: string | null
          session_id?: string
          staff_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_assignments_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      migrate_student_enrollments: {
        Args: {
          p_from_session_id: string
          p_school_id: string
          p_to_session_id: string
        }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
