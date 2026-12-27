// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type TransportSchema = {
    Tables: {
      routes: {
        Row: {
          end_point: string | null
          id: string
          monthly_fee: number
          name: string
          school_id: string
          start_point: string | null
          status: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          end_point?: string | null
          id?: string
          monthly_fee?: number
          name: string
          school_id: string
          start_point?: string | null
          status?: string
          vehicle_id?: string | null
        }
        Update: {
          end_point?: string | null
          id?: string
          monthly_fee?: number
          name?: string
          school_id?: string
          start_point?: string | null
          status?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "routes_school_id_vehicle_id_fkey"
            columns: ["school_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      vehicles: {
        Row: {
          capacity: number | null
          id: string
          registration_no: string
          school_id: string
          status: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          id?: string
          registration_no: string
          school_id: string
          status?: string
          vehicle_type?: string | null
        }
        Update: {
          capacity?: number | null
          id?: string
          registration_no?: string
          school_id?: string
          status?: string
          vehicle_type?: string | null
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
