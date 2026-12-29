// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type TransportSchema = {
    Tables: {

      route_stops: {
        Row: { id: string; school_id: string; route_id: string; stop_name: string; stop_order: number; pickup_time: string | null; dropoff_time: string | null; monthly_fee: number; status: string; created_at: string; updated_at: string }
        Insert: { id?: string; school_id: string; route_id: string; stop_name: string; stop_order: number; pickup_time?: string | null; dropoff_time?: string | null; monthly_fee?: number; status?: string; created_at?: string; updated_at?: string }
        Update: { id?: string; school_id?: string; route_id?: string; stop_name?: string; stop_order?: number; pickup_time?: string | null; dropoff_time?: string | null; monthly_fee?: number; status?: string; created_at?: string; updated_at?: string }
        Relationships: []
      }
      passenger_assignments: {
        Row: { id: string; school_id: string; student_id: string; route_id: string; stop_id: string | null; start_date: string; end_date: string | null; status: string; notes: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; school_id: string; student_id: string; route_id: string; stop_id?: string | null; start_date?: string; end_date?: string | null; status?: string; notes?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; school_id?: string; student_id?: string; route_id?: string; stop_id?: string | null; start_date?: string; end_date?: string | null; status?: string; notes?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      fuel_logs: {
        Row: { id: string; school_id: string; vehicle_id: string; fuel_date: string; litres: number; unit_price: number; total_cost: number; odometer: number | null; supplier: string | null; receipt_reference: string | null; notes: string | null; created_at: string }
        Insert: { id?: string; school_id: string; vehicle_id: string; fuel_date?: string; litres: number; unit_price: number; odometer?: number | null; supplier?: string | null; receipt_reference?: string | null; notes?: string | null; created_at?: string }
        Update: { id?: string; school_id?: string; vehicle_id?: string; fuel_date?: string; litres?: number; unit_price?: number; odometer?: number | null; supplier?: string | null; receipt_reference?: string | null; notes?: string | null; created_at?: string }
        Relationships: []
      }
      maintenance_records: {
        Row: { id: string; school_id: string; vehicle_id: string; service_type: string; service_date: string; odometer: number | null; cost: number; vendor: string | null; next_service_date: string | null; status: string; notes: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; school_id: string; vehicle_id: string; service_type: string; service_date?: string; odometer?: number | null; cost?: number; vendor?: string | null; next_service_date?: string | null; status?: string; notes?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; school_id?: string; vehicle_id?: string; service_type?: string; service_date?: string; odometer?: number | null; cost?: number; vendor?: string | null; next_service_date?: string | null; status?: string; notes?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      transport_settings: {
        Row: { school_id: string; settings: Json; updated_by: string | null; updated_at: string }
        Insert: { school_id: string; settings?: Json; updated_by?: string | null; updated_at?: string }
        Update: { school_id?: string; settings?: Json; updated_by?: string | null; updated_at?: string }
        Relationships: []
      }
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
      get_transport_students: {
        Args: { p_school_id: string }
        Returns: { id: string; student_code: string; first_name: string; last_name: string | null }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
