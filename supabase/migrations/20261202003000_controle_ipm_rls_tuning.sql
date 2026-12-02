-- Ajustes de desempenho e menor privilégio nas policies do Controle IPM.
drop policy if exists "ipm_daily_items_admin_write" on public.ipm_daily_items;
create policy "ipm_daily_items_admin_insert" on public.ipm_daily_items
for insert to authenticated with check ((select private.current_user_role())='admin');
create policy "ipm_daily_items_admin_update" on public.ipm_daily_items
for update to authenticated using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');

drop policy if exists "ipm_kiosk_items_admin_write" on public.ipm_kiosk_items;
create policy "ipm_kiosk_items_admin_insert" on public.ipm_kiosk_items
for insert to authenticated with check ((select private.current_user_role())='admin');
create policy "ipm_kiosk_items_admin_update" on public.ipm_kiosk_items
for update to authenticated using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');

drop policy if exists "ipm_kiosk_waste_items_admin_write" on public.ipm_kiosk_waste_items;
create policy "ipm_kiosk_waste_items_admin_insert" on public.ipm_kiosk_waste_items
for insert to authenticated with check ((select private.current_user_role())='admin');
create policy "ipm_kiosk_waste_items_admin_update" on public.ipm_kiosk_waste_items
for update to authenticated using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');

drop policy if exists "ipm_daily_items_read" on public.ipm_daily_items;
create policy "ipm_daily_items_read" on public.ipm_daily_items
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_daily_entries_read" on public.ipm_daily_entries;
create policy "ipm_daily_entries_read" on public.ipm_daily_entries
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_weekly_controls_read" on public.ipm_weekly_controls;
create policy "ipm_weekly_controls_read" on public.ipm_weekly_controls
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_period_closings_read" on public.ipm_period_closings;
create policy "ipm_period_closings_read" on public.ipm_period_closings
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_kiosk_items_read" on public.ipm_kiosk_items;
create policy "ipm_kiosk_items_read" on public.ipm_kiosk_items
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_kiosk_inventory_read" on public.ipm_kiosk_inventory;
create policy "ipm_kiosk_inventory_read" on public.ipm_kiosk_inventory
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_kiosk_waste_items_read" on public.ipm_kiosk_waste_items;
create policy "ipm_kiosk_waste_items_read" on public.ipm_kiosk_waste_items
for select to authenticated using ((select auth.uid()) is not null);
drop policy if exists "ipm_kiosk_waste_read" on public.ipm_kiosk_waste;
create policy "ipm_kiosk_waste_read" on public.ipm_kiosk_waste
for select to authenticated using ((select auth.uid()) is not null);

drop policy if exists "ipm_control_audit_insert" on public.ipm_control_audit;
create policy "ipm_control_audit_insert" on public.ipm_control_audit
for insert to authenticated with check (actor_id=(select auth.uid()));
