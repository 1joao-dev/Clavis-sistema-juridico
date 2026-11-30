alter table public.signature_requests
  drop constraint if exists signature_requests_client_id_fkey;
alter table public.signature_requests
  add constraint signature_requests_client_id_fkey
  foreign key (client_id) references public.clients(id) on delete restrict;
