#!/usr/bin/env python3
"""Generate V61__seed_missing_modules.sql — WhatsApp, Email, Notifications, KB, Mentor sessions.
ponytail: one-time generator, no deps, no LLM, correct schemas."""

import os
import uuid
from datetime import datetime, timedelta
import random

TENANT = '00000000-0000-0000-0000-000000000001'
PROJECT1 = '00000000-0000-0000-0000-000000000100'
PROJECT2 = '00000000-0000-0000-0000-000000000101'
EXEC = '00000000-0000-0000-0000-000000000011'
MANAGER = '00000000-0000-0000-0000-000000000012'
ADMIN = '00000000-0000-0000-0000-000000000010'
LEADS = [f'00000000-0000-0000-0000-000000001{str(i).zfill(3)}' for i in range(1, 31)]
LEADS_NEW = [f'00000000-0000-0000-0000-00000000{i}' for i in range(1031, 1061)]

# Fixed UUID ranges for new tables
NEXT_WHATSAPP = '00000000-0000-0000-0000-b00000000001'
NEXT_EMAIL = '00000000-0000-0000-0000-c00000000001'
NEXT_NOTIF = '00000000-0000-0000-0000-d00000000001'
NEXT_KB = '00000000-0000-0000-0000-e00000000001'
NEXT_MENTOR = '00000000-0000-0000-0000-f00000000001'

def uid_generator(prefix):
    i = 1
    while True:
        yield int(prefix.replace('0'*12, '') + str(i).zfill(12))
        i += 1

def uid(prefix, n):
    """Generate UUID string with incrementing suffix."""
    base = prefix[:36-len(str(n))]
    return base[:-len(str(n))] + str(n)

all_sql = []
def sql(s):
    all_sql.append(s)

# ===== WHATSAPP MESSAGES =====
now = datetime.utcnow()
leads_pool = LEADS + LEADS_NEW
leads_pool = leads_pool[:30]  # use 30 distinct leads

# 20 WhatsApp messages
templates = ['greeting_intro', 'project_brochure', 'payment_plan', 'site_visit_reminder', 'offer_discount', 'possession_update']
contents = [
    "Hi, thanks for your interest! Would you like to schedule a site visit this weekend?",
    "Here''s the latest project brochure with pricing and floor plans for Sri Tirumala Heights.",
    "Your customized payment plan for Tower A 3BHK is ready. Shall I share the details?",
    "Reminder: Your site visit is scheduled for tomorrow at 11 AM. Our executive will guide you.",
    "Special festive offer! Get 5% off on booking this month. Limited units available.",
    "Great news! Tower A construction has reached Slab 6. Your dream home is taking shape!"
]
directions = ['outbound', 'outbound', 'outbound', 'outbound', 'inbound', 'outbound']
statuses = ['sent', 'delivered', 'read', 'sent', 'read', 'failed']

sql("-- ===== WHATSAPP MESSAGES (20) =====")
for i in range(20):
    lead = leads_pool[i % len(leads_pool)]
    tpl = templates[i % len(templates)]
    idx = i + 1
    lid = f'00000000-0000-0000-0000-b{str(idx).zfill(11)}'
    sent = now - timedelta(hours=random.randint(1, 720), minutes=random.randint(0, 59))
    delivered = sent + timedelta(minutes=random.randint(1, 30)) if random.random() > 0.2 else 'NULL'
    read_at = f"'{delivered}'" if delivered != 'NULL' and random.random() > 0.5 else 'NULL'
    cost = random.randint(1500, 3500)  # paise
    phone = f"'+919{random.randint(876, 989)}5{random.randint(10000, 99999)}'"
    sql(f"""INSERT INTO whatsapp_messages (id, tenant_id, lead_id, executive_user_id, direction, message_type, content, template_name, customer_phone, status, sent_at, delivered_at, read_at, cost_paise, provider, created_at)
VALUES ('{lid}','{TENANT}','{lead}',{f"'{random.choice([EXEC,MANAGER,ADMIN])}'" if random.random()>0.3 else 'NULL'},'{random.choice(directions)}','text','{contents[i%len(contents)]}',{f"'{tpl}'" if random.random()>0.4 else 'NULL'},{phone},'{random.choice(statuses)}','{sent}',{f"'{delivered}'" if delivered!='NULL' else 'NULL'},{read_at},{cost},'mock','{sent}') ON CONFLICT DO NOTHING;""")

# ===== EMAILS =====
sql("\n-- ===== EMAILS (15) =====")
for i in range(15):
    lead = leads_pool[i % len(leads_pool)]
    idx = i + 1
    lid = f'00000000-0000-0000-0000-c{str(idx).zfill(11)}'
    sent = now - timedelta(hours=random.randint(1, 720), minutes=random.randint(0, 59))
    opened = f"'{sent + timedelta(hours=random.randint(1, 48))}'" if random.random() > 0.4 else 'NULL'
    subjects = [
        "Sri Tirumala Heights - Project Brochure & Pricing",
        "Your Customized Payment Plan",
        "Site Visit Confirmation - Tomorrow 11 AM",
        "Exclusive Festive Offer - Save 5%",
        "Construction Progress Update - Tower A",
        "Booking Confirmation & Next Steps",
        "RERA Compliance Certificate Attached",
        "Channel Partner Commission Statement"
    ]
    status = random.choice(['sent', 'delivered', 'opened', 'clicked'])
    sql(f"""INSERT INTO emails (id, tenant_id, lead_id, executive_user_id, to_email, from_email, from_name, subject, html_body, text_body, status, sent_at, delivered_at, opened_at, clicked_at, provider, open_count, click_count, created_at)
VALUES ('{lid}','{TENANT}','{lead}','{random.choice([EXEC,MANAGER])}','customer{idx}@gmail.com','noreply@p2crm.in','Sri Tirumala Housing','{subjects[i%len(subjects)]}','<html><body><h2>{subjects[i%len(subjects)]}</h2><p>Dear customer, thank you for your interest.</p></body></html>','{subjects[i%len(subjects)]}','{status}','{sent}',{f"'{sent + timedelta(minutes=1)}'" if random.random()>0.1 else 'NULL'},{opened},{opened.replace("opened_at","clicked_at") if random.random()>0.7 else 'NULL' if opened=='NULL' else 'NULL'},'mock',{random.randint(1,3)},{random.randint(0,1)},'{sent}') ON CONFLICT DO NOTHING;""")

# ===== NOTIFICATIONS =====
sql("\n-- ===== NOTIFICATIONS (20) =====")
notif_types = ['lead_assigned', 'task_due', 'payment_received', 'booking_confirmed', 'site_visit_scheduled', 'milestone_updated', 'whatsapp_reply', 'lead_stage_changed', 'overdue_payment', 'system_alert']
users = [ADMIN, EXEC, MANAGER]
for i in range(20):
    idx = i + 1
    lid = f'00000000-0000-0000-0000-d{str(idx).zfill(11)}'
    created = now - timedelta(hours=random.randint(1, 720), minutes=random.randint(0, 59))
    ntype = notif_types[i % len(notif_types)]
    titles = {
        'lead_assigned': 'New lead assigned: ',
        'task_due': 'Task due: ',
        'payment_received': 'Payment received: ₹',
        'booking_confirmed': 'Booking confirmed: ',
        'site_visit_scheduled': 'Site visit scheduled',
        'milestone_updated': 'Construction milestone: ',
        'whatsapp_reply': 'WhatsApp reply from ',
        'lead_stage_changed': 'Lead stage changed: ',
        'overdue_payment': 'PAYMENT OVERDUE',
        'system_alert': 'System alert: '
    }
    is_read = 'TRUE' if random.random() > 0.3 else 'FALSE'
    read_at = f"'{created + timedelta(hours=random.randint(1, 48))}'" if is_read == 'TRUE' else 'NULL'
    lead_name_map = {leads_pool[i]: f"Lead_{i+1}" for i in range(len(leads_pool))}
    lead_ref = leads_pool[i % len(leads_pool)]
    ln = lead_name_map[lead_ref]
    title_map = {
        'lead_assigned': f'New lead assigned: {ln}',
        'task_due': f'Task due: {ln}',
        'payment_received': f'Payment received for {ln}',
        'booking_confirmed': f'Booking confirmed: {ln}',
        'site_visit_scheduled': f'Site visit scheduled for {ln}',
        'milestone_updated': f'Construction milestone: {ln}',
        'whatsapp_reply': f'WhatsApp reply from {ln}',
        'lead_stage_changed': f'Lead stage changed: {ln}',
        'overdue_payment': f'PAYMENT OVERDUE - {ln}',
        'system_alert': f'System alert: {ln}'
    }
    body_val = f"Details: {lead_ref}" if random.random()>0.3 else 'NULL'
    entity_val = f"'{lead_ref}'" if random.random()>0.5 else 'NULL'
    sql(f"""INSERT INTO notifications (id, tenant_id, user_id, type, title, body, entity_type, entity_id, is_read, read_at, created_at)
VALUES ('{lid}','{TENANT}','{random.choice(users)}','{ntype}',{f"'{title_map[ntype]}'"},'{body_val}','lead',{entity_val},{is_read},{read_at},'{created}') ON CONFLICT DO NOTHING;""")

# ===== KNOWLEDGE BASE DOCUMENTS (8) =====
sql("\n-- ===== KNOWLEDGE BASE DOCUMENTS (8) =====")
kb_docs = [
    ("Project_FAQ_Sri_Tirumala_Heights.pdf", "application/pdf", 245000, "Project FAQs covering amenities, parking, maintenance"),
    ("Payment_Plan_Options_2026.pdf", "application/pdf", 182000, "Detailed payment plans: CLP, Down Payment, Subvention"),
    ("RERA_Certificate_Heights.pdf", "application/pdf", 52000, "TSRERA registration certificate for Sri Tirumala Heights"),
    ("Site_Visit_Checklist.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 95000, "Standard operating procedure for site visit executives"),
    ("Objection_Handling_Guide.pdf", "application/pdf", 158000, "Common customer objections and effective responses"),
    ("Channel_Partner_Commission_Structure.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", 112000, "CP commission slabs, bonus criteria, payout schedule"),
    ("Project_Timeline_Green_Valley.pdf", "application/pdf", 89000, "Construction timeline and milestone dates for STH Green Valley"),
    ("NRI_Booking_Process_Guide.pdf", "application/pdf", 135000, "Step-by-step NRI booking process including FIRC requirements")
]
for i, (fname, ftype, fsize, desc) in enumerate(kb_docs):
    idx = i + 1
    lid = f'00000000-0000-0000-0000-e{str(idx).zfill(11)}'
    proj = PROJECT1 if i < 6 else PROJECT2
    sql(f"""INSERT INTO kb_documents (id, tenant_id, project_id, uploaded_by, file_name, file_type, file_size_bytes, file_url, status, total_chunks, created_at)
VALUES ('{lid}','{TENANT}','{proj}','{ADMIN}','{fname}','{ftype}',{fsize},'https://p2-crm-uploads.s3.ap-south-1.amazonaws.com/kb/{fname.replace(" ","_")}','indexed',{random.randint(3,12)},'{now - timedelta(days=random.randint(1, 90))}') ON CONFLICT DO NOTHING;""")

# ===== AI MENTOR SESSIONS (5) =====
sql("\n-- ===== AI MENTOR SESSIONS (5) =====")
session_titles = [
    "How to handle price objection in 3BHK units",
    "Best practices for WhatsApp follow-ups",
    "Understanding RERA compliance for sales team",
    "Tips for converting cold leads in Green Valley project",
    "NRI sales process and documentation checklist"
]
for i, title in enumerate(session_titles):
    idx = i + 1
    sid = f'00000000-0000-0000-0000-f{str(idx).zfill(11)}'
    created = now - timedelta(days=random.randint(1, 30), hours=random.randint(0, 23))
    sql(f"""INSERT INTO ai_mentor_sessions (id, tenant_id, user_id, title, created_at, updated_at)
VALUES ('{sid}','{TENANT}','{EXEC}','{title}','{created}','{created + timedelta(hours=1)}') ON CONFLICT DO NOTHING;""")
    # Add 3-5 messages per session
    user_msgs = [
        "How do I handle customers who say the price is too high?",
        "What's the best time to send WhatsApp messages to leads?",
        "Can you explain what RERA approval means for our buyers?",
        "I have a lead who visited 2 weeks ago but hasn't responded. What should I do?",
        "What documents does an NRI buyer need to submit for booking?"
    ]
    asst_msgs = [
        "Focus on value per sqft vs. competitors. Emphasize our 32 premium amenities and RERA-approved construction timeline. Offer the 5% down payment plan to reduce monthly burden.",
        "Research shows 7-8 PM weekdays and 10-11 AM weekends yield highest open rates. Keep messages under 160 characters with a clear CTA.",
        "RERA approval means government-verified project timeline, quality standards, and financial transparency. It protects both the buyer and builder. Share the RERA number prominently.",
        "Send a personalized WhatsApp with a new unit availability alert or a limited-period payment plan offer. Sometimes a small incentive (waived registration fee) can rekindle interest.",
        "NRI buyers need: passport copy, visa/OCIS, address proof abroad, FIRC for fund transfer, POA if applicable. Process takes 7-10 working days."
    ]
    for j in range(3):
        msg_created = created + timedelta(minutes=j * 15 + 5)
        mid = f'00000000-0000-0000-0000-f{str(idx * 10 + j).zfill(11)}'
        sql(f"""INSERT INTO ai_mentor_messages (id, tenant_id, session_id, role, content, model, turns, created_at)
VALUES ('{mid}','{TENANT}','{sid}','user','{user_msgs[i].replace("'","''")}',NULL,{j+1},'{msg_created}') ON CONFLICT DO NOTHING;""")
        mid2 = f'00000000-0000-0000-0000-f{str(idx * 10 + j + 5).zfill(11)}'
        sql(f"""INSERT INTO ai_mentor_messages (id, tenant_id, session_id, role, content, model, turns, created_at)
VALUES ('{mid2}','{TENANT}','{sid}','assistant','{asst_msgs[i].replace("'","''")}','claude-haiku-4-5-20251001',{j+1},'{msg_created + timedelta(seconds=30)}') ON CONFLICT DO NOTHING;""")

# Construct final SQL
header = """-- V61__seed_missing_modules.sql
-- WhatsApp messages, Emails, Notifications, KB Documents, AI Mentor Sessions
-- Generated for demo with realistic south Indian data
"""
output = header + "\n".join(all_sql) + "\n"

out_path = os.path.join(os.path.dirname(__file__), '..', 'backend',
                         'src', 'main', 'resources', 'db', 'migration',
                         'V61__seed_missing_modules.sql')
with open(out_path, 'w') as f:
    f.write(output)
print(f"Wrote {output.count(chr(10))} lines to {out_path}")
