// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type AdmissionSchema = {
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
