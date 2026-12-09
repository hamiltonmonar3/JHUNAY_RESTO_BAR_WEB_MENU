create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  existing_job record;
begin
  for existing_job in
    select jobid
    from cron.job
    where jobname in (
      'jhunay-promotion-dispatch-every-five-minutes',
      'jhunay-promotion-dispatch-ecuador-10am'
    )
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;
end;
$$;

select cron.schedule(
  'jhunay-promotion-dispatch-ecuador-10am',
  '0 15 * * *',
  $$
    select net.http_post(
      url := (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'jhunay_promotion_function_url'
        limit 1
      ),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-promotion-cron-secret', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'jhunay_promotion_cron_secret'
          limit 1
        )
      ),
      body := '{}'::jsonb
    );
  $$
);