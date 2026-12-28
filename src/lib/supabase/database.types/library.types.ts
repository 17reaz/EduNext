// Generated Supabase schema types. Keep schema definitions separated by database schema.
export type LibrarySchema = {
  Tables: {
    book_copies: {
      Row: { accession_no: string; acquired_at: string | null; book_id: string; condition: string; id: string; notes: string | null; price: number | null; school_id: string; status: string }
      Insert: { accession_no: string; acquired_at?: string | null; book_id: string; condition?: string; id?: string; notes?: string | null; price?: number | null; school_id: string; status?: string }
      Update: { accession_no?: string; acquired_at?: string | null; book_id?: string; condition?: string; id?: string; notes?: string | null; price?: number | null; school_id?: string; status?: string }
      Relationships: [{ foreignKeyName: "book_copies_school_id_book_id_fkey"; columns: ["school_id","book_id"]; isOneToOne: false; referencedRelation: "books"; referencedColumns: ["school_id","id"] }]
    }
    books: {
      Row: { archived_at: string | null; author: string | null; category: string | null; created_at: string; description: string | null; edition: string | null; id: string; isbn: string | null; language: string | null; publication_year: number | null; publisher: string | null; school_id: string; shelf_location: string | null; title: string }
      Insert: { archived_at?: string | null; author?: string | null; category?: string | null; created_at?: string; description?: string | null; edition?: string | null; id?: string; isbn?: string | null; language?: string | null; publication_year?: number | null; publisher?: string | null; school_id: string; shelf_location?: string | null; title: string }
      Update: { archived_at?: string | null; author?: string | null; category?: string | null; created_at?: string; description?: string | null; edition?: string | null; id?: string; isbn?: string | null; language?: string | null; publication_year?: number | null; publisher?: string | null; school_id?: string; shelf_location?: string | null; title?: string }
      Relationships: []
    }
    loans: {
      Row: { book_copy_id: string; due_at: string; fine_amount: number; id: string; issued_at: string; notes: string | null; renewal_count: number; returned_at: string | null; school_id: string; status: string; student_id: string }
      Insert: { book_copy_id: string; due_at: string; fine_amount?: number; id?: string; issued_at?: string; notes?: string | null; renewal_count?: number; returned_at?: string | null; school_id: string; status?: string; student_id: string }
      Update: { book_copy_id?: string; due_at?: string; fine_amount?: number; id?: string; issued_at?: string; notes?: string | null; renewal_count?: number; returned_at?: string | null; school_id?: string; status?: string; student_id?: string }
      Relationships: [
        { foreignKeyName: "loans_school_id_book_copy_id_fkey"; columns: ["school_id","book_copy_id"]; isOneToOne: false; referencedRelation: "book_copies"; referencedColumns: ["school_id","id"] },
        { foreignKeyName: "loans_school_id_student_id_fkey"; columns: ["school_id","student_id"]; isOneToOne: false; referencedRelation: "students"; referencedColumns: ["school_id","id"] }
      ]
    }
    settings: {
      Row: { fine_per_day: number; grace_days: number; loan_period_days: number; max_active_loans: number; renewal_limit: number; school_id: string; updated_at: string; updated_by: string | null }
      Insert: { fine_per_day?: number; grace_days?: number; loan_period_days?: number; max_active_loans?: number; renewal_limit?: number; school_id: string; updated_at?: string; updated_by?: string | null }
      Update: { fine_per_day?: number; grace_days?: number; loan_period_days?: number; max_active_loans?: number; renewal_limit?: number; school_id?: string; updated_at?: string; updated_by?: string | null }
      Relationships: []
    }
  }
  Views: { [_ in never]: never }
  Functions: {
    get_library_students: { Args: { p_school_id: string }; Returns: { first_name: string; id: string; last_name: string | null; status: string; student_code: string }[] }
    create_book_with_copies: { Args: { p_accession_prefix: string; p_author?: string | null; p_category?: string | null; p_copy_count?: number; p_description?: string | null; p_edition?: string | null; p_isbn?: string | null; p_language?: string | null; p_publication_year?: number | null; p_publisher?: string | null; p_school_id: string; p_shelf_location?: string | null; p_title: string }; Returns: string }
    issue_book: { Args: { p_book_copy_id: string; p_due_at?: string | null; p_school_id: string; p_student_id: string }; Returns: string }
    renew_loan: { Args: { p_due_at?: string | null; p_loan_id: string; p_school_id: string }; Returns: string }
    return_book: { Args: { p_loan_id: string; p_school_id: string }; Returns: number }
  }
  Enums: { [_ in never]: never }
  CompositeTypes: { [_ in never]: never }
};
