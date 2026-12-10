-- =====================================================================
-- EYVORA - V18: store rendered email bodies for the demo outbox
--
-- Adds the subject and HTML body so a super admin can preview every
-- transactional email even when SMTP is disabled or unreachable.
-- Run once, after V17.
-- =====================================================================

ALTER TABLE `email_notifications`
  ADD COLUMN `subject`   varchar(200) DEFAULT NULL AFTER `recipient`,
  ADD COLUMN `body_html` mediumtext   DEFAULT NULL AFTER `subject`;

-- A few preview rows so the demo outbox is never empty on a fresh install.
-- They use dedupe keys prefixed with 'sample:' and are safe to re-run.
INSERT IGNORE INTO `email_notifications`
  (`dedupe_key`, `notification_type`, `user_uid`, `order_id`, `recipient`,
   `subject`, `body_html`, `status`, `attempts`, `last_error`, `sent_at`)
VALUES
  ('sample:welcome:demo', 'welcome', NULL, NULL, 'demo@eyvora.local',
   'Welcome to Eyvora!',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hi Demo Shopper,</p><p><strong>Welcome to Eyvora!</strong> Explore frames from local optical shops and try them on before you buy.</p><p style="color:#6b7280;font-size:13px">This is a sample preview stored by the demo marketplace.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL),
  ('sample:order:3', 'order', NULL, 3, 'demo@eyvora.local',
   'Order #3 confirmed - Eyvora',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hi Demo Shopper,</p><p>Thank you for order <strong>#3</strong>. It was split between <strong>Sharma Opticals</strong> and <strong>Vision Point</strong>, so each shop can ship its own parcel.</p><p style="color:#6b7280;font-size:13px">Sample email shown in the super-admin outbox.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL),
  ('sample:dealer-order:1', 'dealer_order', NULL, 1, 'dealer1@eyvora.local',
   'New order #1 for Sharma Opticals',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hello Sharma Opticals,</p><p>A customer just placed an order that includes frames from your shop. Open your dealer dashboard to confirm and pack it.</p><p style="color:#6b7280;font-size:13px">Sample dealer alert stored by the demo marketplace.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL),
  ('sample:shipment:1', 'shipment', NULL, 1, 'demo@eyvora.local',
   'Your Eyvora order #1 has shipped',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hi Demo Shopper,</p><p>Good news - the frames from <strong>Sharma Opticals</strong> are on their way.</p><p>Courier: <strong>Delhivery</strong><br>AWB: <strong>DLV-7788123456</strong><br>Estimated delivery: <strong>14 Dec 2026</strong></p><p style="color:#6b7280;font-size:13px">Sample shipment email stored by the demo marketplace.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL);
