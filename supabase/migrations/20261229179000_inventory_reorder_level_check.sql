-- Issue #47: inventory reorder thresholds cannot be negative.
alter table inventory.items
  add constraint inventory_items_reorder_level_nonnegative
  check (reorder_level >= 0) not valid;
