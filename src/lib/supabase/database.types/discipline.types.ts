// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type DisciplineSchema = {
    Tables: {
      incidents: {
        Row: {
          action_taken: string | null
          category: string
          created_at: string
          description: string
          id: string
          incident_date: string
          location: string | null
          reported_by: string | null
          resolution_notes: string | null
          resolved_at: string | null
          school_id: string
          severity: string
          status: string
          student_id: string
          updated_at: string
          witnesses: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          incident_date?: string
          location?: string | null
          reported_by?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          school_id: string
          severity?: string
          status?: string
          student_id: string
          updated_at?: string
          witnesses?: string | null
        }
        Update: {
          action_taken?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          incident_date?: string
          location?: string | null
          reported_by?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          school_id?: string
          severity?: string
          status?: string
          student_id?: string
          updated_at?: string
          witnesses?: string | null
        }
        Relationships: []
      }
      parent_contacts: {
        Row: {
          contact_method: string
          contact_person: string
          contacted_at: string
          contacted_by: string | null
          created_at: string
          follow_up_date: string | null
          id: string
          incident_id: string | null
          notes: string | null
          outcome: string
          school_id: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_method: string
          contact_person: string
          contacted_at?: string
          contacted_by?: string | null
          created_at?: string
          follow_up_date?: string | null
          id?: string
          incident_id?: string | null
          notes?: string | null
          outcome?: string
          school_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          contact_method?: string
          contact_person?: string
          contacted_at?: string
          contacted_by?: string | null
          created_at?: string
          follow_up_date?: string | null
          id?: string
          incident_id?: string | null
          notes?: string | null
          outcome?: string
          school_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_contacts_school_id_incident_id_fkey"
            columns: ["school_id", "incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_inspections: {
        Row: {
          action_taken: string | null
          bag_status: string
          created_at: string
          findings: string | null
          follow_up_date: string | null
          grooming_status: string
          id: string
          id_card_status: string
          inspected_by: string | null
          inspection_date: string
          inspection_type: string
          school_id: string
          status: string
          student_id: string
          uniform_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          bag_status?: string
          created_at?: string
          findings?: string | null
          follow_up_date?: string | null
          grooming_status?: string
          id?: string
          id_card_status?: string
          inspected_by?: string | null
          inspection_date?: string
          inspection_type?: string
          school_id: string
          status?: string
          student_id: string
          uniform_status?: string
          updated_at?: string
        }
        Update: {
          action_taken?: string | null
          bag_status?: string
          created_at?: string
          findings?: string | null
          follow_up_date?: string | null
          grooming_status?: string
          id?: string
          id_card_status?: string
          inspected_by?: string | null
          inspection_date?: string
          inspection_type?: string
          school_id?: string
          status?: string
          student_id?: string
          uniform_status?: string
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
