// Generated Supabase schema types. Keep schema definitions separated by database schema.
import type { Json } from "./json.types"
export type { Json }

type Table<R, I, U, Rel = []> = { Row: R; Insert: I; Update: U; Relationships: Rel; ComputedFields: never }

type Item = {
  id: string; school_id: string; sku: string | null; name: string; category: string | null;
  unit: string; reorder_level: number; description: string | null; barcode: string | null;
  is_active: boolean; average_cost: number; created_at: string; updated_at: string;
}
type Movement = {
  id: string; school_id: string; item_id: string; movement_type: string; quantity: number;
  reference: string | null; movement_date: string; notes: string | null; created_by: string | null;
  source_type: string | null; source_id: string | null;
}
type Supplier = {
  id: string; school_id: string; supplier_code: string; name: string; contact_person: string | null;
  phone: string | null; email: string | null; address: string | null; tax_reference: string | null;
  notes: string | null; is_active: boolean; created_by: string | null; created_at: string; updated_at: string;
}
type Purchase = {
  id: string; school_id: string; purchase_no: string; supplier_id: string; purchase_date: string;
  expected_date: string | null; status: string; subtotal: number; notes: string | null;
  received_at: string | null; created_by: string | null; created_at: string; updated_at: string;
}
type PurchaseLine = {
  id: string; school_id: string; purchase_id: string; item_id: string; quantity: number;
  unit_cost: number; line_total: number; created_at: string;
}
type FixedAsset = {
  id: string; school_id: string; asset_code: string; name: string; category: string | null;
  serial_number: string | null; purchase_date: string; purchase_cost: number; salvage_value: number;
  useful_life_months: number; depreciation_method: string; accumulated_depreciation: number;
  status: string; location: string | null; notes: string | null; created_by: string | null;
  created_at: string; updated_at: string;
}
type DepreciationEntry = {
  id: string; school_id: string; asset_id: string; period_start: string; period_end: string;
  method: string; opening_value: number; depreciation_amount: number; closing_value: number;
  status: string; posted_at: string | null; posted_by: string | null; created_by: string | null; created_at: string;
}
type MaterialRequest = {
 id: string; school_id: string; request_no: string; student_id: string; item_id: string; quantity: number;
 request_date: string; required_by: string | null; reason: string | null; status: string; decision_note: string | null;
 decided_by: string | null; decided_at: string | null; created_by: string | null; created_at: string; updated_at: string;
}
type MaterialDistribution = {
 id: string; school_id: string; distribution_no: string; student_id: string; item_id: string; request_id: string | null;
 quantity: number; returned_quantity: number; issued_on: string; status: string; reference: string | null; notes: string | null;
 issued_by: string | null; created_at: string;
}
type MaterialReturn = {
 id: string; school_id: string; distribution_id: string; quantity: number; returned_on: string; condition: string;
 notes: string | null; received_by: string | null; created_at: string;
}
type MaterialApprovalHistory = {
 id: string; school_id: string; request_id: string; from_status: string; to_status: string; decision_note: string | null;
 actor_id: string | null; decided_at: string;
}
type MaterialDisposition = {
 id: string; school_id: string; return_id: string; distribution_id: string; quantity: number; condition: string;
 status: string; disposition: string | null; decision_note: string | null; reported_by: string | null;
 decided_by: string | null; decided_at: string | null; created_at: string;
}

export type InventorySchema = {
  Tables: {
    items: Table<Item,
      { id?: string; school_id: string; sku?: string | null; name: string; category?: string | null; unit?: string; reorder_level?: number; description?: string | null; barcode?: string | null; is_active?: boolean; average_cost?: number; created_at?: string; updated_at?: string },
      { id?: string; school_id?: string; sku?: string | null; name?: string; category?: string | null; unit?: string; reorder_level?: number; description?: string | null; barcode?: string | null; is_active?: boolean; average_cost?: number; created_at?: string; updated_at?: string }>,
    stock_movements: Table<Movement,
      { id?: string; school_id: string; item_id: string; movement_type: string; quantity: number; reference?: string | null; movement_date?: string; notes?: string | null; created_by?: string | null; source_type?: string | null; source_id?: string | null },
      { id?: string; school_id?: string; item_id?: string; movement_type?: string; quantity?: number; reference?: string | null; movement_date?: string; notes?: string | null; created_by?: string | null; source_type?: string | null; source_id?: string | null },
      [{ foreignKeyName: "stock_movements_school_id_item_id_fkey"; columns: ["school_id","item_id"]; isOneToOne: false; referencedRelation: "items"; referencedColumns: ["school_id","id"] }]>,
    suppliers: Table<Supplier,
      { id?: string; school_id: string; supplier_code: string; name: string; contact_person?: string | null; phone?: string | null; email?: string | null; address?: string | null; tax_reference?: string | null; notes?: string | null; is_active?: boolean; created_by?: string | null; created_at?: string; updated_at?: string },
      { id?: string; school_id?: string; supplier_code?: string; name?: string; contact_person?: string | null; phone?: string | null; email?: string | null; address?: string | null; tax_reference?: string | null; notes?: string | null; is_active?: boolean; created_by?: string | null; created_at?: string; updated_at?: string }>,
    purchases: Table<Purchase,
      { id?: string; school_id: string; purchase_no: string; supplier_id: string; purchase_date?: string; expected_date?: string | null; status?: string; subtotal?: number; notes?: string | null; received_at?: string | null; created_by?: string | null; created_at?: string; updated_at?: string },
      { id?: string; school_id?: string; purchase_no?: string; supplier_id?: string; purchase_date?: string; expected_date?: string | null; status?: string; subtotal?: number; notes?: string | null; received_at?: string | null; created_by?: string | null; created_at?: string; updated_at?: string }>,
    purchase_lines: Table<PurchaseLine,
      { id?: string; school_id: string; purchase_id: string; item_id: string; quantity: number; unit_cost?: number; created_at?: string },
      { id?: string; school_id?: string; purchase_id?: string; item_id?: string; quantity?: number; unit_cost?: number; created_at?: string }>,
    fixed_assets: Table<FixedAsset,
      { id?: string; school_id: string; asset_code: string; name: string; category?: string | null; serial_number?: string | null; purchase_date: string; purchase_cost: number; salvage_value?: number; useful_life_months: number; depreciation_method?: string; accumulated_depreciation?: number; status?: string; location?: string | null; notes?: string | null; created_by?: string | null; created_at?: string; updated_at?: string },
      { id?: string; school_id?: string; asset_code?: string; name?: string; category?: string | null; serial_number?: string | null; purchase_date?: string; purchase_cost?: number; salvage_value?: number; useful_life_months?: number; depreciation_method?: string; accumulated_depreciation?: number; status?: string; location?: string | null; notes?: string | null; created_by?: string | null; created_at?: string; updated_at?: string }>,
    material_requests: Table<MaterialRequest,
      { id?: string; school_id: string; request_no: string; student_id: string; item_id: string; quantity: number; request_date?: string; required_by?: string | null; reason?: string | null; status?: string; decision_note?: string | null; decided_by?: string | null; decided_at?: string | null; created_by?: string | null; created_at?: string; updated_at?: string },
      { id?: string; school_id?: string; request_no?: string; student_id?: string; item_id?: string; quantity?: number; request_date?: string; required_by?: string | null; reason?: string | null; status?: string; decision_note?: string | null; decided_by?: string | null; decided_at?: string | null; created_by?: string | null; created_at?: string; updated_at?: string }>,
    material_distributions: Table<MaterialDistribution,
      { id?: string; school_id: string; distribution_no: string; student_id: string; item_id: string; request_id?: string | null; quantity: number; returned_quantity?: number; issued_on?: string; status?: string; reference?: string | null; notes?: string | null; issued_by?: string | null; created_at?: string },
      { id?: string; school_id?: string; distribution_no?: string; student_id?: string; item_id?: string; request_id?: string | null; quantity?: number; returned_quantity?: number; issued_on?: string; status?: string; reference?: string | null; notes?: string | null; issued_by?: string | null; created_at?: string }>,
    material_returns: Table<MaterialReturn,
      { id?: string; school_id: string; distribution_id: string; quantity: number; returned_on?: string; condition?: string; notes?: string | null; received_by?: string | null; created_at?: string },
      { id?: string; school_id?: string; distribution_id?: string; quantity?: number; returned_on?: string; condition?: string; notes?: string | null; received_by?: string | null; created_at?: string }>,
    material_request_approval_history: Table<MaterialApprovalHistory,
      { id?: string; school_id: string; request_id: string; from_status: string; to_status: string; decision_note?: string | null; actor_id?: string | null; decided_at?: string },
      { id?: string; school_id?: string; request_id?: string; from_status?: string; to_status?: string; decision_note?: string | null; actor_id?: string | null; decided_at?: string }>,
    material_dispositions: Table<MaterialDisposition,
      { id?: string; school_id: string; return_id: string; distribution_id: string; quantity: number; condition: string; status?: string; disposition?: string | null; decision_note?: string | null; reported_by?: string | null; decided_by?: string | null; decided_at?: string | null; created_at?: string },
      { id?: string; school_id?: string; return_id?: string; distribution_id?: string; quantity?: number; condition?: string; status?: string; disposition?: string | null; decision_note?: string | null; reported_by?: string | null; decided_by?: string | null; decided_at?: string | null; created_at?: string }>,
    depreciation_entries: Table<DepreciationEntry,
      { id?: string; school_id: string; asset_id: string; period_start: string; period_end: string; method: string; opening_value: number; depreciation_amount: number; closing_value: number; status?: string; posted_at?: string | null; posted_by?: string | null; created_by?: string | null; created_at?: string },
      { id?: string; school_id?: string; asset_id?: string; period_start?: string; period_end?: string; method?: string; opening_value?: number; depreciation_amount?: number; closing_value?: number; status?: string; posted_at?: string | null; posted_by?: string | null; created_by?: string | null; created_at?: string }>
  }
  Views: { [_ in never]: never }
  Functions: {
    create_purchase: { Args: { p_school_id: string; p_purchase_no: string; p_supplier_id: string; p_purchase_date: string; p_expected_date: string | null; p_notes: string | null; p_lines: Json }; Returns: string }
    receive_purchase: { Args: { p_school_id: string; p_purchase_id: string }; Returns: undefined }
    post_depreciation: { Args: { p_school_id: string; p_entry_id: string }; Returns: undefined }
  }
  Enums: { [_ in never]: never }
  CompositeTypes: { [_ in never]: never }
}
