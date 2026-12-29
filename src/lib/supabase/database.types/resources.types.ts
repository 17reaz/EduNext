// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type ResourcesSchema = {
  Tables: {
    documents: {
      Row: {
        archived_at: string | null
        category: string | null
        created_at: string
        description: string | null
        file_name: string | null
        file_size: number | null
        folder_id: string | null
        id: string
        mime_type: string | null
        retention_until: string | null
        school_id: string
        storage_path: string | null
        title: string
        updated_at: string
        uploaded_by: string | null
        version_no: number
        visibility: string
      }
      Insert: {
        archived_at?: string | null
        category?: string | null
        created_at?: string
        description?: string | null
        file_name?: string | null
        file_size?: number | null
        folder_id?: string | null
        id?: string
        mime_type?: string | null
        retention_until?: string | null
        school_id: string
        storage_path?: string | null
        title: string
        updated_at?: string
        uploaded_by?: string | null
        version_no?: number
        visibility?: string
      }
      Update: {
        archived_at?: string | null
        category?: string | null
        created_at?: string
        description?: string | null
        file_name?: string | null
        file_size?: number | null
        folder_id?: string | null
        id?: string
        mime_type?: string | null
        retention_until?: string | null
        school_id?: string
        storage_path?: string | null
        title?: string
        updated_at?: string
        uploaded_by?: string | null
        version_no?: number
        visibility?: string
      }
      Relationships: []
    }
    folders: {
      Row: { archived_at: string | null; created_at: string; created_by: string | null; id: string; name: string; parent_id: string | null; school_id: string; updated_at: string }
      Insert: { archived_at?: string | null; created_at?: string; created_by?: string | null; id?: string; name: string; parent_id?: string | null; school_id: string; updated_at?: string }
      Update: { archived_at?: string | null; created_at?: string; created_by?: string | null; id?: string; name?: string; parent_id?: string | null; school_id?: string; updated_at?: string }
      Relationships: []
    }
    document_versions: {
      Row: { change_note: string | null; created_at: string; document_id: string; file_name: string; file_size: number; id: string; mime_type: string | null; school_id: string; storage_path: string; uploaded_by: string | null; version_no: number }
      Insert: { change_note?: string | null; created_at?: string; document_id: string; file_name: string; file_size: number; id?: string; mime_type?: string | null; school_id: string; storage_path: string; uploaded_by?: string | null; version_no: number }
      Update: { change_note?: string | null; created_at?: string; document_id?: string; file_name?: string; file_size?: number; id?: string; mime_type?: string | null; school_id?: string; storage_path?: string; uploaded_by?: string | null; version_no?: number }
      Relationships: []
    }
    document_events: {
      Row: { actor_id: string | null; created_at: string; details: Json; document_id: string | null; event_type: string; folder_id: string | null; id: string; school_id: string }
      Insert: { actor_id?: string | null; created_at?: string; details?: Json; document_id?: string | null; event_type: string; folder_id?: string | null; id?: string; school_id: string }
      Update: { actor_id?: string | null; created_at?: string; details?: Json; document_id?: string | null; event_type?: string; folder_id?: string | null; id?: string; school_id?: string }
      Relationships: []
    }
  }
  Views: { [_ in never]: never }
  Functions: { [_ in never]: never }
  Enums: { [_ in never]: never }
  CompositeTypes: { [_ in never]: never }
}
