// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type PeopleSchema = {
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
