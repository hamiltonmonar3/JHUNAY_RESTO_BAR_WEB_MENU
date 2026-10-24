alter table public.promotion_schedules
  add column if not exists image_filename text;

update public.promotion_schedules
set image_filename = case code
  when 'tuesday-wings-2-for-1' then 'alitas-x9.png'
  when 'saturday-menestras-20-off' then 'moro.png'
  else image_filename
end
where code in ('tuesday-wings-2-for-1', 'saturday-menestras-20-off');
