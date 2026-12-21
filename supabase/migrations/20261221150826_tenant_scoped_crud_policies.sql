-- Applied remotely as 20261221150826_tenant_scoped_crud_policies.
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT n.nspname AS schema_name, c.relname AS table_name
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relkind = 'r'
      AND n.nspname IN ('academics','people','operations','finance','assessment')
      AND a.attname = 'school_id' AND a.attnum > 0 AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', t.schema_name, t.table_name);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO authenticated', t.schema_name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I.%I TO authenticated', t.schema_name, t.table_name);
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname=t.schema_name AND tablename=t.table_name AND policyname='tenant_member_manage') THEN
      EXECUTE format('CREATE POLICY tenant_member_manage ON %I.%I FOR ALL TO authenticated USING (private.is_school_member(school_id)) WITH CHECK (private.is_school_member(school_id))', t.schema_name, t.table_name);
    END IF;
  END LOOP;
END $$;