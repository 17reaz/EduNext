-- Issues #280 and #281: enforce bounded Admin Service catalogue and request fields.
alter table admin_service.service_catalogue
  add constraint admin_service_catalogue_code_length
    check (char_length(btrim(service_code)) between 1 and 32) not valid,
  add constraint admin_service_catalogue_name_length
    check (char_length(btrim(name)) between 1 and 120) not valid,
  add constraint admin_service_catalogue_description_length
    check (description is null or char_length(description) <= 2000) not valid;

alter table admin_service.requests
  add constraint admin_service_request_title_length
    check (char_length(btrim(title)) between 1 and 160) not valid,
  add constraint admin_service_request_description_length
    check (description is null or char_length(description) <= 4000) not valid,
  add constraint admin_service_requester_name_length
    check (requester_name is null or char_length(btrim(requester_name)) <= 120) not valid,
  add constraint admin_service_requester_contact_length
    check (requester_contact is null or char_length(btrim(requester_contact)) <= 120) not valid;
