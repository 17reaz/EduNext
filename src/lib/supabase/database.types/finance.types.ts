// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type FinanceSchema = {
    Tables: {
      expenses: {
        Row: {
          amount: number
          description: string
          expense_date: string | null
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          description: string
          expense_date?: string | null
          id?: string
          school_id: string
        }
        Update: {
          amount?: number
          description?: string
          expense_date?: string | null
          id?: string
          school_id?: string
        }
        Relationships: []
      }
      fee_categories: {
        Row: {
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          school_id: string
        }
        Update: {
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: []
      }
      fee_invoices: {
        Row: {
          created_at: string | null
          discount: number
          due_date: string | null
          id: string
          invoice_date: string | null
          invoice_number: string
          school_id: string
          status: string
          student_id: string
          subtotal: number
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          discount?: number
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number: string
          school_id: string
          status?: string
          student_id: string
          subtotal?: number
          total_amount?: number
        }
        Update: {
          created_at?: string | null
          discount?: number
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string
          school_id?: string
          status?: string
          student_id?: string
          subtotal?: number
          total_amount?: number
        }
        Relationships: []
      }
      fee_structures: {
        Row: {
          amount: number
          class_id: string
          fee_category_id: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          class_id: string
          fee_category_id: string
          id?: string
          school_id: string
        }
        Update: {
          amount?: number
          class_id?: string
          fee_category_id?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_school_id_fee_category_id_fkey"
            columns: ["school_id", "fee_category_id"]
            isOneToOne: false
            referencedRelation: "fee_categories"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          description: string
          id: string
          invoice_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          description: string
          id?: string
          invoice_id: string
          school_id: string
        }
        Update: {
          amount?: number
          description?: string
          id?: string
          invoice_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_school_id_invoice_id_fkey"
            columns: ["school_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "fee_invoices"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          invoice_id: string
          payment_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          invoice_id: string
          payment_id: string
          school_id: string
        }
        Update: {
          amount?: number
          invoice_id?: string
          payment_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_school_id_invoice_id_fkey"
            columns: ["school_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "fee_invoices"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_allocations_school_id_payment_id_fkey"
            columns: ["school_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          id: string
          payment_date: string | null
          payment_method: string | null
          school_id: string
          status: string | null
          student_id: string
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          payment_date?: string | null
          payment_method?: string | null
          school_id: string
          status?: string | null
          student_id: string
          transaction_reference?: string | null
        }
        Update: {
          amount?: number
          id?: string
          payment_date?: string | null
          payment_method?: string | null
          school_id?: string
          status?: string | null
          student_id?: string
          transaction_reference?: string | null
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
