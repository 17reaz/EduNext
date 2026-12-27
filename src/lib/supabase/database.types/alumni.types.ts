// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type AlumniSchema = {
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
