export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  academics: {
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
  admin_service: {
    Tables: {
      requests: {
        Row: {
          created_at: string
          description: string | null
          id: string
          request_no: string
          requested_by: string | null
          school_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          request_no: string
          requested_by?: string | null
          school_id: string
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          request_no?: string
          requested_by?: string | null
          school_id?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  admission: {
    Tables: {
      applicants: {
        Row: {
          applicant_email: string | null
          applicant_no: string
          applicant_phone: string | null
          application_fee: number
          applied_at: string
          applied_class_id: string | null
          applied_session_id: string | null
          converted_student_id: string | null
          created_at: string
          date_of_birth: string | null
          father_name: string | null
          full_name: string
          gender: string | null
          guardian_name: string | null
          guardian_phone: string | null
          id: string
          mother_name: string | null
          present_address: string | null
          previous_school: string | null
          remarks: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          applicant_email?: string | null
          applicant_no: string
          applicant_phone?: string | null
          application_fee?: number
          applied_at?: string
          applied_class_id?: string | null
          applied_session_id?: string | null
          converted_student_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          father_name?: string | null
          full_name: string
          gender?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          mother_name?: string | null
          present_address?: string | null
          previous_school?: string | null
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string
        }
        Update: {
          applicant_email?: string | null
          applicant_no?: string
          applicant_phone?: string | null
          application_fee?: number
          applied_at?: string
          applied_class_id?: string | null
          applied_session_id?: string | null
          converted_student_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          father_name?: string | null
          full_name?: string
          gender?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          mother_name?: string | null
          present_address?: string | null
          previous_school?: string | null
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string
        }
        Relationships: []
      }
      assessments: {
        Row: {
          applicant_id: string
          assessment_date: string | null
          created_at: string
          id: string
          notes: string | null
          obtained_marks: number | null
          school_id: string
          status: string
          title: string
          total_marks: number
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          assessment_date?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          obtained_marks?: number | null
          school_id: string
          status?: string
          title: string
          total_marks?: number
        }
        Update: {
          applicant_id?: string
          assessment_date?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          obtained_marks?: number | null
          school_id?: string
          status?: string
          title?: string
          total_marks?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessments_school_id_applicant_id_fkey"
            columns: ["school_id", "applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      collections: {
        Row: {
          amount: number
          applicant_id: string
          collected_by: string | null
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          payment_method: string
          payment_status: string
          receipt_no: string
          school_id: string
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          applicant_id: string
          collected_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          payment_method?: string
          payment_status?: string
          receipt_no: string
          school_id: string
          transaction_reference?: string | null
        }
        Update: {
          amount?: number
          applicant_id?: string
          collected_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          payment_method?: string
          payment_status?: string
          receipt_no?: string
          school_id?: string
          transaction_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collections_school_id_applicant_id_fkey"
            columns: ["school_id", "applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      question_papers: {
        Row: {
          academic_session_id: string | null
          applied_class_id: string | null
          created_at: string
          duration_minutes: number
          exam_date: string | null
          id: string
          instructions: string | null
          school_id: string
          status: string
          storage_path: string | null
          subject_id: string | null
          title: string
          total_marks: number
        }
        ComputedFields: never
        Insert: {
          academic_session_id?: string | null
          applied_class_id?: string | null
          created_at?: string
          duration_minutes?: number
          exam_date?: string | null
          id?: string
          instructions?: string | null
          school_id: string
          status?: string
          storage_path?: string | null
          subject_id?: string | null
          title: string
          total_marks?: number
        }
        Update: {
          academic_session_id?: string | null
          applied_class_id?: string | null
          created_at?: string
          duration_minutes?: number
          exam_date?: string | null
          id?: string
          instructions?: string | null
          school_id?: string
          status?: string
          storage_path?: string | null
          subject_id?: string | null
          title?: string
          total_marks?: number
        }
        Relationships: []
      }
      school_settings: {
        Row: {
          academic_session_id: string | null
          admission_open: boolean
          application_fee: number
          instructions: string | null
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_session_id?: string | null
          admission_open?: boolean
          application_fee?: number
          instructions?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          academic_session_id?: string | null
          admission_open?: boolean
          application_fee?: number
          instructions?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_school_applicant: {
        Args: { p_payload: Json; p_school_id: string }
        Returns: string
      }
      generate_applicant_number: {
        Args: { p_school_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  alumni: {
    Tables: {
      records: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          graduation_year: number | null
          id: string
          notes: string | null
          phone: string | null
          school_id: string
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name: string
          graduation_year?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          school_id: string
          student_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          graduation_year?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          school_id?: string
          student_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  assessment: {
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
  communications: {
    Tables: {
      email_logs: {
        Row: {
          created_at: string
          created_by: string
          error_message: string | null
          id: string
          provider_message_id: string | null
          recipient_email: string
          school_id: string
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          error_message?: string | null
          id?: string
          provider_message_id?: string | null
          recipient_email: string
          school_id: string
          status: string
          subject: string
        }
        Update: {
          created_at?: string
          created_by?: string
          error_message?: string | null
          id?: string
          provider_message_id?: string | null
          recipient_email?: string
          school_id?: string
          status?: string
          subject?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          school_id: string
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          school_id: string
          status?: string
          subject: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          school_id?: string
          status?: string
          subject?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  core: {
    Tables: {
      school_settings: {
        Row: {
          currency: string
          id: string
          school_id: string
          settings: NonNullable<Json>
          timezone: string
        }
        ComputedFields: never
        Insert: {
          currency?: string
          id?: string
          school_id: string
          settings?: NonNullable<Json>
          timezone?: string
        }
        Update: {
          currency?: string
          id?: string
          school_id?: string
          settings?: NonNullable<Json>
          timezone?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          id: string
          logo_url: string | null
          name: string
          phone: string | null
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name: string
          phone?: string | null
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          phone?: string | null
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  discipline: {
    Tables: {
      incidents: {
        Row: {
          action_taken: string | null
          category: string
          created_at: string
          description: string
          id: string
          incident_date: string
          location: string | null
          reported_by: string | null
          resolution_notes: string | null
          resolved_at: string | null
          school_id: string
          severity: string
          status: string
          student_id: string
          updated_at: string
          witnesses: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          incident_date?: string
          location?: string | null
          reported_by?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          school_id: string
          severity?: string
          status?: string
          student_id: string
          updated_at?: string
          witnesses?: string | null
        }
        Update: {
          action_taken?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          incident_date?: string
          location?: string | null
          reported_by?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          school_id?: string
          severity?: string
          status?: string
          student_id?: string
          updated_at?: string
          witnesses?: string | null
        }
        Relationships: []
      }
      parent_contacts: {
        Row: {
          contact_method: string
          contact_person: string
          contacted_at: string
          contacted_by: string | null
          created_at: string
          follow_up_date: string | null
          id: string
          incident_id: string | null
          notes: string | null
          outcome: string
          school_id: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_method: string
          contact_person: string
          contacted_at?: string
          contacted_by?: string | null
          created_at?: string
          follow_up_date?: string | null
          id?: string
          incident_id?: string | null
          notes?: string | null
          outcome?: string
          school_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          contact_method?: string
          contact_person?: string
          contacted_at?: string
          contacted_by?: string | null
          created_at?: string
          follow_up_date?: string | null
          id?: string
          incident_id?: string | null
          notes?: string | null
          outcome?: string
          school_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_contacts_school_id_incident_id_fkey"
            columns: ["school_id", "incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_inspections: {
        Row: {
          action_taken: string | null
          bag_status: string
          created_at: string
          findings: string | null
          follow_up_date: string | null
          grooming_status: string
          id: string
          id_card_status: string
          inspected_by: string | null
          inspection_date: string
          inspection_type: string
          school_id: string
          status: string
          student_id: string
          uniform_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          bag_status?: string
          created_at?: string
          findings?: string | null
          follow_up_date?: string | null
          grooming_status?: string
          id?: string
          id_card_status?: string
          inspected_by?: string | null
          inspection_date?: string
          inspection_type?: string
          school_id: string
          status?: string
          student_id: string
          uniform_status?: string
          updated_at?: string
        }
        Update: {
          action_taken?: string | null
          bag_status?: string
          created_at?: string
          findings?: string | null
          follow_up_date?: string | null
          grooming_status?: string
          id?: string
          id_card_status?: string
          inspected_by?: string | null
          inspection_date?: string
          inspection_type?: string
          school_id?: string
          status?: string
          student_id?: string
          uniform_status?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  finance: {
    Tables: {
      expenses: {
        Row: {
          amount: number
          description: string
          expense_date: string | null
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          description: string
          expense_date?: string | null
          id?: string
          school_id: string
        }
        Update: {
          amount?: number
          description?: string
          expense_date?: string | null
          id?: string
          school_id?: string
        }
        Relationships: []
      }
      fee_categories: {
        Row: {
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          school_id: string
        }
        Update: {
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: []
      }
      fee_invoices: {
        Row: {
          created_at: string | null
          discount: number
          due_date: string | null
          id: string
          invoice_date: string | null
          invoice_number: string
          school_id: string
          status: string
          student_id: string
          subtotal: number
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          discount?: number
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number: string
          school_id: string
          status?: string
          student_id: string
          subtotal?: number
          total_amount?: number
        }
        Update: {
          created_at?: string | null
          discount?: number
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string
          school_id?: string
          status?: string
          student_id?: string
          subtotal?: number
          total_amount?: number
        }
        Relationships: []
      }
      fee_structures: {
        Row: {
          amount: number
          class_id: string
          fee_category_id: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          class_id: string
          fee_category_id: string
          id?: string
          school_id: string
        }
        Update: {
          amount?: number
          class_id?: string
          fee_category_id?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_school_id_fee_category_id_fkey"
            columns: ["school_id", "fee_category_id"]
            isOneToOne: false
            referencedRelation: "fee_categories"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          description: string
          id: string
          invoice_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          description: string
          id?: string
          invoice_id: string
          school_id: string
        }
        Update: {
          amount?: number
          description?: string
          id?: string
          invoice_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_school_id_invoice_id_fkey"
            columns: ["school_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "fee_invoices"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          invoice_id: string
          payment_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          invoice_id: string
          payment_id: string
          school_id: string
        }
        Update: {
          amount?: number
          invoice_id?: string
          payment_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_school_id_invoice_id_fkey"
            columns: ["school_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "fee_invoices"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_allocations_school_id_payment_id_fkey"
            columns: ["school_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          id: string
          payment_date: string | null
          payment_method: string | null
          school_id: string
          status: string | null
          student_id: string
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          payment_date?: string | null
          payment_method?: string | null
          school_id: string
          status?: string | null
          student_id: string
          transaction_reference?: string | null
        }
        Update: {
          amount?: number
          id?: string
          payment_date?: string | null
          payment_method?: string | null
          school_id?: string
          status?: string | null
          student_id?: string
          transaction_reference?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  identity: {
    Tables: {
      membership_roles: {
        Row: {
          membership_id: string
          role_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          membership_id: string
          role_id: string
          school_id: string
        }
        Update: {
          membership_id?: string
          role_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_roles_school_id_membership_id_fkey"
            columns: ["school_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "membership_roles_school_id_role_id_fkey"
            columns: ["school_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      permissions: {
        Row: {
          description: string | null
          id: string
          permission_key: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          permission_key: string
        }
        Update: {
          description?: string | null
          id?: string
          permission_key?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          permission_id: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          permission_id: string
          role_id: string
        }
        Update: {
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          description: string | null
          id: string
          is_system: boolean
          name: string
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
          school_id?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
          school_id?: string | null
        }
        Relationships: []
      }
      school_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          employee_code: string
          expires_at: string
          full_name: string
          id: string
          invited_by: string
          invited_user_id: string | null
          role_id: string
          school_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          employee_code: string
          expires_at?: string
          full_name: string
          id?: string
          invited_by: string
          invited_user_id?: string | null
          role_id: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          employee_code?: string
          expires_at?: string
          full_name?: string
          id?: string
          invited_by?: string
          invited_user_id?: string | null
          role_id?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_invitations_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_memberships: {
        Row: {
          id: string
          joined_at: string | null
          school_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string | null
          school_id: string
          status?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          school_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  inventory: {
    Tables: {
      items: {
        Row: {
          category: string | null
          created_at: string
          id: string
          name: string
          reorder_level: number
          school_id: string
          sku: string | null
          unit: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          name: string
          reorder_level?: number
          school_id: string
          sku?: string | null
          unit?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          name?: string
          reorder_level?: number
          school_id?: string
          sku?: string | null
          unit?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          id: string
          item_id: string
          movement_date: string
          movement_type: string
          quantity: number
          reference: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_id: string
          movement_date?: string
          movement_type: string
          quantity: number
          reference?: string | null
          school_id: string
        }
        Update: {
          id?: string
          item_id?: string
          movement_date?: string
          movement_type?: string
          quantity?: number
          reference?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_school_id_item_id_fkey"
            columns: ["school_id", "item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  library: {
    Tables: {
      book_copies: {
        Row: {
          accession_no: string
          book_id: string
          id: string
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accession_no: string
          book_id: string
          id?: string
          school_id: string
          status?: string
        }
        Update: {
          accession_no?: string
          book_id?: string
          id?: string
          school_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_copies_school_id_book_id_fkey"
            columns: ["school_id", "book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      books: {
        Row: {
          author: string | null
          category: string | null
          created_at: string
          id: string
          isbn: string | null
          publisher: string | null
          school_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category?: string | null
          created_at?: string
          id?: string
          isbn?: string | null
          publisher?: string | null
          school_id: string
          title: string
        }
        Update: {
          author?: string | null
          category?: string | null
          created_at?: string
          id?: string
          isbn?: string | null
          publisher?: string | null
          school_id?: string
          title?: string
        }
        Relationships: []
      }
      loans: {
        Row: {
          book_copy_id: string
          due_at: string
          id: string
          issued_at: string
          returned_at: string | null
          school_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          book_copy_id: string
          due_at: string
          id?: string
          issued_at?: string
          returned_at?: string | null
          school_id: string
          status?: string
          student_id: string
        }
        Update: {
          book_copy_id?: string
          due_at?: string
          id?: string
          issued_at?: string
          returned_at?: string | null
          school_id?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_school_id_book_copy_id_fkey"
            columns: ["school_id", "book_copy_id"]
            isOneToOne: false
            referencedRelation: "book_copies"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  operations: {
    Tables: {
      attendance_records: {
        Row: {
          attendance_date: string
          created_at: string | null
          id: string
          school_id: string
          session_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          created_at?: string | null
          id?: string
          school_id: string
          session_id: string
          status: string
          student_id: string
        }
        Update: {
          attendance_date?: string
          created_at?: string | null
          id?: string
          school_id?: string
          session_id?: string
          status?: string
          student_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  people: {
    Tables: {
      guardians: {
        Row: {
          email: string | null
          full_name: string
          id: string
          occupation: string | null
          phone: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          full_name: string
          id?: string
          occupation?: string | null
          phone?: string | null
          school_id: string
        }
        Update: {
          email?: string | null
          full_name?: string
          id?: string
          occupation?: string | null
          phone?: string | null
          school_id?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          designation: string | null
          employee_code: string
          full_name: string
          id: string
          joining_date: string | null
          phone: string | null
          school_id: string
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          designation?: string | null
          employee_code: string
          full_name: string
          id?: string
          joining_date?: string | null
          phone?: string | null
          school_id: string
          status?: string | null
          user_id?: string | null
        }
        Update: {
          designation?: string | null
          employee_code?: string
          full_name?: string
          id?: string
          joining_date?: string | null
          phone?: string | null
          school_id?: string
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      student_access_cards: {
        Row: {
          card_number: string
          card_type: string
          created_at: string
          expires_at: string | null
          id: string
          issued_at: string
          issued_by: string | null
          notes: string | null
          qr_token: string
          revoked_at: string | null
          school_id: string
          status: string
          student_id: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_number: string
          card_type: string
          created_at?: string
          expires_at?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          notes?: string | null
          qr_token?: string
          revoked_at?: string | null
          school_id: string
          status?: string
          student_id: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          card_number?: string
          card_type?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          notes?: string | null
          qr_token?: string
          revoked_at?: string | null
          school_id?: string
          status?: string
          student_id?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_access_cards_student_fk"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "student_access_cards_template_fk"
            columns: ["school_id", "template_id"]
            isOneToOne: false
            referencedRelation: "student_card_templates"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_card_templates: {
        Row: {
          card_type: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_default: boolean
          layout: NonNullable<Json>
          name: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          layout?: NonNullable<Json>
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          card_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          layout?: NonNullable<Json>
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_documents: {
        Row: {
          created_at: string
          document_type: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          school_id: string
          storage_path: string
          student_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_type: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          school_id: string
          storage_path: string
          student_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          document_type?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          school_id?: string
          storage_path?: string
          student_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_documents_student_fk"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_enrollments: {
        Row: {
          class_id: string
          enrolled_at: string | null
          enrollment_status: string | null
          id: string
          roll_number: string | null
          school_id: string
          section_id: string
          session_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          enrolled_at?: string | null
          enrollment_status?: string | null
          id?: string
          roll_number?: string | null
          school_id: string
          section_id: string
          session_id: string
          student_id: string
        }
        Update: {
          class_id?: string
          enrolled_at?: string | null
          enrollment_status?: string | null
          id?: string
          roll_number?: string | null
          school_id?: string
          section_id?: string
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_enrollments_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          guardian_id: string
          is_primary: boolean | null
          relationship: string | null
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          guardian_id: string
          is_primary?: boolean | null
          relationship?: string | null
          school_id: string
          student_id: string
        }
        Update: {
          guardian_id?: string
          is_primary?: boolean | null
          relationship?: string | null
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_school_id_guardian_id_fkey"
            columns: ["school_id", "guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "student_guardians_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      students: {
        Row: {
          admission_date: string | null
          blood_group: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          first_name: string
          gender: string | null
          id: string
          last_name: string | null
          notes: string | null
          permanent_address: string | null
          phone: string | null
          photo_path: string | null
          present_address: string | null
          previous_school: string | null
          school_id: string
          status: string
          student_code: string
        }
        ComputedFields: never
        Insert: {
          admission_date?: string | null
          blood_group?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name: string
          gender?: string | null
          id?: string
          last_name?: string | null
          notes?: string | null
          permanent_address?: string | null
          phone?: string | null
          photo_path?: string | null
          present_address?: string | null
          previous_school?: string | null
          school_id: string
          status?: string
          student_code: string
        }
        Update: {
          admission_date?: string | null
          blood_group?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name?: string
          gender?: string | null
          id?: string
          last_name?: string | null
          notes?: string | null
          permanent_address?: string | null
          phone?: string | null
          photo_path?: string | null
          present_address?: string | null
          previous_school?: string | null
          school_id?: string
          status?: string
          student_code?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  platform: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          school_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          school_id?: string | null
        }
        Relationships: []
      }
      billing_transactions: {
        Row: {
          amount: number
          billing_months: number | null
          created_at: string | null
          id: string
          paid_at: string | null
          payment_method: string | null
          payment_note: string | null
          payment_reference: string | null
          plan_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string | null
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          billing_months?: number | null
          created_at?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_reference?: string | null
          plan_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string | null
          subscription_id?: string | null
        }
        Update: {
          amount?: number
          billing_months?: number | null
          created_at?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_reference?: string | null
          plan_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_transactions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_transactions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          created_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          billing_cycle: string
          created_at: string
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string
          created_at?: string
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          created_at?: string
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancelled_at: string | null
          expires_at: string | null
          grace_period_ends_at: string | null
          id: string
          plan_id: string
          school_id: string
          started_at: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          expires_at?: string | null
          grace_period_ends_at?: string | null
          id?: string
          plan_id: string
          school_id: string
          started_at?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          expires_at?: string | null
          grace_period_ends_at?: string | null
          id?: string
          plan_id?: string
          school_id?: string
          started_at?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_billing_transaction: {
        Args: { p_transaction_id: string }
        Returns: string
      }
      get_school_entitlements: { Args: { p_school_id: string }; Returns: Json }
      reject_billing_transaction: {
        Args: { p_reason?: string; p_transaction_id: string }
        Returns: undefined
      }
      request_renewal: {
        Args: {
          p_billing_months: number
          p_payment_method: string
          p_payment_note?: string
          p_payment_reference?: string
          p_plan_id: string
          p_school_id: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  private: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_create_school_resource: {
        Args: { p_resource: string; p_school_id: string }
        Returns: boolean
      }
      has_school_permission: {
        Args: { p_permission_key: string; p_school_id: string }
        Returns: boolean
      }
      has_school_table_permission: {
        Args: {
          p_action: string
          p_schema_name: string
          p_school_id: string
          p_table_name: string
        }
        Returns: boolean
      }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_school_member: { Args: { target_school_id: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      cache: {
        Row: {
          expiration: string
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          expiration: string
          key: string
          value: string
        }
        Update: {
          expiration?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      cache_locks: {
        Row: {
          expiration: string
          key: string
          owner: string
        }
        ComputedFields: never
        Insert: {
          expiration: string
          key: string
          owner: string
        }
        Update: {
          expiration?: string
          key?: string
          owner?: string
        }
        Relationships: []
      }
      failed_jobs: {
        Row: {
          connection: string
          error: string
          failed_at: string
          id: number
          job_id: string
          payload: string
          queue: string
        }
        ComputedFields: never
        Insert: {
          connection: string
          error: string
          failed_at: string
          id?: number
          job_id: string
          payload: string
          queue: string
        }
        Update: {
          connection?: string
          error?: string
          failed_at?: string
          id?: number
          job_id?: string
          payload?: string
          queue?: string
        }
        Relationships: []
      }
      hr_employee_attendance: {
        Row: {
          attendance_date: string
          check_in: string | null
          check_out: string | null
          created_at: string
          id: string
          recorded_by: string | null
          remarks: string | null
          school_id: string
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attendance_date?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          id?: string
          recorded_by?: string | null
          remarks?: string | null
          school_id: string
          staff_id: string
          status?: string
        }
        Update: {
          attendance_date?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          id?: string
          recorded_by?: string | null
          remarks?: string | null
          school_id?: string
          staff_id?: string
          status?: string
        }
        Relationships: []
      }
      hr_employee_profiles: {
        Row: {
          bank_account_name: string | null
          bank_account_number: string | null
          bank_name: string | null
          confirmation_date: string | null
          contract_end_date: string | null
          created_at: string
          date_of_birth: string | null
          department: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          employment_status: string
          employment_type: string
          gender: string | null
          id: string
          national_id: string | null
          permanent_address: string | null
          present_address: string | null
          school_id: string
          staff_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          confirmation_date?: string | null
          contract_end_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          department?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_status?: string
          employment_type?: string
          gender?: string | null
          id?: string
          national_id?: string | null
          permanent_address?: string | null
          present_address?: string | null
          school_id: string
          staff_id: string
          updated_at?: string
        }
        Update: {
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          confirmation_date?: string | null
          contract_end_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          department?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_status?: string
          employment_type?: string
          gender?: string | null
          id?: string
          national_id?: string | null
          permanent_address?: string | null
          present_address?: string | null
          school_id?: string
          staff_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      hr_leave_applications: {
        Row: {
          created_at: string
          days: number
          end_date: string
          id: string
          leave_type_id: string
          reason: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          staff_id: string
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days: number
          end_date: string
          id?: string
          leave_type_id: string
          reason: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          staff_id: string
          start_date: string
          status?: string
        }
        Update: {
          created_at?: string
          days?: number
          end_date?: string
          id?: string
          leave_type_id?: string
          reason?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          staff_id?: string
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_leave_applications_school_id_leave_type_id_fkey"
            columns: ["school_id", "leave_type_id"]
            isOneToOne: false
            referencedRelation: "hr_leave_types"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      hr_leave_types: {
        Row: {
          annual_quota: number
          created_at: string
          id: string
          is_active: boolean
          is_paid: boolean
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          annual_quota?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_paid?: boolean
          name: string
          school_id: string
        }
        Update: {
          annual_quota?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_paid?: boolean
          name?: string
          school_id?: string
        }
        Relationships: []
      }
      hr_payroll_entries: {
        Row: {
          allowances: number
          basic_salary: number
          bonus: number
          created_at: string
          deductions: number
          id: string
          net_salary: number | null
          paid_at: string | null
          payment_reference: string | null
          payment_status: string
          payroll_period_id: string
          school_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          allowances?: number
          basic_salary?: number
          bonus?: number
          created_at?: string
          deductions?: number
          id?: string
          net_salary?: never
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          payroll_period_id: string
          school_id: string
          staff_id: string
        }
        Update: {
          allowances?: number
          basic_salary?: number
          bonus?: number
          created_at?: string
          deductions?: number
          id?: string
          net_salary?: never
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          payroll_period_id?: string
          school_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_payroll_entries_school_id_payroll_period_id_fkey"
            columns: ["school_id", "payroll_period_id"]
            isOneToOne: false
            referencedRelation: "hr_payroll_periods"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      hr_payroll_periods: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          payment_date: string | null
          period_end: string
          period_name: string
          period_start: string
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          payment_date?: string | null
          period_end: string
          period_name: string
          period_start: string
          school_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          payment_date?: string | null
          period_end?: string
          period_name?: string
          period_start?: string
          school_id?: string
          status?: string
        }
        Relationships: []
      }
      hr_profile_update_requests: {
        Row: {
          created_at: string
          id: string
          reason: string | null
          requested_changes: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string | null
          requested_changes?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          staff_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string | null
          requested_changes?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          staff_id?: string
          status?: string
        }
        Relationships: []
      }
      hr_schedule_overrides: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          ends_at: string | null
          id: string
          override_date: string
          reason: string
          school_id: string
          staff_id: string
          starts_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          override_date: string
          reason: string
          school_id: string
          staff_id: string
          starts_at?: string | null
          status?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          override_date?: string
          reason?: string
          school_id?: string
          staff_id?: string
          starts_at?: string | null
          status?: string
        }
        Relationships: []
      }
      hr_work_schedules: {
        Row: {
          break_minutes: number
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          school_id: string
          starts_at: string
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          school_id: string
          starts_at: string
          working_days?: number[]
        }
        Update: {
          break_minutes?: number
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          school_id?: string
          starts_at?: string
          working_days?: number[]
        }
        Relationships: []
      }
      job_batch_jobs: {
        Row: {
          batch_id: string
          job_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          job_id: string
          status: string
        }
        Update: {
          batch_id?: string
          job_id?: string
          status?: string
        }
        Relationships: []
      }
      job_batches: {
        Row: {
          cancelled_at: string | null
          created_at: string
          failed_jobs: number
          finished_at: string | null
          id: string
          name: string | null
          options: string
          pending_jobs: number
          total_jobs: number
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at: string
          failed_jobs: number
          finished_at?: string | null
          id: string
          name?: string | null
          options: string
          pending_jobs: number
          total_jobs: number
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          failed_jobs?: number
          finished_at?: string | null
          id?: string
          name?: string | null
          options?: string
          pending_jobs?: number
          total_jobs?: number
        }
        Relationships: []
      }
      jobs: {
        Row: {
          attempts: number
          available_at: string
          created_at: string
          id: number
          payload: string
          queue: string
          reserved_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          available_at: string
          created_at: string
          id?: number
          payload: string
          queue: string
          reserved_at?: string | null
        }
        Update: {
          attempts?: number
          available_at?: string
          created_at?: string
          id?: number
          payload?: string
          queue?: string
          reserved_at?: string | null
        }
        Relationships: []
      }
      migrations: {
        Row: {
          batch: number
          id: number
          migration: string
        }
        ComputedFields: never
        Insert: {
          batch: number
          id?: number
          migration: string
        }
        Update: {
          batch?: number
          id?: number
          migration?: string
        }
        Relationships: []
      }
      school_directory: {
        Row: {
          address: string | null
          created_at: string
          description: string | null
          email: string | null
          id: string
          is_published: boolean
          logo_url: string | null
          phone: string | null
          school_name: string
          slug: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          is_published?: boolean
          logo_url?: string | null
          phone?: string | null
          school_name: string
          slug: string
          website_url?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          is_published?: boolean
          logo_url?: string | null
          phone?: string | null
          school_name?: string
          slug?: string
          website_url?: string | null
        }
        Relationships: []
      }
      sessions: {
        Row: {
          id: string
          ip_address: string | null
          last_activity: string
          payload: string
          user_agent: string | null
          user_id: number | null
        }
        ComputedFields: never
        Insert: {
          id: string
          ip_address?: string | null
          last_activity: string
          payload: string
          user_agent?: string | null
          user_id?: number | null
        }
        Update: {
          id?: string
          ip_address?: string | null
          last_activity?: string
          payload?: string
          user_agent?: string | null
          user_id?: number | null
        }
        Relationships: []
      }
      sms_credit_ledger: {
        Row: {
          created_at: string
          created_by: string | null
          credits: number
          id: string
          note: string | null
          reference_id: string | null
          school_id: string
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          credits: number
          id?: string
          note?: string | null
          reference_id?: string | null
          school_id: string
          transaction_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credits?: number
          id?: string
          note?: string | null
          reference_id?: string | null
          school_id?: string
          transaction_type?: string
        }
        Relationships: []
      }
      sms_delivery_logs: {
        Row: {
          created_at: string
          created_by: string | null
          finalized_at: string | null
          id: string
          message: string
          provider_response: string | null
          recipient: string
          school_id: string
          sms_units: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finalized_at?: string | null
          id?: string
          message: string
          provider_response?: string | null
          recipient: string
          school_id: string
          sms_units?: number
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finalized_at?: string | null
          id?: string
          message?: string
          provider_response?: string | null
          recipient?: string
          school_id?: string
          sms_units?: number
          status?: string
        }
        Relationships: []
      }
      sms_recharge_requests: {
        Row: {
          amount_bdt: number
          created_at: string
          created_by: string
          id: string
          note: string | null
          payer_number: string | null
          payment_method: string
          requested_credits: number
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          amount_bdt: number
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          payer_number?: string | null
          payment_method: string
          requested_credits: number
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string
          transaction_id: string
        }
        Update: {
          amount_bdt?: number
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          payer_number?: string | null
          payment_method?: string
          requested_credits?: number
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string
          transaction_id?: string
        }
        Relationships: []
      }
      sms_wallets: {
        Row: {
          created_at: string
          credit_balance: number
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_balance?: number
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credit_balance?: number
          school_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string | null
          email: string
          email_verified_at: string | null
          id: number
          name: string
          password: string
          remember_token: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          email_verified_at?: string | null
          id?: number
          name: string
          password: string
          remember_token?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          email_verified_at?: string | null
          id?: number
          name?: string
          password?: string
          remember_token?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_assign_school_roles: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      can_manage_school_members: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      can_send_school_email: { Args: { p_school_id: string }; Returns: boolean }
      can_send_school_sms: { Args: { p_school_id: string }; Returns: boolean }
      create_school_for_current_user: {
        Args: {
          p_address?: string
          p_admin_full_name: string
          p_email?: string
          p_phone?: string
          p_school_name: string
          p_slug: string
        }
        Returns: string
      }
      create_school_staff: {
        Args: {
          p_designation?: string
          p_employee_code: string
          p_full_name: string
          p_joining_date?: string
          p_phone?: string
          p_school_id: string
        }
        Returns: string
      }
      create_school_student: {
        Args: {
          p_admission_date?: string
          p_date_of_birth?: string
          p_first_name: string
          p_gender?: string
          p_last_name?: string
          p_school_id: string
          p_student_code: string
        }
        Returns: string
      }
      delete_school_role: {
        Args: { p_role_id: string; p_school_id: string }
        Returns: undefined
      }
      get_hr_overview: { Args: { p_school_id: string }; Returns: Json }
      get_invitable_school_roles: {
        Args: { p_school_id: string }
        Returns: {
          description: string
          is_system: boolean
          role_id: string
          role_name: string
        }[]
      }
      get_my_school_permissions: {
        Args: { p_school_id: string }
        Returns: {
          permission_key: string
        }[]
      }
      get_my_schools: {
        Args: Record<PropertyKey, never>
        Returns: {
          role_name: string
          school_id: string
          school_name: string
          school_status: string
          slug: string
        }[]
      }
      get_school_dashboard_stats: {
        Args: { p_school_id: string }
        Returns: Json
      }
      get_school_invitations: {
        Args: { p_school_id: string }
        Returns: {
          created_at: string
          email: string
          employee_code: string
          expires_at: string
          full_name: string
          id: string
          role_name: string
          status: string
        }[]
      }
      get_school_permission_catalog: {
        Args: { p_school_id: string }
        Returns: {
          description: string
          permission_group: string
          permission_key: string
        }[]
      }
      get_school_role_configuration: {
        Args: { p_school_id: string }
        Returns: {
          description: string
          is_system: boolean
          permission_keys: string[]
          role_id: string
          role_name: string
        }[]
      }
      get_school_staff: {
        Args: { p_school_id: string }
        Returns: {
          designation: string
          employee_code: string
          full_name: string
          id: string
          joining_date: string
          phone: string
          status: string
        }[]
      }
      get_school_student_profile: {
        Args: { p_school_id: string; p_student_id: string }
        Returns: Json
      }
      get_school_students: {
        Args: { p_school_id: string }
        Returns: {
          admission_date: string
          blood_group: string
          class_name: string
          date_of_birth: string
          email: string
          first_name: string
          gender: string
          guardian_name: string
          guardian_phone: string
          id: string
          last_name: string
          permanent_address: string
          phone: string
          photo_path: string
          present_address: string
          section_name: string
          status: string
          student_code: string
        }[]
      }
      is_edunext_platform_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      provision_invited_school_member:
        | {
            Args: {
              p_employee_code: string
              p_full_name: string
              p_invited_by: string
              p_role_id: string
              p_school_id: string
              p_user_id: string
            }
            Returns: string
          }
        | {
            Args: {
              p_employee_code: string
              p_full_name: string
              p_role_name: string
              p_school_id: string
              p_user_id: string
            }
            Returns: string
          }
      register_student_document: {
        Args: {
          p_document_type: string
          p_file_name: string
          p_file_size?: number
          p_mime_type?: string
          p_school_id: string
          p_storage_path: string
          p_student_id: string
        }
        Returns: string
      }
      revoke_school_invitation: {
        Args: { p_invitation_id: string }
        Returns: boolean
      }
      save_school_role: {
        Args: {
          p_description: string
          p_permission_keys: string[]
          p_role_id: string | null
          p_role_name: string
          p_school_id: string
        }
        Returns: string
      }
      save_school_student: {
        Args: {
          p_guardians?: Json
          p_profile: Json
          p_school_id: string
          p_student_id: string
        }
        Returns: string
      }
      set_school_student_photo: {
        Args: {
          p_photo_path: string
          p_school_id: string
          p_student_id: string
        }
        Returns: undefined
      }
      sms_approve_recharge: {
        Args: {
          p_approve: boolean
          p_request_id: string
          p_review_note: string
          p_reviewed_by: string
        }
        Returns: undefined
      }
      sms_finalize_send: {
        Args: {
          p_log_id: string
          p_provider_response: string
          p_success: boolean
        }
        Returns: undefined
      }
      sms_mark_send_review: {
        Args: { p_log_id: string; p_provider_response: string }
        Returns: undefined
      }
      sms_mark_stale_processing_for_review: {
        Args: { p_older_than_minutes?: number }
        Returns: number
      }
      sms_reserve_credit: {
        Args: {
          p_message: string
          p_recipient: string
          p_school_id: string
          p_sms_units: number
          p_user_id: string
        }
        Returns: string
      }
      sms_resolve_send_review: {
        Args: {
          p_delivered: boolean
          p_log_id: string
          p_provider_response?: string
        }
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
  resources: {
    Tables: {
      documents: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          school_id: string
          storage_path: string | null
          title: string
          uploaded_by: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          school_id: string
          storage_path?: string | null
          title: string
          uploaded_by?: string | null
          visibility?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          school_id?: string
          storage_path?: string | null
          title?: string
          uploaded_by?: string | null
          visibility?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  transport: {
    Tables: {
      routes: {
        Row: {
          end_point: string | null
          id: string
          monthly_fee: number
          name: string
          school_id: string
          start_point: string | null
          status: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          end_point?: string | null
          id?: string
          monthly_fee?: number
          name: string
          school_id: string
          start_point?: string | null
          status?: string
          vehicle_id?: string | null
        }
        Update: {
          end_point?: string | null
          id?: string
          monthly_fee?: number
          name?: string
          school_id?: string
          start_point?: string | null
          status?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "routes_school_id_vehicle_id_fkey"
            columns: ["school_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      vehicles: {
        Row: {
          capacity: number | null
          id: string
          registration_no: string
          school_id: string
          status: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          id?: string
          registration_no: string
          school_id: string
          status?: string
          vehicle_type?: string | null
        }
        Update: {
          capacity?: number | null
          id?: string
          registration_no?: string
          school_id?: string
          status?: string
          vehicle_type?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  academics: {
    Enums: {},
  },
  admin_service: {
    Enums: {},
  },
  admission: {
    Enums: {},
  },
  alumni: {
    Enums: {},
  },
  assessment: {
    Enums: {},
  },
  communications: {
    Enums: {},
  },
  core: {
    Enums: {},
  },
  discipline: {
    Enums: {},
  },
  finance: {
    Enums: {},
  },
  identity: {
    Enums: {},
  },
  inventory: {
    Enums: {},
  },
  library: {
    Enums: {},
  },
  operations: {
    Enums: {},
  },
  people: {
    Enums: {},
  },
  platform: {
    Enums: {},
  },
  private: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
  resources: {
    Enums: {},
  },
  transport: {
    Enums: {},
  },
} as const
