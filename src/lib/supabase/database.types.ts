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
      student_access_cards: {
        Row: {
          card_number: string
          card_type: string
          created_at: string
          expires_at: string | null
          id: string
          issued_at: string
          issued_by: string | null
          notes: string | null
          qr_token: string
          revoked_at: string | null
          school_id: string
          status: string
          student_id: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_number: string
          card_type: string
          created_at?: string
          expires_at?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          notes?: string | null
          qr_token?: string
          revoked_at?: string | null
          school_id: string
          status?: string
          student_id: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          card_number?: string
          card_type?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          notes?: string | null
          qr_token?: string
          revoked_at?: string | null
          school_id?: string
          status?: string
          student_id?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_access_cards_student_fk"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "student_access_cards_template_fk"
            columns: ["school_id", "template_id"]
            isOneToOne: false
            referencedRelation: "student_card_templates"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      student_card_templates: {
        Row: {
          card_type: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          is_default: boolean
          layout: NonNullable<Json>
          name: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          layout?: NonNullable<Json>
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          card_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          layout?: NonNullable<Json>
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_documents: {
        Row: {
          created_at: string
          document_type: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          school_id: string
          storage_path: string
          student_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_type: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          school_id: string
          storage_path: string
          student_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          document_type?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          school_id?: string
          storage_path?: string
          student_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_documents_student_fk"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "id"]
          },
        ]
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
          blood_group: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          first_name: string
          gender: string | null
          id: string
          last_name: string | null
          notes: string | null
          permanent_address: string | null
          phone: string | null
          photo_path: string | null
          present_address: string | null
          previous_school: string | null
          school_id: string
          status: string
          student_code: string
        }
        ComputedFields: never
        Insert: {
          admission_date?: string | null
          blood_group?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name: string
          gender?: string | null
          id?: string
          last_name?: string | null
          notes?: string | null
          permanent_address?: string | null
          phone?: string | null
          photo_path?: string | null
          present_address?: string | null
          previous_school?: string | null
          school_id: string
          status?: string
          student_code: string
        }
        Update: {
          admission_date?: string | null
          blood_group?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name?: string
          gender?: string | null
          id?: string
          last_name?: string | null
          notes?: string | null
          permanent_address?: string | null
          phone?: string | null
          photo_path?: string | null
          present_address?: string | null
          previous_school?: string | null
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
      cache: {
        Row: {
          expiration: string
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          expiration: string
          key: string
          value: string
        }
        Update: {
          expiration?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      cache_locks: {
        Row: {
          expiration: string
          key: string
          owner: string
        }
        ComputedFields: never
        Insert: {
          expiration: string
          key: string
          owner: string
        }
        Update: {
          expiration?: string
          key?: string
          owner?: string
        }
        Relationships: []
      }
      failed_jobs: {
        Row: {
          connection: string
          error: string
          failed_at: string
          id: number
          job_id: string
          payload: string
          queue: string
        }
        ComputedFields: never
        Insert: {
          connection: string
          error: string
          failed_at: string
          id?: number
          job_id: string
          payload: string
          queue: string
        }
        Update: {
          connection?: string
          error?: string
          failed_at?: string
          id?: number
          job_id?: string
          payload?: string
          queue?: string
        }
        Relationships: []
      }
      hr_employee_attendance: {
        Row: {
          attendance_date: string
          check_in: string | null
          check_out: string | null
          created_at: string
          id: string
          recorded_by: string | null
          remarks: string | null
          school_id: string
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attendance_date?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          id?: string
          recorded_by?: string | null
          remarks?: string | null
          school_id: string
          staff_id: string
          status?: string
        }
        Update: {
          attendance_date?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          id?: string
          recorded_by?: string | null
          remarks?: string | null
          school_id?: string
          staff_id?: string
          status?: string
        }
        Relationships: []
      }
      hr_employee_profiles: {
        Row: {
          bank_account_name: string | null
          bank_account_number: string | null
          bank_name: string | null
          confirmation_date: string | null
          contract_end_date: string | null
          created_at: string
          date_of_birth: string | null
          department: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          employment_status: string
          employment_type: string
          gender: string | null
          id: string
          national_id: string | null
          permanent_address: string | null
          present_address: string | null
          school_id: string
          staff_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          confirmation_date?: string | null
          contract_end_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          department?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_status?: string
          employment_type?: string
          gender?: string | null
          id?: string
          national_id?: string | null
          permanent_address?: string | null
          present_address?: string | null
          school_id: string
          staff_id: string
          updated_at?: string
        }
        Update: {
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          confirmation_date?: string | null
          contract_end_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          department?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_status?: string
          employment_type?: string
          gender?: string | null
          id?: string
          national_id?: string | null
          permanent_address?: string | null
          present_address?: string | null
          school_id?: string
          staff_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      hr_leave_applications: {
        Row: {
          created_at: string
          days: number
          end_date: string
          id: string
          leave_type_id: string
          reason: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          staff_id: string
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days: number
          end_date: string
          id?: string
          leave_type_id: string
          reason: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          staff_id: string
          start_date: string
          status?: string
        }
        Update: {
          created_at?: string
          days?: number
          end_date?: string
          id?: string
          leave_type_id?: string
          reason?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          staff_id?: string
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_leave_applications_school_id_leave_type_id_fkey"
            columns: ["school_id", "leave_type_id"]
            isOneToOne: false
            referencedRelation: "hr_leave_types"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      hr_leave_types: {
        Row: {
          annual_quota: number
          created_at: string
          id: string
          is_active: boolean
          is_paid: boolean
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          annual_quota?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_paid?: boolean
          name: string
          school_id: string
        }
        Update: {
          annual_quota?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_paid?: boolean
          name?: string
          school_id?: string
        }
        Relationships: []
      }
      hr_payroll_entries: {
        Row: {
          allowances: number
          basic_salary: number
          bonus: number
          created_at: string
          deductions: number
          id: string
          net_salary: number | null
          paid_at: string | null
          payment_reference: string | null
          payment_status: string
          payroll_period_id: string
          school_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          allowances?: number
          basic_salary?: number
          bonus?: number
          created_at?: string
          deductions?: number
          id?: string
          net_salary?: never
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          payroll_period_id: string
          school_id: string
          staff_id: string
        }
        Update: {
          allowances?: number
          basic_salary?: number
          bonus?: number
          created_at?: string
          deductions?: number
          id?: string
          net_salary?: never
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          payroll_period_id?: string
          school_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_payroll_entries_school_id_payroll_period_id_fkey"
            columns: ["school_id", "payroll_period_id"]
            isOneToOne: false
            referencedRelation: "hr_payroll_periods"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      hr_payroll_periods: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          payment_date: string | null
          period_end: string
          period_name: string
          period_start: string
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          payment_date?: string | null
          period_end: string
          period_name: string
          period_start: string
          school_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          payment_date?: string | null
          period_end?: string
          period_name?: string
          period_start?: string
          school_id?: string
          status?: string
        }
        Relationships: []
      }
      hr_profile_update_requests: {
        Row: {
          created_at: string
          id: string
          reason: string | null
          requested_changes: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string | null
          requested_changes?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          staff_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string | null
          requested_changes?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          staff_id?: string
          status?: string
        }
        Relationships: []
      }
      hr_schedule_overrides: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          ends_at: string | null
          id: string
          override_date: string
          reason: string
          school_id: string
          staff_id: string
          starts_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          override_date: string
          reason: string
          school_id: string
          staff_id: string
          starts_at?: string | null
          status?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          override_date?: string
          reason?: string
          school_id?: string
          staff_id?: string
          starts_at?: string | null
          status?: string
        }
        Relationships: []
      }
      hr_work_schedules: {
        Row: {
          break_minutes: number
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          school_id: string
          starts_at: string
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          school_id: string
          starts_at: string
          working_days?: number[]
        }
        Update: {
          break_minutes?: number
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          school_id?: string
          starts_at?: string
          working_days?: number[]
        }
        Relationships: []
      }
      job_batch_jobs: {
        Row: {
          batch_id: string
          job_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          job_id: string
          status: string
        }
        Update: {
          batch_id?: string
          job_id?: string
          status?: string
        }
        Relationships: []
      }
      job_batches: {
        Row: {
          cancelled_at: string | null
          created_at: string
          failed_jobs: number
          finished_at: string | null
          id: string
          name: string | null
          options: string
          pending_jobs: number
          total_jobs: number
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at: string
          failed_jobs: number
          finished_at?: string | null
          id: string
          name?: string | null
          options: string
          pending_jobs: number
          total_jobs: number
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          failed_jobs?: number
          finished_at?: string | null
          id?: string
          name?: string | null
          options?: string
          pending_jobs?: number
          total_jobs?: number
        }
        Relationships: []
      }
      jobs: {
        Row: {
          attempts: number
          available_at: string
          created_at: string
          id: number
          payload: string
          queue: string
          reserved_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          available_at: string
          created_at: string
          id?: number
          payload: string
          queue: string
          reserved_at?: string | null
        }
        Update: {
          attempts?: number
          available_at?: string
          created_at?: string
          id?: number
          payload?: string
          queue?: string
          reserved_at?: string | null
        }
        Relationships: []
      }
      migrations: {
        Row: {
          batch: number
          id: number
          migration: string
        }
        ComputedFields: never
        Insert: {
          batch: number
          id?: number
          migration: string
        }
        Update: {
          batch?: number
          id?: number
          migration?: string
        }
        Relationships: []
      }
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
      sessions: {
        Row: {
          id: string
          ip_address: string | null
          last_activity: string
          payload: string
          user_agent: string | null
          user_id: number | null
        }
        ComputedFields: never
        Insert: {
          id: string
          ip_address?: string | null
          last_activity: string
          payload: string
          user_agent?: string | null
          user_id?: number | null
        }
        Update: {
          id?: string
          ip_address?: string | null
          last_activity?: string
          payload?: string
          user_agent?: string | null
          user_id?: number | null
        }
        Relationships: []
      }
      sms_credit_ledger: {
        Row: {
          created_at: string
          created_by: string | null
          credits: number
          id: string
          note: string | null
          reference_id: string | null
          school_id: string
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          credits: number
          id?: string
          note?: string | null
          reference_id?: string | null
          school_id: string
          transaction_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credits?: number
          id?: string
          note?: string | null
          reference_id?: string | null
          school_id?: string
          transaction_type?: string
        }
        Relationships: []
      }
      sms_delivery_logs: {
        Row: {
          created_at: string
          created_by: string | null
          finalized_at: string | null
          id: string
          message: string
          provider_response: string | null
          recipient: string
          school_id: string
          sms_units: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finalized_at?: string | null
          id?: string
          message: string
          provider_response?: string | null
          recipient: string
          school_id: string
          sms_units?: number
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finalized_at?: string | null
          id?: string
          message?: string
          provider_response?: string | null
          recipient?: string
          school_id?: string
          sms_units?: number
          status?: string
        }
        Relationships: []
      }
      sms_recharge_requests: {
        Row: {
          amount_bdt: number
          created_at: string
          created_by: string
          id: string
          note: string | null
          payer_number: string | null
          payment_method: string
          requested_credits: number
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          amount_bdt: number
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          payer_number?: string | null
          payment_method: string
          requested_credits: number
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string
          transaction_id: string
        }
        Update: {
          amount_bdt?: number
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          payer_number?: string | null
          payment_method?: string
          requested_credits?: number
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string
          transaction_id?: string
        }
        Relationships: []
      }
      sms_wallets: {
        Row: {
          created_at: string
          credit_balance: number
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_balance?: number
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credit_balance?: number
          school_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string | null
          email: string
          email_verified_at: string | null
          id: number
          name: string
          password: string
          remember_token: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          email_verified_at?: string | null
          id?: number
          name: string
          password: string
          remember_token?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          email_verified_at?: string | null
          id?: number
          name?: string
          password?: string
          remember_token?: string | null
          updated_at?: string | null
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
      can_send_school_email: { Args: { p_school_id: string }; Returns: boolean }
      can_send_school_sms: { Args: { p_school_id: string }; Returns: boolean }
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
      delete_school_role: {
        Args: { p_role_id: string; p_school_id: string }
        Returns: undefined
      }
      get_hr_overview: { Args: { p_school_id: string }; Returns: Json }
      get_invitable_school_roles: {
        Args: { p_school_id: string }
        Returns: {
          description: string
          is_system: boolean
          role_id: string
          role_name: string
        }[]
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
      get_school_invitations: {
        Args: { p_school_id: string }
        Returns: {
          created_at: string
          email: string
          employee_code: string
          expires_at: string
          full_name: string
          id: string
          role_name: string
          status: string
        }[]
      }
      get_school_permission_catalog: {
        Args: { p_school_id: string }
        Returns: {
          description: string
          permission_group: string
          permission_key: string
        }[]
      }
      get_school_role_configuration: {
        Args: { p_school_id: string }
        Returns: {
          description: string
          is_system: boolean
          permission_keys: string[]
          role_id: string
          role_name: string
        }[]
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
      get_school_student_profile: {
        Args: { p_school_id: string; p_student_id: string }
        Returns: Json
      }
      get_school_students: {
        Args: { p_school_id: string }
        Returns: {
          admission_date: string
          blood_group: string
          class_name: string
          date_of_birth: string
          email: string
          first_name: string
          gender: string
          guardian_name: string
          guardian_phone: string
          id: string
          last_name: string
          permanent_address: string
          phone: string
          photo_path: string
          present_address: string
          section_name: string
          status: string
          student_code: string
        }[]
      }
      is_edunext_platform_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      provision_invited_school_member:
        | {
            Args: {
              p_employee_code: string
              p_full_name: string
              p_invited_by: string
              p_role_id: string
              p_school_id: string
              p_user_id: string
            }
            Returns: string
          }
        | {
            Args: {
              p_employee_code: string
              p_full_name: string
              p_role_name: string
              p_school_id: string
              p_user_id: string
            }
            Returns: string
          }
      register_student_document: {
        Args: {
          p_document_type: string
          p_file_name: string
          p_file_size?: number
          p_mime_type?: string
          p_school_id: string
          p_storage_path: string
          p_student_id: string
        }
        Returns: string
      }
      revoke_school_invitation: {
        Args: { p_invitation_id: string }
        Returns: boolean
      }
      save_school_role: {
        Args: {
          p_description: string
          p_permission_keys: string[]
          p_role_id: string
          p_role_name: string
          p_school_id: string
        }
        Returns: string
      }
      save_school_student: {
        Args: {
          p_guardians?: Json
          p_profile: Json
          p_school_id: string
          p_student_id: string
        }
        Returns: string
      }
      set_school_student_photo: {
        Args: {
          p_photo_path: string
          p_school_id: string
          p_student_id: string
        }
        Returns: undefined
      }
      sms_approve_recharge: {
        Args: {
          p_approve: boolean
          p_request_id: string
          p_review_note: string
          p_reviewed_by: string
        }
        Returns: undefined
      }
      sms_finalize_send: {
        Args: {
          p_log_id: string
          p_provider_response: string
          p_success: boolean
        }
        Returns: undefined
      }
      sms_mark_send_review: {
        Args: { p_log_id: string; p_provider_response: string }
        Returns: undefined
      }
      sms_mark_stale_processing_for_review: {
        Args: { p_older_than_minutes?: number }
        Returns: number
      }
      sms_reserve_credit: {
        Args: {
          p_message: string
          p_recipient: string
          p_school_id: string
          p_sms_units: number
          p_user_id: string
        }
        Returns: string
      }
      sms_resolve_send_review: {
        Args: {
          p_delivered: boolean
          p_log_id: string
          p_provider_response?: string
        }
        Returns: undefined
      }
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
  people: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
