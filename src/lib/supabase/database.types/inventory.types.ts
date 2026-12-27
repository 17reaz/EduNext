// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type InventorySchema = {
    Tables: {
      items: {
        Row: {
          category: string | null
          created_at: string
          id: string
          name: string
          reorder_level: number
          school_id: string
          sku: string | null
          unit: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          name: string
          reorder_level?: number
          school_id: string
          sku?: string | null
          unit?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          name?: string
          reorder_level?: number
          school_id?: string
          sku?: string | null
          unit?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          id: string
          item_id: string
          movement_date: string
          movement_type: string
          quantity: number
          reference: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_id: string
          movement_date?: string
          movement_type: string
          quantity: number
          reference?: string | null
          school_id: string
        }
        Update: {
          id?: string
          item_id?: string
          movement_date?: string
          movement_type?: string
          quantity?: number
          reference?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_school_id_item_id_fkey"
            columns: ["school_id", "item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["school_id", "id"]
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
