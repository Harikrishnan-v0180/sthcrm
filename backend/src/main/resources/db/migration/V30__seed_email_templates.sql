-- V30__seed_email_templates.sql
-- Seeds the six default branded email templates for the STH tenant.
-- The HTML in `html_body_template` is the INNER content only — the outbound
-- send path wraps it in the EmailTemplateRenderer shell (header logo + footer).
-- Variables use {{key}} syntax; `companyName`, `appUrl`, and `year` are auto-filled.
--
-- Idempotent: uses ON CONFLICT against (tenant_id, name).

DO $$
DECLARE
    sth_tenant UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
    -- A partial unique index lets ON CONFLICT skip live rows without colliding with soft-deleted ones.
    CREATE UNIQUE INDEX IF NOT EXISTS uq_email_templates_tenant_name_active
        ON email_templates (tenant_id, name)
        WHERE deleted_at IS NULL;

    INSERT INTO email_templates (tenant_id, name, category, subject_template, html_body_template, text_body_template, variables_json, is_active)
    VALUES
    -- ── 1. WELCOME ─────────────────────────────────────────────────────────
    (sth_tenant, 'welcome_new_user', 'welcome',
     'Welcome to {{companyName}} — your CRM account is ready',
     '<p>Hi <strong>{{userName}}</strong>,</p>'
     '<p>Welcome aboard! Your Sri Tirumala Housing CRM account has been created. You can now log in and start managing leads, site visits, and follow-ups.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0 8px 0;background:#fef3c7;border-left:4px solid #facc15;border-radius:6px;width:100%;">'
     '<tr><td style="padding:14px 18px;">'
     '<div style="font-size:13px;color:#78350f;text-transform:uppercase;letter-spacing:.05em;font-weight:600;">Your login</div>'
     '<div style="margin-top:6px;font-size:14px;color:#1f2937;"><strong>Phone:</strong> {{phone}}</div>'
     '<div style="font-size:14px;color:#1f2937;"><strong>Temporary password:</strong> <code style="background:#fff;padding:2px 6px;border-radius:4px;font-family:Menlo,monospace;">{{tempPassword}}</code></div>'
     '</td></tr></table>'
     '<p style="color:#7f1d1d;font-size:13px;margin-top:6px;">For security, you''ll be asked to set a new password the first time you sign in.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#dc2626;border-radius:8px;">'
     '<a href="{{appUrl}}/login" style="display:inline-block;padding:12px 28px;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;">Sign in to CRM</a>'
     '</td></tr></table>'
     '<p>If you didn''t expect this email, just ignore it.</p>'
     '<p>Welcome to the team!<br/>The {{companyName}} team</p>',
     'Hi {{userName}},

Welcome to Sri Tirumala Housing CRM. Your account is ready.

Phone: {{phone}}
Temporary password: {{tempPassword}}

Sign in: {{appUrl}}/login

You''ll be asked to set a new password on first sign-in.',
     '{"userName":"Full name","phone":"+91XXXXXXXXXX","tempPassword":"temp123"}', TRUE),

    -- ── 2. PASSWORD RESET ──────────────────────────────────────────────────
    (sth_tenant, 'password_reset', 'password_reset',
     'Reset your {{companyName}} password',
     '<p>Hi <strong>{{userName}}</strong>,</p>'
     '<p>We received a request to reset the password on your Sri Tirumala Housing CRM account. Click the button below to choose a new one. This link expires in <strong>{{expiryMinutes}} minutes</strong>.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#dc2626;border-radius:8px;">'
     '<a href="{{resetUrl}}" style="display:inline-block;padding:12px 28px;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;">Reset password</a>'
     '</td></tr></table>'
     '<p style="font-size:13px;color:#6b7280;">If the button doesn''t work, copy this link into your browser:<br/>'
     '<a href="{{resetUrl}}" style="color:#dc2626;word-break:break-all;">{{resetUrl}}</a></p>'
     '<p>If you didn''t request this, you can safely ignore this email — your password won''t change.</p>',
     'Hi {{userName}},

We received a request to reset your Sri Tirumala Housing CRM password.

Reset link (expires in {{expiryMinutes}} minutes):
{{resetUrl}}

If you didn''t request this, ignore this email.',
     '{"userName":"Full name","resetUrl":"https://...","expiryMinutes":"15"}', TRUE),

    -- ── 3. LEAD FOLLOW-UP ──────────────────────────────────────────────────
    (sth_tenant, 'lead_followup', 'lead_followup',
     'Following up on your interest in {{projectName}}',
     '<p>Dear <strong>{{leadName}}</strong>,</p>'
     '<p>{{messageBody}}</p>'
     '<p>If you have any questions about {{projectName}}, payment plans, or would like to schedule a site visit, please feel free to reach out — I''m here to help.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;background:#f8fafc;border-radius:8px;width:100%;">'
     '<tr><td style="padding:16px 20px;">'
     '<div style="font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:.05em;font-weight:600;">Your contact at {{companyName}}</div>'
     '<div style="margin-top:8px;font-size:15px;color:#0f172a;font-weight:600;">{{executiveName}}</div>'
     '<div style="font-size:14px;color:#475569;">{{executivePhone}} &middot; {{executiveEmail}}</div>'
     '</td></tr></table>'
     '<p>Warm regards,<br/><strong>{{executiveName}}</strong><br/>Sales Executive, {{companyName}}</p>',
     'Dear {{leadName}},

{{messageBody}}

If you have any questions about {{projectName}} or would like to schedule a site visit, feel free to reach out.

Warm regards,
{{executiveName}}
{{executivePhone}} | {{executiveEmail}}
{{companyName}}',
     '{"leadName":"Lead full name","projectName":"Project","messageBody":"Body text","executiveName":"Rep name","executivePhone":"+91...","executiveEmail":"rep@..."}', TRUE),

    -- ── 4. SITE VISIT CONFIRMATION ────────────────────────────────────────
    (sth_tenant, 'site_visit_confirmation', 'site_visit',
     'Site visit confirmed: {{projectName}} on {{visitDate}}',
     '<p>Dear <strong>{{leadName}}</strong>,</p>'
     '<p>Your site visit to <strong>{{projectName}}</strong> is confirmed. We''re looking forward to showing you around.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;background:#fef3c7;border-left:4px solid #facc15;border-radius:6px;width:100%;">'
     '<tr><td style="padding:16px 20px;">'
     '<div style="font-size:13px;color:#78350f;text-transform:uppercase;letter-spacing:.05em;font-weight:600;margin-bottom:8px;">Visit details</div>'
     '<div style="font-size:15px;color:#0f172a;line-height:1.7;">'
     '<strong>Project:</strong> {{projectName}}<br/>'
     '<strong>Date:</strong> {{visitDate}}<br/>'
     '<strong>Time:</strong> {{visitTime}}<br/>'
     '<strong>Address:</strong> {{projectAddress}}<br/>'
     '<strong>Host:</strong> {{executiveName}} ({{executivePhone}})'
     '</div></td></tr></table>'
     '<p>Please carry a valid photo ID. If you need to reschedule, just reply to this email or call <strong>{{executivePhone}}</strong>.</p>'
     '<p>See you soon!<br/>The {{companyName}} team</p>',
     'Dear {{leadName}},

Your site visit is confirmed.

Project: {{projectName}}
Date: {{visitDate}}
Time: {{visitTime}}
Address: {{projectAddress}}
Host: {{executiveName}} ({{executivePhone}})

Please carry a valid photo ID.

— {{companyName}}',
     '{"leadName":"Name","projectName":"Project","visitDate":"DD Mon YYYY","visitTime":"HH:MM AM/PM IST","projectAddress":"Address","executiveName":"Rep","executivePhone":"+91..."}', TRUE),

    -- ── 5. SITE VISIT 24h REMINDER ────────────────────────────────────────
    (sth_tenant, 'site_visit_reminder_24h', 'site_visit',
     'Reminder: your {{projectName}} site visit is tomorrow',
     '<p>Dear <strong>{{leadName}}</strong>,</p>'
     '<p>This is a friendly reminder that your site visit to <strong>{{projectName}}</strong> is scheduled for <strong>tomorrow, {{visitDate}}</strong>. We can''t wait to show you the property.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;background:#fef3c7;border-left:4px solid #facc15;border-radius:6px;width:100%;">'
     '<tr><td style="padding:16px 20px;">'
     '<div style="font-size:13px;color:#78350f;text-transform:uppercase;letter-spacing:.05em;font-weight:600;margin-bottom:8px;">Tomorrow''s visit</div>'
     '<div style="font-size:15px;color:#0f172a;line-height:1.7;">'
     '<strong>When:</strong> {{visitDate}} at {{visitTime}}<br/>'
     '<strong>Where:</strong> {{projectAddress}}<br/>'
     '<strong>Host:</strong> {{executiveName}} &middot; {{executivePhone}}'
     '</div></td></tr></table>'
     '<p><strong>A few helpful tips:</strong></p>'
     '<ul style="padding-left:20px;color:#334155;line-height:1.7;">'
     '<li>Please carry a valid photo ID.</li>'
     '<li>Allow about 45–60 minutes for a thorough walk-through.</li>'
     '<li>If your plans change, reply to this email or call {{executivePhone}}.</li>'
     '</ul>'
     '<p>See you tomorrow!<br/>The {{companyName}} team</p>',
     'Dear {{leadName}},

Reminder: your site visit to {{projectName}} is tomorrow.

When: {{visitDate}} at {{visitTime}}
Where: {{projectAddress}}
Host: {{executiveName}} ({{executivePhone}})

Please carry a valid photo ID.

— {{companyName}}',
     '{"leadName":"Name","projectName":"Project","visitDate":"DD Mon","visitTime":"HH:MM","projectAddress":"Address","executiveName":"Rep","executivePhone":"+91..."}', TRUE),

    -- ── 6. OVERDUE TASK REMINDER (to internal user) ───────────────────────
    (sth_tenant, 'task_overdue_reminder', 'task_reminder',
     'You have {{overdueCount}} overdue follow-up{{plural}} — let''s clear them',
     '<p>Hi <strong>{{userName}}</strong>,</p>'
     '<p>A quick nudge: you currently have <strong>{{overdueCount}} overdue task{{plural}}</strong> in your CRM. Stale leads cool fast — let''s get these closed today.</p>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;background:#fee2e2;border-left:4px solid #dc2626;border-radius:6px;width:100%;">'
     '<tr><td style="padding:16px 20px;">'
     '<div style="font-size:13px;color:#991b1b;text-transform:uppercase;letter-spacing:.05em;font-weight:600;margin-bottom:8px;">Top overdue</div>'
     '<div style="font-size:14px;color:#0f172a;line-height:1.7;">{{topOverdueList}}</div>'
     '</td></tr></table>'
     '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#dc2626;border-radius:8px;">'
     '<a href="{{appUrl}}/tasks?status=overdue" style="display:inline-block;padding:12px 28px;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;">Open my overdue list</a>'
     '</td></tr></table>'
     '<p style="font-size:13px;color:#6b7280;">Closing follow-ups within 24 hours of due time keeps your conversion rate above benchmark. You''ve got this.</p>',
     'Hi {{userName}},

You have {{overdueCount}} overdue follow-up{{plural}} in your CRM.

{{topOverdueList}}

Open: {{appUrl}}/tasks?status=overdue

— {{companyName}}',
     '{"userName":"User","overdueCount":"3","plural":"s","topOverdueList":"• Lead A — due 2 days ago\n• Lead B — due 1 day ago"}', TRUE)

    ON CONFLICT (tenant_id, name) WHERE deleted_at IS NULL DO NOTHING;
END$$;
