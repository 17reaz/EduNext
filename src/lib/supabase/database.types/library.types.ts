// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

export type LibrarySchema = {
    Tables: {
      book_copies: {
        Row: {
          accession_no: string
          book_id: string
          id: string
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accession_no: string
          book_id: string
          id?: string
          school_id: string
          status?: string
        }
        Update: {
          accession_no?: string
          book_id?: string
          id?: string
          school_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_copies_school_id_book_id_fkey"
            columns: ["school_id", "book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      books: {
        Row: {
          author: string | null
          category: string | null
          created_at: string
          id: string
          isbn: string | null
          publisher: string | null
          school_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category?: string | null
          created_at?: string
          id?: string
          isbn?: string | null
          publisher?: string | null
          school_id: string
          title: string
        }
        Update: {
          author?: string | null
          category?: string | null
          created_at?: string
          id?: string
          isbn?: string | null
          publisher?: string | null
          school_id?: string
          title?: string
        }
        Relationships: []
      }
      loans: {
        Row: {
          book_copy_id: string
          due_at: string
          id: string
          issued_at: string
          returned_at: string | null
          school_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          book_copy_id: string
          due_at: string
          id?: string
          issued_at?: string
          returned_at?: string | null
          school_id: string
          status?: string
          student_id: string
        }
        Update: {
          book_copy_id?: string
          due_at?: string
          id?: string
          issued_at?: string
          returned_at?: string | null
          school_id?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_school_id_book_copy_id_fkey"
            columns: ["school_id", "book_copy_id"]
            isOneToOne: false
            referencedRelation: "book_copies"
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
