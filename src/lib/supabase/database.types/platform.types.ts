// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type PlatformSchema = {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          school_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          school_id?: string | null
        }
        Relationships: []
      }
      billing_transactions: {
        Row: {
          amount: number
          billing_months: number | null
          created_at: string | null
          id: string
          paid_at: string | null
          payment_method: string | null
          payment_note: string | null
          payment_reference: string | null
          plan_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string | null
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          billing_months?: number | null
          created_at?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_reference?: string | null
          plan_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string | null
          subscription_id?: string | null
        }
        Update: {
          amount?: number
          billing_months?: number | null
          created_at?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_reference?: string | null
          plan_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_transactions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_transactions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          created_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          billing_cycle: string
          created_at: string
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string
          created_at?: string
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          created_at?: string
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancelled_at: string | null
          expires_at: string | null
          grace_period_ends_at: string | null
          id: string
          plan_id: string
          school_id: string
          started_at: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          expires_at?: string | null
          grace_period_ends_at?: string | null
          id?: string
          plan_id: string
          school_id: string
          started_at?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          expires_at?: string | null
          grace_period_ends_at?: string | null
          id?: string
          plan_id?: string
          school_id?: string
          started_at?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_billing_transaction: {
        Args: { p_transaction_id: string }
        Returns: string
      }
      get_school_entitlements: { Args: { p_school_id: string }; Returns: Json }
      reject_billing_transaction: {
        Args: { p_reason?: string; p_transaction_id: string }
        Returns: undefined
      }
      request_renewal: {
        Args: {
          p_billing_months: number
          p_payment_method: string
          p_payment_note?: string
          p_payment_reference?: string
          p_plan_id: string
          p_school_id: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
