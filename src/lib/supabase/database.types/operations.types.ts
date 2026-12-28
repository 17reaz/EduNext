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
      module_workspace_records: {
        Row: {
          id: string; school_id: string; module_key: string; page_key: string; title: string;
          status: string; summary: string | null; record_data: Json; created_by: string | null;
          updated_by: string | null; created_at: string; updated_at: string; archived_at: string | null;
        }
        Insert: {
          id?: string; school_id: string; module_key: string; page_key: string; title: string;
          status?: string; summary?: string | null; record_data?: Json; created_by?: string | null;
          updated_by?: string | null; created_at?: string; updated_at?: string; archived_at?: string | null;
        }
        Update: {
          id?: string; school_id?: string; module_key?: string; page_key?: string; title?: string;
          status?: string; summary?: string | null; record_data?: Json; created_by?: string | null;
          updated_by?: string | null; created_at?: string; updated_at?: string; archived_at?: string | null;
        }
        Relationships: []
      }
      module_workspace_settings: {
        Row: { school_id: string; module_key: string; page_key: string; settings: Json; updated_by: string | null; updated_at: string }
        Insert: { school_id: string; module_key: string; page_key?: string; settings?: Json; updated_by?: string | null; updated_at?: string }
        Update: { school_id?: string; module_key?: string; page_key?: string; settings?: Json; updated_by?: string | null; updated_at?: string }
        Relationships: []
      }
      module_workspace_events: {
        Row: {
          id: string; school_id: string; module_key: string; page_key: string; record_id: string;
          operation: string; actor_id: string | null; old_data: Json | null; new_data: Json | null; created_at: string;
        }
        Insert: {
          id?: string; school_id: string; module_key: string; page_key: string; record_id: string;
          operation: string; actor_id?: string | null; old_data?: Json | null; new_data?: Json | null; created_at?: string;
        }
        Update: {
          id?: string; school_id?: string; module_key?: string; page_key?: string; record_id?: string;
          operation?: string; actor_id?: string | null; old_data?: Json | null; new_data?: Json | null; created_at?: string;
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
