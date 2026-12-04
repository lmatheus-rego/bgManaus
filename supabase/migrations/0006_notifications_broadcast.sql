-- =============================================================================
-- Mesa Aberta Manaus — Migration 0006: Notificações Comunitárias no Site
-- =============================================================================
-- Permite notificações no site (sininho) para nova mesa e novo item no Bazar.
-- Idempotente: segura para rodar após 0005_notifications.sql.

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (
    type IN (
      'table_join_request',
      'bazar_message',
      'table_approved',
      'new_table',
      'new_bazar_item',
      'system'
    )
  );

REVOKE ALL ON public.notifications FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL PRIVILEGES ON public.notifications TO service_role;
