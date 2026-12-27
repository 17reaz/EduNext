// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type PrivateSchema = {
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
