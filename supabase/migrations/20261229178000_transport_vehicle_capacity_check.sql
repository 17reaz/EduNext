-- Issue #44: vehicle capacity is optional, but must never be negative.
alter table transport.vehicles
  add constraint transport_vehicles_capacity_nonnegative
  check (capacity is null or capacity >= 0) not valid;
