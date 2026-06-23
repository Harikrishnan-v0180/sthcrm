-- Seed system-wide roleplay scenarios and personas (tenant_id = NULL)

INSERT INTO roleplay_scenarios (id, tenant_id, name, description, sort_order) VALUES
  (gen_random_uuid(), NULL, 'Initial Project Enquiry',     'Buyer calls in asking about the project for the first time', 1),
  (gen_random_uuid(), NULL, 'Budget Objection',            'Buyer says the price is too high compared to their budget', 2),
  (gen_random_uuid(), NULL, 'Location Objection',          'Buyer is unsure about the project location or connectivity', 3),
  (gen_random_uuid(), NULL, 'Price Negotiation',           'Buyer pushes for a discount or better payment terms', 4),
  (gen_random_uuid(), NULL, 'Competitor Comparison',       'Buyer compares your project with a competitor project', 5),
  (gen_random_uuid(), NULL, 'Payment Plan Enquiry',        'Buyer wants to understand construction-linked or flexi plans', 6),
  (gen_random_uuid(), NULL, 'Site-Visit Closing',          'Buyer visited the site and is now deciding whether to book', 7),
  (gen_random_uuid(), NULL, 'Investment Return Enquiry',   'Investor asks about rental yield and appreciation potential', 8),
  (gen_random_uuid(), NULL, 'Possession Concern',          'Buyer worried about delayed possession or builder credibility', 9),
  (gen_random_uuid(), NULL, 'Trust and Compliance Concern','Buyer asks about RERA registration, approvals, and legal clarity', 10);

INSERT INTO roleplay_personas (id, tenant_id, name, description, traits, sort_order) VALUES
  (gen_random_uuid(), NULL, 'Budget-Conscious Buyer',  'Buyer with a fixed budget who wants maximum value',             'Price-sensitive, asks for discounts, compares every rupee', 1),
  (gen_random_uuid(), NULL, 'First-Time Home Buyer',   'Young professional buying their first home, slightly nervous',  'Curious, needs reassurance, asks basic questions', 2),
  (gen_random_uuid(), NULL, 'Investor',                'HNI investor looking at returns and portfolio diversification',  'Numbers-focused, asks about yield, resale, and liquidity', 3),
  (gen_random_uuid(), NULL, 'NRI Buyer',               'Overseas Indian looking to invest in hometown real estate',      'Time-pressed, needs documentation clarity, trust-focused', 4),
  (gen_random_uuid(), NULL, 'Family Buyer',            'Couple buying a home for their family with school-age kids',    'Asks about schools, safety, space, and amenities', 5),
  (gen_random_uuid(), NULL, 'Sceptical Buyer',         'Buyer burned by a previous builder, highly cautious',           'Questions everything, needs proof, hard to convince', 6),
  (gen_random_uuid(), NULL, 'Urgent Buyer',            'Buyer who needs to move in within 3–6 months',                  'Focused on possession timeline and ready-to-move options', 7),
  (gen_random_uuid(), NULL, 'Comparison Shopper',      'Buyer evaluating 3–4 projects before making a final decision',  'Mentions competitors, asks what makes this project special', 8);
