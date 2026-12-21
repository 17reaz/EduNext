export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  academics: {
    Tables: {
      academic_sessions: {
        Row: {
          end_date: string
          id: string
          is_active: boolean | null
          name: string
          school_id: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          end_date: string
          id?: string
          is_active?: boolean | null
          name: string
          school_id: string
          start_date: string
        }
        Update: {
          end_date?: string
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string
          start_date?: string
        }
        Relationships: []
      }
      class_routines: {
        Row: {
          class_id: string
          ends_at: string
          id: string
          period_no: number
          room: string | null
          school_id: string
          section_id: string | null
          staff_id: string | null
          starts_at: string
          subject_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          class_id: string
          ends_at: string
          id?: string
          period_no: number
          room?: string | null
          school_id: string
          section_id?: string | null
          staff_id?: string | null
          starts_at: string
          subject_id: string
          weekday: number
        }
        Update: {
          class_id?: string
          ends_at?: string
          id?: string
          period_no?: number
          room?: string | null
          school_id?: string
          section_id?: string | null
          staff_id?: string | null
          starts_at?: string
          subject_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "class_routines_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "class_routines_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "class_routines_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      class_subjects: {
        Row: {
          class_id: string
          school_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          school_id: string
          subject_id: string
        }
        Update: {
          class_id?: string
          school_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_subjects_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "class_subjects_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      classes: {
        Row: {
          id: string
          name: string
          numeric_level: number | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          numeric_level?: number | null
          school_id: string
        }
        Update: {
          id?: string
          name?: string
          numeric_level?: number | null
          school_id?: string
        }
        Relationships: []
      }
      lesson_plans: {
        Row: {
          class_id: string
          created_at: string
          id: string
          learning_objectives: string | null
          lesson_content: string | null
          planned_date: string | null
          school_id: string
          section_id: string | null
          session_id: string
          staff_id: string | null
          status: string
          subject_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          learning_objectives?: string | null
          lesson_content?: string | null
          planned_date?: string | null
          school_id: string
          section_id?: string | null
          session_id: string
          staff_id?: string | null
          status?: string
          subject_id: string
          title: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          learning_objectives?: string | null
          lesson_content?: string | null
          planned_date?: string | null
          school_id?: string
          section_id?: string | null
          session_id?: string
          staff_id?: string | null
          status?: string
          subject_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_plans_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_plans_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_plans_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      sections: {
        Row: {
          class_id: string
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          name: string
          school_id: string
        }
        Update: {
          class_id?: string
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string | null
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          id?: string
          name: string
          school_id: string
        }
        Update: {
          code?: string | null
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: []
      }
      teacher_assignments: {
        Row: {
          class_id: string
          created_at: string
          id: string
          school_id: string
          section_id: string | null
          session_id: string
          staff_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          school_id: string
          section_id?: string | null
          session_id: string
          staff_id: string
          subject_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          school_id?: string
          section_id?: string | null
          session_id?: string
          staff_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_assignments_school_id_class_id_fkey"
            columns: ["school_id", "class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_school_id_section_id_fkey"
            columns: ["school_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_school_id_session_id_fkey"
            columns: ["school_id", "session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_school_id_subject_id_fkey"
            columns: ["school_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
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
  admin_service: {
    Tables: {
      requests: {
        Row: {
          created_at: string
          description: string | null
          id: string
          request_no: string
          requested_by: string | null
          school_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          request_no: string
          requested_by?: string | null
          school_id: string
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          request_no?: string
          requested_by?: string | null
          school_id?: string
          status?: string
          title?: string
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
  admission: {
    Tables: {
      applicants: {
        Row: {
          applicant_no: string
          applied_at: string
          applied_class_id: string | null
          created_at: string
          date_of_birth: string | null
          full_name: string
          gender: string | null
          guardian_name: string | null
          guardian_phone: string | null
          id: string
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          applicant_no: string
          applied_at?: string
          applied_class_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name: string
          gender?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          school_id: string
          status?: string
        }
        Update: {
          applicant_no?: string
          applied_at?: string
          applied_class_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          gender?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          school_id?: string
          status?: string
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
  alumni: {
    Tables: {
      records: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          graduation_year: number | null
          id: string
          notes: string | null
          phone: string | null
          school_id: string
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name: string
          graduation_year?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          school_id: string
          student_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          graduation_year?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          school_id?: string
          student_id?: string | null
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
  assessment: {
    Tables: {
      exam_subjects: {
        Row: {
          exam_id: string
          id: string
          pass_marks: number
          school_id: string
          subject_id: string
          total_marks: number
        }
        ComputedFields: never
        Insert: {
          exam_id: string
          id?: string
          pass_marks: number
          school_id: string
          subject_id: string
          total_marks: number
        }
        Update: {
          exam_id?: string
          id?: string
          pass_marks?: number
          school_id?: string
          subject_id?: string
          total_marks?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_subjects_school_id_exam_id_fkey"
            columns: ["school_id", "exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      exams: {
        Row: {
          exam_date: string | null
          id: string
          name: string
          school_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          exam_date?: string | null
          id?: string
          name: string
          school_id: string
          session_id: string
        }
        Update: {
          exam_date?: string | null
          id?: string
          name?: string
          school_id?: string
          session_id?: string
        }
        Relationships: []
      }
      marks: {
        Row: {
          exam_subject_id: string
          id: string
          obtained_marks: number
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          exam_subject_id: string
          id?: string
          obtained_marks: number
          school_id: string
          student_id: string
        }
        Update: {
          exam_subject_id?: string
          id?: string
          obtained_marks?: number
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marks_school_id_exam_subject_id_fkey"
            columns: ["school_id", "exam_subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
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
  communications: {
    Tables: {
      messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          school_id: string
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          school_id: string
          status?: string
          subject: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          school_id?: string
          status?: string
          subject?: string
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
  discipline: {
    Tables: {
      incidents: {
        Row: {
          action_taken: string | null
          category: string
          created_at: string
          description: string
          id: string
          incident_date: string
          school_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          incident_date?: string
          school_id: string
          status?: string
          student_id: string
        }
        Update: {
          action_taken?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          incident_date?: string
          school_id?: string
          status?: string
          student_id?: string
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
  finance: {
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
  inventory: {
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
  library: {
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
  operations: {
    Tables: {
      attendance_records: {
        Row: {
          attendance_date: string
          created_at: string | null
          id: string
          school_id: string
          session_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          created_at?: string | null
          id?: string
          school_id: string
          session_id: string
          status: string
          student_id: string
        }
        Update: {
          attendance_date?: string
          created_at?: string | null
          id?: string
          school_id?: string
          session_id?: string
          status?: string
          student_id?: string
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
  people: {
    Tables: {
      guardians: {
        Row: {
          email: string | null
          full_name: string
          id: string
          occupation: string | null
          phone: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          full_name: string
          id?: string
          occupation?: string | null
          phone?: string | null
          school_id: string
        }
        Update: {
          email?: string | null
          full_name?: string
          id?: string
          occupation?: string | null
          phone?: string | null
          school_id?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          designation: string | null
          employee_code: string
          full_name: string
          id: string
          joining_date: string | null
          phone: string | null
          school_id: string
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          designation?: string | null
          employee_code: string
          full_name: string
          id?: string
          joining_date?: string | null
          phone?: string | null
          school_id: string
          status?: string | null
          user_id?: string | null
        }
        Update: {
          designation?: string | null
          employee_code?: string
          full_name?: string
          id?: string
          joining_date?: string | null
          phone?: string | null
          school_id?: string
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      student_enrollments: {
        Row: {
          class_id: string
          enrolled_at: string | null
          enrollment_status: string | null
          id: string
          roll_number: string | null
          school_id: string
          section_id: string
          session_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          enrolled_at?: string | null
          enrollment_status?: string | null
          id?: string
          roll_number?: string | null
          school_id: string
          section_id: string
          session_id: string
          student_id: string
        }
        Update: {
          class_id?: string
          enrolled_at?: string | null
          enrollment_status?: string | null
          id?: string
          roll_number?: string | null
          school_id?: string
          section_id?: string
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_enrollments_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          guardian_id: string
          is_primary: boolean | null
          relationship: string | null
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          guardian_id: string
          is_primary?: boolean | null
          relationship?: string | null
          school_id: string
          student_id: string
        }
        Update: {
          guardian_id?: string
          is_primary?: boolean | null
          relationship?: string | null
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_school_id_guardian_id_fkey"
            columns: ["school_id", "guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "student_guardians_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      students: {
        Row: {
          admission_date: string | null
          created_at: string
          date_of_birth: string | null
          first_name: string
          gender: string | null
          id: string
          last_name: string | null
          school_id: string
          status: string
          student_code: string
        }
        ComputedFields: never
        Insert: {
          admission_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          first_name: string
          gender?: string | null
          id?: string
          last_name?: string | null
          school_id: string
          status?: string
          student_code: string
        }
        Update: {
          admission_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          first_name?: string
          gender?: string | null
          id?: string
          last_name?: string | null
          school_id?: string
          status?: string
          student_code?: string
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
  public: {
    Tables: {
      school_directory: {
        Row: {
          address: string | null
          created_at: string
          description: string | null
          email: string | null
          id: string
          is_published: boolean
          logo_url: string | null
          phone: string | null
          school_name: string
          slug: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          is_published?: boolean
          logo_url?: string | null
          phone?: string | null
          school_name: string
          slug: string
          website_url?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          is_published?: boolean
          logo_url?: string | null
          phone?: string | null
          school_name?: string
          slug?: string
          website_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_assign_school_roles: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      can_manage_school_members: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      create_school_for_current_user: {
        Args: {
          p_address?: string
          p_admin_full_name: string
          p_email?: string
          p_phone?: string
          p_school_name: string
          p_slug: string
        }
        Returns: string
      }
      create_school_staff: {
        Args: {
          p_designation?: string
          p_employee_code: string
          p_full_name: string
          p_joining_date?: string
          p_phone?: string
          p_school_id: string
        }
        Returns: string
      }
      create_school_student: {
        Args: {
          p_admission_date?: string
          p_date_of_birth?: string
          p_first_name: string
          p_gender?: string
          p_last_name?: string
          p_school_id: string
          p_student_code: string
        }
        Returns: string
      }
      get_my_school_permissions: {
        Args: { p_school_id: string }
        Returns: {
          permission_key: string
        }[]
      }
      get_my_schools: {
        Args: Record<PropertyKey, never>
        Returns: {
          role_name: string
          school_id: string
          school_name: string
          school_status: string
          slug: string
        }[]
      }
      get_school_dashboard_stats: {
        Args: { p_school_id: string }
        Returns: Json
      }
      get_school_staff: {
        Args: { p_school_id: string }
        Returns: {
          designation: string
          employee_code: string
          full_name: string
          id: string
          joining_date: string
          phone: string
          status: string
        }[]
      }
      get_school_students: {
        Args: { p_school_id: string }
        Returns: {
          admission_date: string
          date_of_birth: string
          first_name: string
          gender: string
          id: string
          last_name: string
          status: string
          student_code: string
        }[]
      }
      provision_invited_school_member: {
        Args: {
          p_employee_code: string
          p_full_name: string
          p_role_name: string
          p_school_id: string
          p_user_id: string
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
  resources: {
    Tables: {
      documents: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          school_id: string
          storage_path: string | null
          title: string
          uploaded_by: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          school_id: string
          storage_path?: string | null
          title: string
          uploaded_by?: string | null
          visibility?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          school_id?: string
          storage_path?: string | null
          title?: string
          uploaded_by?: string | null
          visibility?: string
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
  transport: {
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
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  academics: {
    Enums: {},
  },
  admin_service: {
    Enums: {},
  },
  admission: {
    Enums: {},
  },
  alumni: {
    Enums: {},
  },
  assessment: {
    Enums: {},
  },
  communications: {
    Enums: {},
  },
  discipline: {
    Enums: {},
  },
  finance: {
    Enums: {},
  },
  inventory: {
    Enums: {},
  },
  library: {
    Enums: {},
  },
  operations: {
    Enums: {},
  },
  people: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
  resources: {
    Enums: {},
  },
  transport: {
    Enums: {},
  },
} as const
