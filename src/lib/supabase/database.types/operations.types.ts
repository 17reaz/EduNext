// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type OperationsSchema = {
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
