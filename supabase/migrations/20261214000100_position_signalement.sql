-- Signalement express : la position GPS du téléphone est jointe au signalement
-- (facultative : le joueur peut refuser la géolocalisation). La direction voit
-- l'endroit exact sur une carte depuis la fiche du ticket.

alter table public.reports
  add column if not exists lat double precision check (lat between -90 and 90),
  add column if not exists lng double precision check (lng between -180 and 180),
  add column if not exists accuracy_m real check (accuracy_m >= 0);

drop function if exists public.submit_report(uuid, text, int, text, text, text, uuid);
create or replace function public.submit_report(
  p_id uuid, p_tenant_slug text, p_hole int, p_category text,
  p_description text default '', p_photo_path text default null, p_player_token uuid default null,
  p_lat double precision default null, p_lng double precision default null, p_accuracy real default null
) returns table (ticket_id uuid, merged boolean, report_count int)
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant public.tenants;
  v_ticket uuid;
  v_merged boolean := false;
  v_existing public.reports;
  v_player uuid;
  v_lat double precision := p_lat;
  v_lng double precision := p_lng;
begin
  select * into v_existing from public.reports r where r.id = p_id;
  if found then
    return query select t.id, true, t.report_count from public.tickets t where t.id = v_existing.ticket_id;
    return;
  end if;

  select * into v_tenant from public.tenants t where t.slug = p_tenant_slug;
  if not found then raise exception 'Golf inconnu: %', p_tenant_slug; end if;
  if p_hole < 1 or p_hole > v_tenant.holes then raise exception 'Trou invalide: %', p_hole; end if;
  if p_category !~ '^[a-z_]{1,40}$' then raise exception 'Catégorie invalide'; end if;
  if p_player_token is not null then v_player := (public.ensure_player(v_tenant.id, p_player_token)).id; end if;
  -- Position incohérente (hors limites ou incomplète) : on l'ignore plutôt que de refuser le signalement.
  if v_lat is null or v_lng is null or v_lat not between -90 and 90 or v_lng not between -180 and 180 then
    v_lat := null; v_lng := null;
  end if;

  if p_category <> 'danger' then
    select t.id into v_ticket from public.tickets t
     where t.tenant_id = v_tenant.id and t.hole = p_hole and t.category = p_category
       and t.status <> 'resolu' and t.last_reported_at > now() - interval '30 days'
     order by t.last_reported_at desc limit 1
     for update;
    v_merged := found;
  end if;

  if v_ticket is null then
    insert into public.tickets (tenant_id, hole, category, urgent)
    values (v_tenant.id, p_hole, p_category, p_category = 'danger')
    returning id into v_ticket;
  end if;

  insert into public.reports (id, tenant_id, ticket_id, hole, category, description, photo_path, user_id, player_id, lat, lng, accuracy_m)
  values (p_id, v_tenant.id, v_ticket, p_hole, p_category, left(coalesce(p_description, ''), 2000), p_photo_path, auth.uid(), v_player,
          v_lat, v_lng, case when v_lat is null or p_accuracy is null then null else greatest(p_accuracy, 0) end);

  update public.tickets t set report_count = t.report_count + 1, last_reported_at = now() where t.id = v_ticket;

  return query select t.id, v_merged, t.report_count from public.tickets t where t.id = v_ticket;
end $$;
revoke all on function public.submit_report from public;
grant execute on function public.submit_report to anon, authenticated;

-- Recharge l'API pour que la nouvelle signature soit visible tout de suite.
notify pgrst, 'reload schema';
