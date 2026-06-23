package in.thebotcompany.sthcrm.ai.roleplay;

import static org.assertj.core.api.Assertions.*;

import in.thebotcompany.sthcrm.ai.roleplay.entity.CustomerEmotion;
import in.thebotcompany.sthcrm.ai.roleplay.entity.IntentLevel;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ObjectionType;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayDifficulty;
import in.thebotcompany.sthcrm.ai.roleplay.provider.CustomerReply;
import in.thebotcompany.sthcrm.ai.roleplay.provider.MockRolePlayLlmProvider;
import in.thebotcompany.sthcrm.ai.roleplay.provider.RolePlayPrompt;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;

/**
 * Unit tests for {@link MockRolePlayLlmProvider}.
 *
 * <p>Covers all 20+ test cases from spec §19. Uses fixed conversation fixtures
 * and no Spring context (provider has no dependencies).
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class MockRolePlayLlmProviderTest {

  private final MockRolePlayLlmProvider provider = new MockRolePlayLlmProvider();

  // ── Opening turn ──────────────────────────────────────────────────────────────

  @Test
  @Order(1)
  void opening_english_asks_configuration() {
    RolePlayPrompt prompt = prompt("", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateEvaluationOpening(prompt);

    assertThat(reply.spokenReply()).isNotBlank();
    assertThat(reply.followUpTopic()).isEqualTo("CONFIGURATION");
    assertThat(reply.customerEmotion()).isEqualTo(CustomerEmotion.CURIOUS);
    assertThat(reply.shouldEnd()).isFalse();
  }

  @Test
  @Order(2)
  void opening_hindi_uses_devanagari_script() {
    RolePlayPrompt prompt = prompt("", List.of(), List.of(), Map.of(), "hi-IN");
    CustomerReply reply = provider.generateEvaluationOpening(prompt);

    assertThat(reply.spokenReply()).isNotBlank();
    // Devanagari block: U+0900–U+097F
    boolean hasDevanagari = reply.spokenReply().codePoints()
        .anyMatch(cp -> cp >= 0x0900 && cp <= 0x097F);
    assertThat(hasDevanagari).isTrue();
  }

  @Test
  @Order(3)
  void opening_tamil_uses_tamil_script() {
    RolePlayPrompt prompt = prompt("", List.of(), List.of(), Map.of(), "ta-IN");
    CustomerReply reply = provider.generateEvaluationOpening(prompt);

    assertThat(reply.spokenReply()).isNotBlank();
    boolean hasTamil = reply.spokenReply().codePoints()
        .anyMatch(cp -> cp >= 0x0B80 && cp <= 0x0BFF);
    assertThat(hasTamil).isTrue();
  }

  @Test
  @Order(4)
  void opening_telugu_uses_telugu_script() {
    RolePlayPrompt prompt = prompt("", List.of(), List.of(), Map.of(), "te-IN");
    CustomerReply reply = provider.generateEvaluationOpening(prompt);

    assertThat(reply.spokenReply()).isNotBlank();
    boolean hasTelugu = reply.spokenReply().codePoints()
        .anyMatch(cp -> cp >= 0x0C00 && cp <= 0x0C7F);
    assertThat(hasTelugu).isTrue();
  }

  // ── Topic progression (spec §19, §20) ────────────────────────────────────────

  @Test
  @Order(10)
  void configuration_answered_then_ai_asks_budget() {
    // Employee just said something containing "2 BHK" — state has no prior answered topics
    RolePlayPrompt p = prompt("The customer wants a 2 BHK apartment.", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.followUpTopic()).isEqualTo("BUDGET");
    assertThat(reply.spokenReply()).isNotBlank();
    assertThat(reply.answeredTopics()).contains("CONFIGURATION");
  }

  @Test
  @Order(11)
  void budget_answered_then_ai_asks_timeline() {
    RolePlayPrompt p = prompt(
        "The budget is around ₹80 lakh.",
        List.of("CONFIGURATION"),
        List.of("CONFIGURATION", "BUDGET"),
        Map.of("CONFIGURATION", "2 BHK"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.followUpTopic()).isEqualTo("TIMELINE");
    assertThat(reply.answeredTopics()).contains("BUDGET");
  }

  @Test
  @Order(12)
  void timeline_answered_then_ai_asks_decision_maker() {
    RolePlayPrompt p = prompt(
        "We are planning to purchase within three months.",
        List.of("CONFIGURATION", "BUDGET"),
        List.of("CONFIGURATION", "BUDGET", "TIMELINE"),
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹80 lakh"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.followUpTopic()).isEqualTo("DECISION_MAKER");
    assertThat(reply.answeredTopics()).contains("TIMELINE");
  }

  @Test
  @Order(13)
  void decision_maker_answered_then_ai_asks_purchase_purpose() {
    RolePlayPrompt p = prompt(
        "My spouse will also be involved in the decision.",
        List.of("CONFIGURATION", "BUDGET", "TIMELINE"),
        List.of("CONFIGURATION", "BUDGET", "TIMELINE", "DECISION_MAKER"),
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹80 lakh", "TIMELINE", "3 months"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.followUpTopic()).isEqualTo("PURCHASE_PURPOSE");
  }

  // ── Clarification for incomplete answers (spec §12) ──────────────────────────

  @Test
  @Order(20)
  void incomplete_answer_with_soon_triggers_clarification() {
    RolePlayPrompt p = prompt(
        "We will see soon.",
        List.of("CONFIGURATION", "BUDGET"),
        List.of("CONFIGURATION", "BUDGET", "TIMELINE"),
        Map.of(),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    // "soon" is vague — should ask for specific timeframe
    assertThat(reply.spokenReply()).isNotBlank();
    String lower = reply.spokenReply().toLowerCase();
    // Should ask for more specific timeline info
    boolean asksForClarification = lower.contains("specific") || lower.contains("timeframe")
        || lower.contains("when") || lower.contains("month") || lower.contains("year");
    assertThat(asksForClarification).isTrue();
  }

  // ── Objection handling (spec §6, §19) ────────────────────────────────────────

  @Test
  @Order(30)
  void budget_objection_asks_value_related_follow_up() {
    RolePlayPrompt p = prompt(
        "The price is too high and above my budget. This is too expensive.",
        List.of("CONFIGURATION"),
        List.of("CONFIGURATION"),
        Map.of("CONFIGURATION", "2 BHK"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    // Should ask about value justification, payment plan, or alternatives
    String lower = reply.spokenReply().toLowerCase();
    boolean asksAboutValue = lower.contains("value") || lower.contains("payment")
        || lower.contains("lower") || lower.contains("alternative") || lower.contains("afford")
        || lower.contains("compare") || lower.contains("offer");
    assertThat(asksAboutValue).isTrue();
  }

  @Test
  @Order(31)
  void location_objection_asks_commute_related_follow_up() {
    RolePlayPrompt p = prompt(
        "The location is quite far from my office. The commute is a problem.",
        List.of("CONFIGURATION", "BUDGET"),
        List.of("CONFIGURATION", "BUDGET"),
        Map.of("CONFIGURATION", "2 BHK"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    String lower = reply.spokenReply().toLowerCase();
    boolean asksAboutLocation = lower.contains("commut") || lower.contains("school")
        || lower.contains("hospital") || lower.contains("connect") || lower.contains("transport")
        || lower.contains("distance") || lower.contains("nearby") || lower.contains("minute");
    assertThat(asksAboutLocation).isTrue();
  }

  // ── No repeated questions (spec §10) ─────────────────────────────────────────

  @Test
  @Order(40)
  void answered_topic_is_never_repeated() {
    // All common topics already answered — AI should not repeat any of them
    List<String> allAnswered = List.of("CONFIGURATION", "BUDGET", "TIMELINE", "DECISION_MAKER");
    RolePlayPrompt p = prompt(
        "My spouse will be with me for the decision.",
        allAnswered,
        List.of("CONFIGURATION", "BUDGET", "TIMELINE", "DECISION_MAKER"),
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹80 lakh"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    // followUpTopic must not be one of the already-answered topics
    if (reply.followUpTopic() != null) {
      assertThat(allAnswered).doesNotContain(reply.followUpTopic());
    }
  }

  @Test
  @Order(41)
  void configuration_not_asked_again_after_being_answered() {
    // CONFIGURATION was already answered — AI should move to next topic
    RolePlayPrompt p = prompt(
        "The customer wants a 3 BHK villa.",
        List.of("CONFIGURATION"),
        List.of("CONFIGURATION"),
        Map.of("CONFIGURATION", "3 BHK villa"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.followUpTopic()).isNotEqualTo("CONFIGURATION");
    assertThat(reply.followUpTopic()).isEqualTo("BUDGET");
  }

  // ── Conversation state tracking ───────────────────────────────────────────────

  @Test
  @Order(50)
  void conversation_history_is_reflected_in_context() {
    List<RolePlayPrompt.ConversationTurn> history = List.of(
        new RolePlayPrompt.ConversationTurn("Customer", "What type of home do you have?"),
        new RolePlayPrompt.ConversationTurn("Salesperson", "We have 2 BHK and 3 BHK apartments."),
        new RolePlayPrompt.ConversationTurn("Customer", "What is the price range?"),
        new RolePlayPrompt.ConversationTurn("Salesperson", "Starting from ₹75 lakh.")
    );

    RolePlayPrompt p = new RolePlayPrompt(
        "Test Project", "Project knowledge", "Initial Enquiry", "Qualify the customer",
        "Budget-Conscious Buyer", "First-time buyer concerned about price", "price-sensitive",
        RolePlayDifficulty.INTERMEDIATE, "en-IN",
        "We are planning to purchase within six months.",
        CustomerEmotion.CURIOUS, IntentLevel.MEDIUM, ObjectionType.NONE,
        history, false,
        List.of("CONFIGURATION", "BUDGET"),
        List.of("CONFIGURATION", "BUDGET", "TIMELINE"),
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹75 lakh"),
        List.of("CONFIGURATION", "BUDGET", "TIMELINE", "DECISION_MAKER", "PURCHASE_PURPOSE"),
        List.of(),
        "Qualify the customer",
        Map.of(),
        List.of());

    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    // After CONFIGURATION + BUDGET answered with TIMELINE just provided, next is DECISION_MAKER
    assertThat(reply.followUpTopic()).isIn("DECISION_MAKER", "PURCHASE_PURPOSE", "FINANCING", "SITE_VISIT");
  }

  @Test
  @Order(51)
  void database_turns_drive_answered_topics_not_only_text_keywords() {
    // State already has CONFIGURATION answered (from DB state), even if text doesn't mention it
    RolePlayPrompt p = prompt(
        "The budget is ₹90 lakh.",
        List.of("CONFIGURATION"),   // pre-loaded from DB state
        List.of("CONFIGURATION"),
        Map.of("CONFIGURATION", "2 BHK"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    // CONFIGURATION was in state → should not repeat it; BUDGET just answered → ask TIMELINE
    assertThat(reply.followUpTopic()).isEqualTo("TIMELINE");
    assertThat(reply.followUpTopic()).isNotEqualTo("CONFIGURATION");
  }

  // ── Persona consistency ───────────────────────────────────────────────────────

  @Test
  @Order(60)
  void selected_persona_name_does_not_appear_in_spoken_reply() {
    // The AI should stay in persona — never break the fourth wall
    RolePlayPrompt p = prompt("I'm a budget-conscious buyer.", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).doesNotContainIgnoringCase("MockRolePlayLlmProvider");
    assertThat(reply.spokenReply()).isNotBlank();
  }

  // ── Scenario objective controls selection (spec §19) ─────────────────────────

  @Test
  @Order(70)
  void site_visit_scenario_opening_references_visit() {
    RolePlayPrompt p = new RolePlayPrompt(
        "Test Project", "Project knowledge",
        "Site-Visit Closing", "Close the conversation by scheduling a site visit",
        "Buyer", "Buyer", "interested",
        RolePlayDifficulty.BEGINNER, "en-IN", "",
        CustomerEmotion.CURIOUS, IntentLevel.MEDIUM, ObjectionType.NONE,
        List.of(), true,
        List.of(), List.of(), Map.of(),
        List.of("SITE_VISIT"), List.of(),
        "Close the conversation by scheduling a site visit",
        Map.of(), List.of());
    CustomerReply reply = provider.generateEvaluationOpening(p);

    assertThat(reply.spokenReply()).isNotBlank();
    // Site-visit scenario opening should reference visit
    String lower = reply.spokenReply().toLowerCase();
    assertThat(lower).containsAnyOf("site", "visit", "bring", "inspect", "come");
  }

  @Test
  @Order(71)
  void budget_scenario_opening_asks_about_price() {
    RolePlayPrompt p = new RolePlayPrompt(
        "Test Project", "Project knowledge",
        "Budget Objection", "Handle the customer's concern about the price being too high",
        "Budget-Conscious Buyer", "Price-sensitive buyer", "price-sensitive",
        RolePlayDifficulty.INTERMEDIATE, "en-IN", "",
        CustomerEmotion.CURIOUS, IntentLevel.MEDIUM, ObjectionType.NONE,
        List.of(), true,
        List.of(), List.of(), Map.of(),
        List.of("CONFIGURATION", "BUDGET"), List.of(),
        "Handle the customer's concern about the price being too high",
        Map.of(), List.of());
    CustomerReply reply = provider.generateEvaluationOpening(p);

    assertThat(reply.spokenReply()).isNotBlank();
    String lower = reply.spokenReply().toLowerCase();
    assertThat(lower).containsAnyOf("price", "pricing", "cost", "charge", "total");
  }

  // ── Multilingual follow-up (spec §17) ────────────────────────────────────────

  @Test
  @Order(80)
  void english_follow_up_is_in_english() {
    RolePlayPrompt p = prompt("The customer wants a 2 BHK.", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    // English reply — should not contain only non-ASCII characters
    boolean hasAsciiLetters = reply.spokenReply().chars()
        .anyMatch(c -> (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'));
    assertThat(hasAsciiLetters).isTrue();
  }

  @Test
  @Order(81)
  void tamil_follow_up_is_in_tamil_script() {
    RolePlayPrompt p = prompt(
        "The customer wants a 2 BHK apartment.",
        List.of(), List.of(), Map.of(), "ta-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    boolean hasTamil = reply.spokenReply().codePoints()
        .anyMatch(cp -> cp >= 0x0B80 && cp <= 0x0BFF);
    assertThat(hasTamil).isTrue();
  }

  @Test
  @Order(82)
  void telugu_follow_up_is_in_telugu_script() {
    RolePlayPrompt p = prompt(
        "The customer wants a 2 BHK apartment.",
        List.of(), List.of(), Map.of(), "te-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    boolean hasTelugu = reply.spokenReply().codePoints()
        .anyMatch(cp -> cp >= 0x0C00 && cp <= 0x0C7F);
    assertThat(hasTelugu).isTrue();
  }

  @Test
  @Order(83)
  void hindi_follow_up_is_in_devanagari_script() {
    RolePlayPrompt p = prompt(
        "The customer wants a 2 BHK apartment.",
        List.of(), List.of(), Map.of(), "hi-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
    boolean hasDevanagari = reply.spokenReply().codePoints()
        .anyMatch(cp -> cp >= 0x0900 && cp <= 0x097F);
    assertThat(hasDevanagari).isTrue();
  }

  // ── Conversation end (spec §14) ───────────────────────────────────────────────

  @Test
  @Order(90)
  void conversation_does_not_end_after_one_answer() {
    RolePlayPrompt p = prompt("I want a 2 BHK.", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.shouldEnd()).isFalse();
  }

  @Test
  @Order(91)
  void conversation_ends_only_when_all_key_topics_covered() {
    // Simulate all 7 topics answered
    List<String> allTopics = List.of(
        "CONFIGURATION", "BUDGET", "TIMELINE",
        "DECISION_MAKER", "PURCHASE_PURPOSE", "FINANCING", "SITE_VISIT");

    RolePlayPrompt p = prompt(
        "Yes, both my spouse and I can visit this Saturday.",
        allTopics,
        allTopics,
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹80 lakh",
            "TIMELINE", "3 months", "DECISION_MAKER", "With spouse"),
        "en-IN");
    CustomerReply reply = provider.generateReply(p);

    // With all topics covered, shouldEnd should be true
    assertThat(reply.shouldEnd()).isTrue();
  }

  // ── Acceptance test: 5-turn sequential progression (spec §20) ────────────────

  @Test
  @Order(100)
  void acceptance_test_five_turn_topic_progression() {
    // Turn 1: opening
    RolePlayPrompt openingPrompt = prompt("", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply opening = provider.generateEvaluationOpening(openingPrompt);
    assertThat(opening.followUpTopic()).isEqualTo("CONFIGURATION");
    assertThat(opening.spokenReply()).isNotBlank();

    // Turn 2: employee answers configuration
    RolePlayPrompt turn2 = prompt(
        "The customer wants a 2 BHK apartment.",
        List.of(), List.of("CONFIGURATION"), Map.of(), "en-IN");
    CustomerReply reply2 = provider.generateReply(turn2);
    assertThat(reply2.followUpTopic()).isEqualTo("BUDGET");
    assertThat(reply2.answeredTopics()).contains("CONFIGURATION");

    // Turn 3: employee answers budget
    RolePlayPrompt turn3 = prompt(
        "The budget is around ₹80 lakh.",
        List.of("CONFIGURATION"), List.of("CONFIGURATION", "BUDGET"),
        Map.of("CONFIGURATION", "2 BHK"), "en-IN");
    CustomerReply reply3 = provider.generateReply(turn3);
    assertThat(reply3.followUpTopic()).isEqualTo("TIMELINE");

    // Turn 4: employee answers timeline
    RolePlayPrompt turn4 = prompt(
        "Within three months.",
        List.of("CONFIGURATION", "BUDGET"), List.of("CONFIGURATION", "BUDGET", "TIMELINE"),
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹80 lakh"), "en-IN");
    CustomerReply reply4 = provider.generateReply(turn4);
    assertThat(reply4.followUpTopic()).isEqualTo("DECISION_MAKER");

    // Turn 5: employee answers decision-maker
    RolePlayPrompt turn5 = prompt(
        "My spouse will also be involved.",
        List.of("CONFIGURATION", "BUDGET", "TIMELINE"),
        List.of("CONFIGURATION", "BUDGET", "TIMELINE", "DECISION_MAKER"),
        Map.of("CONFIGURATION", "2 BHK", "BUDGET", "₹80 lakh", "TIMELINE", "3 months"),
        "en-IN");
    CustomerReply reply5 = provider.generateReply(turn5);
    assertThat(reply5.followUpTopic()).isIn("PURCHASE_PURPOSE", "FINANCING", "SITE_VISIT");
    assertThat(reply5.followUpTopic()).isNotEqualTo("DECISION_MAKER");
  }

  // ── Frontend does not generate questions (spec §16) ──────────────────────────

  @Test
  @Order(110)
  void provider_returns_spoken_reply_never_blank() {
    // Whatever the employee says, the AI must always return a non-blank reply
    RolePlayPrompt p = prompt("I don't know.", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
  }

  @Test
  @Order(111)
  void provider_returns_spoken_reply_for_empty_employee_text() {
    RolePlayPrompt p = prompt("", List.of(), List.of(), Map.of(), "en-IN");
    CustomerReply reply = provider.generateReply(p);

    assertThat(reply.spokenReply()).isNotBlank();
  }

  // ── Helper ────────────────────────────────────────────────────────────────────

  private RolePlayPrompt prompt(
      String employeeText,
      List<String> answeredTopics,
      List<String> askedTopics,
      Map<String, String> requirements,
      String lang) {
    return new RolePlayPrompt(
        "Prestige Lakeside Habitat",
        "2 BHK apartments, starting ₹75 lakh. RERA: PRM/KA/RERA/2024/001.",
        "Initial Project Enquiry",
        "Qualify the customer and collect key requirements.",
        "First-Time Buyer",
        "A first-time home buyer looking for guidance and transparency.",
        "curious, cost-conscious, needs reassurance",
        RolePlayDifficulty.INTERMEDIATE,
        lang,
        employeeText,
        CustomerEmotion.CURIOUS,
        IntentLevel.MEDIUM,
        ObjectionType.NONE,
        List.of(),
        false,
        answeredTopics,
        askedTopics,
        requirements,
        List.of("CONFIGURATION", "BUDGET", "TIMELINE", "DECISION_MAKER",
                "PURCHASE_PURPOSE", "FINANCING", "SITE_VISIT"),
        List.of(),
        "Qualify the customer and collect key requirements.",
        Map.of(),
        List.of());
  }
}
