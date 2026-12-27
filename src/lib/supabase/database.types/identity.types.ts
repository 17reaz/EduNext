// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type IdentitySchema = {
    Tables: {
      membership_roles: {
        Row: {
          membership_id: string
          role_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          membership_id: string
          role_id: string
          school_id: string
        }
        Update: {
          membership_id?: string
          role_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_roles_school_id_membership_id_fkey"
            columns: ["school_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "membership_roles_school_id_role_id_fkey"
            columns: ["school_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      permissions: {
        Row: {
          description: string | null
          id: string
          permission_key: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          permission_key: string
        }
        Update: {
          description?: string | null
          id?: string
          permission_key?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          permission_id: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          permission_id: string
          role_id: string
        }
        Update: {
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          description: string | null
          id: string
          is_system: boolean
          name: string
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
          school_id?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
          school_id?: string | null
        }
        Relationships: []
      }
      school_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          employee_code: string
          expires_at: string
          full_name: string
          id: string
          invited_by: string
          invited_user_id: string | null
          role_id: string
          school_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          employee_code: string
          expires_at?: string
          full_name: string
          id?: string
          invited_by: string
          invited_user_id?: string | null
          role_id: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          employee_code?: string
          expires_at?: string
          full_name?: string
          id?: string
          invited_by?: string
          invited_user_id?: string | null
          role_id?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_invitations_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_memberships: {
        Row: {
          id: string
          joined_at: string | null
          school_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string | null
          school_id: string
          status?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          school_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
