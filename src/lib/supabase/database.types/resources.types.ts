// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type ResourcesSchema = {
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
