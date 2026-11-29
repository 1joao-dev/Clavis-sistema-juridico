alter table public.agenda_items
  drop constraint if exists agenda_reminder_before_schedule;
alter table public.agenda_items
  add constraint agenda_reminder_before_schedule
  check (reminder_at is null or reminder_at <= scheduled_at);
