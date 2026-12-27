// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type CommunicationsSchema = {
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
