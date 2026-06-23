-- Add structured configuration JSON to each scenario so the LLM prompt
-- can include scenario-specific primary topics, secondary topics, and
-- success conditions rather than relying on the scenario name alone.

ALTER TABLE roleplay_scenarios
  ADD COLUMN IF NOT EXISTS config_json TEXT;

-- Update existing system scenarios with configuration
-- Each config captures: objective, primaryTopics, secondaryTopics,
-- activeObjection, successConditions, fallbackQuestions

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Understand the buyer''s first-time enquiry, qualify their requirements and establish interest.",
  "primaryTopics": ["CONFIGURATION","BUDGET","PURCHASE_PURPOSE","TIMELINE","LOCATION"],
  "secondaryTopics": ["FINANCING","DECISION_MAKER","SITE_VISIT","AMENITIES"],
  "activeObjection": "NONE",
  "successConditions": ["Configuration understood","Budget range captured","Purpose clarified","Next action agreed"],
  "fallbackQuestions": {
    "CONFIGURATION": "What type of configuration are you looking for — 2 BHK or 3 BHK?",
    "BUDGET": "What budget range are you comfortable with?",
    "PURCHASE_PURPOSE": "Is this for your own residence or as an investment?",
    "TIMELINE": "When are you planning to move in?",
    "LOCATION": "Is the location convenient for your workplace or school?"
  }
}' WHERE name = 'Initial Project Enquiry' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Test whether the employee can understand affordability concerns, qualify the budget and explain approved project value without making unsupported promises.",
  "primaryTopics": ["BUDGET","TOTAL_COST","PRICE_OBJECTION","PAYMENT_PLAN","VALUE_JUSTIFICATION","ALTERNATIVE_CONFIGURATION"],
  "secondaryTopics": ["PURCHASE_PURPOSE","TIMELINE","FINANCING","DECISION_MAKER"],
  "activeObjection": "BUDGET",
  "successConditions": ["Customer budget is understood","Price objection is acknowledged","Approved project value is explained","Suitable next step is proposed"],
  "fallbackQuestions": {
    "BUDGET": "What budget range are you comfortable with for this property?",
    "TOTAL_COST": "Does your budget include registration charges and other costs?",
    "PAYMENT_PLAN": "Would a construction-linked payment plan work better for you?",
    "VALUE_JUSTIFICATION": "What aspects of the project make it worth the investment for you?",
    "ALTERNATIVE_CONFIGURATION": "Would a different configuration fit within your budget?"
  }
}' WHERE name = 'Budget Objection' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Address the buyer''s concerns about location, connectivity and neighbourhood quality.",
  "primaryTopics": ["LOCATION","CONNECTIVITY","NEIGHBOURHOOD","COMMUTE_TIME","INFRASTRUCTURE"],
  "secondaryTopics": ["PURCHASE_PURPOSE","TIMELINE","BUDGET","AMENITIES"],
  "activeObjection": "LOCATION",
  "successConditions": ["Location concern acknowledged","Connectivity benefits explained","Neighbourhood quality addressed","Site visit proposed"],
  "fallbackQuestions": {
    "LOCATION": "What are your concerns about the project location?",
    "CONNECTIVITY": "Which route do you typically use for your daily commute?",
    "NEIGHBOURHOOD": "What neighbourhood facilities are most important to you?",
    "COMMUTE_TIME": "How long a commute are you comfortable with?"
  }
}' WHERE name = 'Location Objection' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Handle price negotiation professionally by understanding the buyer''s expectations and explaining approved value.",
  "primaryTopics": ["PRICE_OBJECTION","VALUE_JUSTIFICATION","PAYMENT_PLAN","ALTERNATIVE_CONFIGURATION","DISCOUNT"],
  "secondaryTopics": ["BUDGET","FINANCING","TIMELINE","DECISION_MAKER"],
  "activeObjection": "PRICE",
  "successConditions": ["Price expectation understood","Value proposition delivered","Payment plan discussed","Next step agreed"],
  "fallbackQuestions": {
    "PRICE_OBJECTION": "What price point would make you comfortable proceeding?",
    "VALUE_JUSTIFICATION": "What aspects of the project are most valuable to you?",
    "PAYMENT_PLAN": "Would a flexible payment schedule help with your decision?",
    "ALTERNATIVE_CONFIGURATION": "Would a different unit size bring the price within your range?"
  }
}' WHERE name = 'Price Negotiation' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Handle competitor comparison by understanding what the buyer values and articulating approved differentiators.",
  "primaryTopics": ["COMPETITOR","VALUE_JUSTIFICATION","AMENITIES","RERA","POSSESSION","LOCATION"],
  "secondaryTopics": ["BUDGET","CONFIGURATION","DECISION_MAKER","SITE_VISIT"],
  "activeObjection": "COMPETITOR",
  "successConditions": ["Competitor concern acknowledged","Key differentiators explained","RERA and compliance highlighted","Site visit proposed"],
  "fallbackQuestions": {
    "COMPETITOR": "Which other project are you comparing this with?",
    "VALUE_JUSTIFICATION": "What factors are most important in your decision — location, amenities or price?",
    "RERA": "Have you verified the RERA registration status of the other project?",
    "POSSESSION": "What is the possession timeline for the project you are comparing?"
  }
}' WHERE name = 'Competitor Comparison' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Explain payment plan options and help the buyer understand construction-linked and flexi-payment structures.",
  "primaryTopics": ["PAYMENT_PLAN","FINANCING","TOTAL_COST","BUDGET","DOWN_PAYMENT"],
  "secondaryTopics": ["CONFIGURATION","TIMELINE","DECISION_MAKER","PURCHASE_PURPOSE"],
  "activeObjection": "PAYMENT_PLAN",
  "successConditions": ["Payment plan options explained","Financing requirement understood","Down payment capacity captured","Next step agreed"],
  "fallbackQuestions": {
    "PAYMENT_PLAN": "Which payment plan suits you best — construction-linked or flexi?",
    "FINANCING": "Are you planning to take a home loan or pay entirely from your own funds?",
    "DOWN_PAYMENT": "How much are you comfortable paying upfront as a down payment?",
    "TOTAL_COST": "Would you like a complete cost breakup including all charges?"
  }
}' WHERE name = 'Payment Plan Enquiry' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Convert a site-visit to a booking by addressing final concerns and proposing a concrete next action.",
  "primaryTopics": ["BOOKING","DECISION_MAKER","PRICE_OBJECTION","PAYMENT_PLAN","POSSESSION","VALUE_JUSTIFICATION"],
  "secondaryTopics": ["CONFIGURATION","AMENITIES","FINANCING","TIMELINE"],
  "activeObjection": "NONE",
  "successConditions": ["Site-visit impression captured","Remaining concerns addressed","Booking process explained","Booking or firm next step agreed"],
  "fallbackQuestions": {
    "BOOKING": "Did the site visit meet your expectations?",
    "DECISION_MAKER": "Is there anyone else involved in the final decision?",
    "PRICE_OBJECTION": "Is there any specific concern about the pricing stopping you from proceeding?",
    "PAYMENT_PLAN": "Would you like to go through the payment schedule in detail?"
  }
}' WHERE name = 'Site-Visit Closing' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Answer investor questions about rental yield, capital appreciation and liquidity honestly using approved data.",
  "primaryTopics": ["INVESTMENT_RETURN","RENTAL_YIELD","APPRECIATION","LIQUIDITY","LOCATION","RERA"],
  "secondaryTopics": ["CONFIGURATION","TIMELINE","FINANCING","DECISION_MAKER"],
  "activeObjection": "NONE",
  "successConditions": ["Investment objective understood","Rental yield discussed","Appreciation potential addressed","RERA compliance confirmed","Next step agreed"],
  "fallbackQuestions": {
    "INVESTMENT_RETURN": "What return on investment are you expecting over the next 5 years?",
    "RENTAL_YIELD": "Are you planning to rent out the property immediately after possession?",
    "APPRECIATION": "What factors are you looking at to assess long-term appreciation?",
    "LIQUIDITY": "How important is it to you that the property is easy to resell?"
  }
}' WHERE name = 'Investment Return Enquiry' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Address buyer concerns about possession delay and builder credibility using approved facts.",
  "primaryTopics": ["POSSESSION","RERA","TRUST","BUILDER_CREDIBILITY","LEGAL_COMPLIANCE","TIMELINE"],
  "secondaryTopics": ["PAYMENT_PLAN","FINANCING","CONFIGURATION","DECISION_MAKER"],
  "activeObjection": "POSSESSION_DELAY",
  "successConditions": ["Possession concern acknowledged","RERA and approvals cited","Builder track record explained","Confidence restored","Next step agreed"],
  "fallbackQuestions": {
    "POSSESSION": "What possession timeline are you expecting, and does the current schedule work for you?",
    "RERA": "Have you checked the project''s RERA registration and construction progress updates?",
    "TRUST": "What specific aspect of the builder''s credibility concerns you most?",
    "BUILDER_CREDIBILITY": "Would you like to see the builder''s track record of delivered projects?"
  }
}' WHERE name = 'Possession Concern' AND tenant_id IS NULL;

UPDATE roleplay_scenarios SET config_json = '{
  "objective": "Address buyer questions about RERA registration, approvals and legal clarity using approved compliance information.",
  "primaryTopics": ["RERA","LEGAL_COMPLIANCE","TRUST","BUILDER_CREDIBILITY","APPROVALS","DOCUMENTATION"],
  "secondaryTopics": ["POSSESSION","PAYMENT_PLAN","CONFIGURATION","DECISION_MAKER"],
  "activeObjection": "TRUST",
  "successConditions": ["RERA details confirmed","Legal approvals explained","Compliance status addressed","Confidence established","Next step agreed"],
  "fallbackQuestions": {
    "RERA": "Would you like me to provide the project''s RERA registration number so you can verify it directly?",
    "LEGAL_COMPLIANCE": "Which specific legal approval would you like to review?",
    "TRUST": "What documentation would give you full confidence in proceeding?",
    "APPROVALS": "Have you had a chance to review the project''s approval certificates?"
  }
}' WHERE name = 'Trust and Compliance Concern' AND tenant_id IS NULL;
