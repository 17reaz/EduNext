// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type CoreSchema = {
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
