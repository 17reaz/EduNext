// Generated from the connected Supabase project. Keep in sync with migrations.
import type { Json } from "./json.types"
export type { Json }

export type AlumniSchema = {
    Tables: {
      event_registrations: {
        Row: {
          alumni_id: string | null
          created_at: string
          email: string | null
          event_id: string
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          alumni_id?: string | null
          created_at?: string
          email?: string | null
          event_id: string
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          school_id: string
          status?: string
        }
        Update: {
          alumni_id?: string | null
          created_at?: string
          email?: string | null
          event_id?: string
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          school_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_school_id_alumni_id_fkey"
            columns: ["school_id", "alumni_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_school_id_event_id_fkey"
            columns: ["school_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          event_type: string
          id: string
          registration_deadline: string | null
          school_id: string
          slug: string
          starts_at: string
          status: string
          title: string
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          registration_deadline?: string | null
          school_id: string
          slug: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          registration_deadline?: string | null
          school_id?: string
          slug?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      records: {
        Row: {
          batch_name: string | null
          city: string | null
          created_at: string
          current_occupation: string | null
          email: string | null
          full_name: string
          graduation_year: number | null
          id: string
          notes: string | null
          phone: string | null
          profile_photo_path: string | null
          profile_visibility: boolean
          school_id: string
          student_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_name?: string | null
          city?: string | null
          created_at?: string
          current_occupation?: string | null
          email?: string | null
          full_name: string
          graduation_year?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          profile_photo_path?: string | null
          profile_visibility?: boolean
          school_id: string
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          batch_name?: string | null
          city?: string | null
          created_at?: string
          current_occupation?: string | null
          email?: string | null
          full_name?: string
          graduation_year?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          profile_photo_path?: string | null
          profile_visibility?: boolean
          school_id?: string
          student_id?: string | null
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
