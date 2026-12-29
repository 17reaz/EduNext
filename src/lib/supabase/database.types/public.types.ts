// Generated from the connected Supabase project. Keep in sync with migrations.
import type { Json } from "./json.types"
export type { Json }

export type PublicSchema = {
    Tables: {
      application_documents: {
        Row: {
          document_type: string
          file_name: string
          id: string
          mime_type: string
          school_id: string
          size_bytes: number
          storage_path: string
          submission_id: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          document_type: string
          file_name: string
          id?: string
          mime_type: string
          school_id: string
          size_bytes: number
          storage_path: string
          submission_id: string
          uploaded_at?: string
        }
        Update: {
          document_type?: string
          file_name?: string
          id?: string
          mime_type?: string
          school_id?: string
          size_bytes?: number
          storage_path?: string
          submission_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_documents_school_id_submission_id_fkey"
            columns: ["school_id", "submission_id"]
            isOneToOne: false
            referencedRelation: "application_submissions"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      application_notification_logs: {
        Row: {
          channel: string
          created_at: string
          dedupe_key: string | null
          error_message: string | null
          event_type: string
          id: string
          idempotency_key: string | null
          message_body: string | null
          provider_message_id: string | null
          recipient: string
          school_id: string
          status: string
          subject: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          dedupe_key?: string | null
          error_message?: string | null
          event_type: string
          id?: string
          idempotency_key?: string | null
          message_body?: string | null
          provider_message_id?: string | null
          recipient: string
          school_id: string
          status: string
          subject?: string | null
          submission_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          dedupe_key?: string | null
          error_message?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string | null
          message_body?: string | null
          provider_message_id?: string | null
          recipient?: string
          school_id?: string
          status?: string
          subject?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_notification_logs_school_id_submission_id_fkey"
            columns: ["school_id", "submission_id"]
            isOneToOne: false
            referencedRelation: "application_submissions"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      application_portal_settings: {
        Row: {
          allowed_document_types: string[]
          alumni_enabled: boolean
          form_fields: NonNullable<Json>
          instructions: string | null
          is_published: boolean
          max_documents_per_application: number
          notification_email: string | null
          notification_phone: string | null
          school_id: string
          staff_enabled: boolean
          student_enabled: boolean
          teacher_enabled: boolean
          updated_at: string
          updated_by: string | null
          welcome_message: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_document_types?: string[]
          alumni_enabled?: boolean
          form_fields?: NonNullable<Json>
          instructions?: string | null
          is_published?: boolean
          max_documents_per_application?: number
          notification_email?: string | null
          notification_phone?: string | null
          school_id: string
          staff_enabled?: boolean
          student_enabled?: boolean
          teacher_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
          welcome_message?: string | null
        }
        Update: {
          allowed_document_types?: string[]
          alumni_enabled?: boolean
          form_fields?: NonNullable<Json>
          instructions?: string | null
          is_published?: boolean
          max_documents_per_application?: number
          notification_email?: string | null
          notification_phone?: string | null
          school_id?: string
          staff_enabled?: boolean
          student_enabled?: boolean
          teacher_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
          welcome_message?: string | null
        }
        Relationships: []
      }
      application_submissions: {
        Row: {
          admission_applicant_id: string | null
          application_no: string
          application_type: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          payload: NonNullable<Json>
          phone: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string
          updated_at: string
          upload_token_expires_at: string | null
          upload_token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          admission_applicant_id?: string | null
          application_no: string
          application_type: string
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          payload?: NonNullable<Json>
          phone?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string
          updated_at?: string
          upload_token_expires_at?: string | null
          upload_token_hash?: string | null
        }
        Update: {
          admission_applicant_id?: string | null
          application_no?: string
          application_type?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          payload?: NonNullable<Json>
          phone?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string
          updated_at?: string
          upload_token_expires_at?: string | null
          upload_token_hash?: string | null
        }
        Relationships: []
      }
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
      support_articles: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          is_published: boolean
          school_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          created_at?: string
          id?: string
          is_published?: boolean
          school_id: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_published?: boolean
          school_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_ticket_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_staff: boolean
          school_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          is_staff?: boolean
          school_id: string
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_staff?: boolean
          school_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_school_id_ticket_id_fkey"
            columns: ["school_id", "ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          created_at: string
          description: string
          id: string
          priority: string
          requester_id: string
          requester_name: string | null
          school_id: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          priority?: string
          requester_id?: string
          requester_name?: string | null
          school_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          priority?: string
          requester_id?: string
          requester_name?: string | null
          school_id?: string
          status?: string
          subject?: string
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
      canonicalize_school_slug: { Args: { p_value: string }; Returns: string }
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
      delete_student_document: {
        Args: {
          p_document_id: string
          p_school_id: string
          p_student_id: string
        }
        Returns: undefined
      }
      get_admin_service_collection_request_labels: {
        Args: { p_school_id: string }
        Returns: {
          fee_amount: number
          id: string
          request_no: string
          requester_name: string
          title: string
        }[]
      }
      get_admin_service_staff: {
        Args: { p_school_id: string }
        Returns: {
          designation: string
          employee_code: string
          full_name: string
          user_id: string
        }[]
      }
      get_application_notification_context: {
        Args: { p_submission_id: string; p_upload_token?: string }
        Returns: Json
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
      get_my_school_invitation_status: {
        Args: Record<PropertyKey, never>
        Returns: { expires_at: string; school_name: string; status: string }[]
      }
      accept_my_school_invitation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      search_school_students: {
        Args: { p_limit?: number; p_offset?: number; p_school_id: string; p_search?: string }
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
      get_public_alumni_hub: { Args: { p_school_slug: string }; Returns: Json }
      get_public_application_portal: {
        Args: { p_school_slug: string }
        Returns: Json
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
      get_school_staff_directory: {
        Args: { p_school_id: string }
        Returns: {
          designation: string
          employee_code: string
          full_name: string
          id: string
          user_id: string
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
      register_public_alumni_event: {
        Args: { p_event_slug: string; p_payload: Json; p_school_slug: string }
        Returns: Json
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
      review_public_application: {
        Args: {
          p_review_note?: string
          p_school_id: string
          p_status: string
          p_submission_id: string
        }
        Returns: undefined
      }
      review_student_profile_update_request: {
        Args: {
          p_decision: string
          p_request_id: string
          p_review_note?: string
          p_school_id: string
        }
        Returns: undefined
      }
      revoke_school_invitation: {
        Args: { p_invitation_id: string }
        Returns: boolean
      }
      save_school_role: {
        Args: {
          p_description: string
          p_permission_keys: string[]
          p_role_id: string | null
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
      send_staff_message: {
        Args: {
          p_body: string
          p_recipient_user_id: string
          p_school_id: string
          p_subject: string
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
      submit_public_application: {
        Args: {
          p_application_type: string
          p_honeypot?: string
          p_payload: Json
          p_school_slug: string
        }
        Returns: Json
      }
      track_public_application: {
        Args: {
          p_application_no: string
          p_contact: string
          p_school_slug: string
        }
        Returns: Json
      }
      validate_public_application_upload: {
        Args: { p_submission_id: string; p_upload_token: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
