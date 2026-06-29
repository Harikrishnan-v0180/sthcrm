package in.thebotcompany.p2crm.ai.roleplay.tts;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import in.thebotcompany.p2crm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.p2crm.ai.roleplay.entity.*;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.p2crm.ai.roleplay.service.RolePlaySessionService;
import in.thebotcompany.p2crm.ai.service.AiException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Unit tests for {@link RolePlayTurnTtsService}.
 *
 * <p>Verifies routing logic: all enabled languages (en-IN, te-IN, hi-IN) → Gemini.
 * Verifies cross-tenant / cross-session access is rejected.
 */
class RolePlayTurnTtsServiceTest {

  private RolePlaySessionService sessionService;
  private RolePlayTurnRepository turnRepository;
  private GeminiRolePlayTtsProvider geminiProvider;
  private OpenAiRolePlayTtsProvider openAiTtsProvider;
  private SarvamRolePlayTtsProvider sarvamProvider;
  private RolePlayTurnTtsService service;

  private final UUID sessionId = UUID.randomUUID();
  private final UUID turnId    = UUID.randomUUID();
  private final UUID userId    = UUID.randomUUID();

  @BeforeEach
  void setUp() {
    sessionService    = mock(RolePlaySessionService.class);
    turnRepository    = mock(RolePlayTurnRepository.class);
    geminiProvider    = mock(GeminiRolePlayTtsProvider.class);
    openAiTtsProvider = mock(OpenAiRolePlayTtsProvider.class);
    sarvamProvider    = mock(SarvamRolePlayTtsProvider.class);
    service = new RolePlayTurnTtsService(sessionService, turnRepository, geminiProvider, openAiTtsProvider, sarvamProvider);
  }

  // ── Telugu routes to Gemini ───────────────────────────────────────────────────

  @Test
  void te_IN_routes_to_gemini_provider() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    RolePlayTurn turn = customerTurn(sessionId, "మీ బడ్జెట్ ఎంత?");
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(turn));
    when(geminiProvider.synthesise(any(), any(), any(), any(), any()))
        .thenReturn(new GeneratedAudio(new byte[100], "audio/wav"));

    GeneratedAudio result = service.generate(sessionId, turnId, userId);

    verify(geminiProvider).synthesise(
        eq("మీ బడ్జెట్ ఎంత?"), eq("te-IN"), eq(AvatarGender.MALE),
        eq(sessionId), eq(turnId));
    assertThat(result.mimeType()).isEqualTo("audio/wav");
  }

  // ── English routes to Gemini ──────────────────────────────────────────────────

  @Test
  void generateTurnSpeech_englishSession_usesGeminiProvider() {
    SessionResponse session = englishSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    RolePlayTurn turn = customerTurn(sessionId, "What is your budget?");
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(turn));
    when(geminiProvider.synthesise(any(), any(), any(), any(), any()))
        .thenReturn(new GeneratedAudio(new byte[100], "audio/wav"));

    service.generate(sessionId, turnId, userId);

    verify(geminiProvider).synthesise(
        eq("What is your budget?"), eq("en-IN"), eq(AvatarGender.MALE),
        eq(sessionId), eq(turnId));
  }

  // ── Hindi routes to Gemini ────────────────────────────────────────────────────

  @Test
  void generateTurnSpeech_hindiSession_usesGeminiProvider() {
    SessionResponse session = hindiSession(AvatarGender.FEMALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    RolePlayTurn turn = customerTurn(sessionId, "आपका बजट क्या है?");
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(turn));
    when(geminiProvider.synthesise(any(), any(), any(), any(), any()))
        .thenReturn(new GeneratedAudio(new byte[100], "audio/wav"));

    service.generate(sessionId, turnId, userId);

    verify(geminiProvider).synthesise(
        eq("आपका बजट क्या है?"), eq("hi-IN"), eq(AvatarGender.FEMALE),
        eq(sessionId), eq(turnId));
  }

  // ── Male avatar resolves MALE gender ─────────────────────────────────────────

  @Test
  void male_avatar_passes_MALE_to_gemini() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(customerTurn(sessionId, "text")));
    when(geminiProvider.synthesise(any(), any(), any(), any(), any()))
        .thenReturn(new GeneratedAudio(new byte[100], "audio/wav"));

    service.generate(sessionId, turnId, userId);

    verify(geminiProvider).synthesise(any(), any(), eq(AvatarGender.MALE), any(), any());
  }

  @Test
  void female_avatar_passes_FEMALE_to_gemini() {
    SessionResponse session = teluguSession(AvatarGender.FEMALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(customerTurn(sessionId, "text")));
    when(geminiProvider.synthesise(any(), any(), any(), any(), any()))
        .thenReturn(new GeneratedAudio(new byte[100], "audio/wav"));

    service.generate(sessionId, turnId, userId);

    verify(geminiProvider).synthesise(any(), any(), eq(AvatarGender.FEMALE), any(), any());
  }

  // ── Cross-session access rejected ────────────────────────────────────────────

  @Test
  void rejects_turn_that_belongs_to_different_session() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);

    UUID otherSessionId = UUID.randomUUID();
    RolePlayTurn turn = customerTurn(otherSessionId, "text");
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(turn));

    assertThatThrownBy(() -> service.generate(sessionId, turnId, userId))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
  }

  // ── Employee turns cannot be synthesised ─────────────────────────────────────

  @Test
  void rejects_employee_speaker_turn() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);

    RolePlayTurn turn = new RolePlayTurn();
    turn.setSessionId(sessionId);
    turn.setSpeaker(Speaker.EMPLOYEE);
    turn.setText("Some employee text");
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(turn));

    assertThatThrownBy(() -> service.generate(sessionId, turnId, userId))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
  }

  // ── Turn not found ────────────────────────────────────────────────────────────

  @Test
  void throws_NOT_FOUND_for_missing_turn() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    when(turnRepository.findById(turnId)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.generate(sessionId, turnId, userId))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
  }

  // ── Persisted text is used (not frontend-supplied text) ──────────────────────

  @Test
  void text_from_persisted_turn_is_passed_to_gemini_not_frontend_value() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);

    String persistedText = "నమస్కారం, మీకు ఏమి కావాలి?";
    when(turnRepository.findById(turnId))
        .thenReturn(Optional.of(customerTurn(sessionId, persistedText)));
    when(geminiProvider.synthesise(any(), any(), any(), any(), any()))
        .thenReturn(new GeneratedAudio(new byte[100], "audio/wav"));

    service.generate(sessionId, turnId, userId);

    verify(geminiProvider).synthesise(eq(persistedText), any(), any(), any(), any());
  }

  // ── Blank text rejected ───────────────────────────────────────────────────────

  @Test
  void rejects_blank_turn_text() {
    SessionResponse session = teluguSession(AvatarGender.MALE);
    when(sessionService.getSession(sessionId, userId)).thenReturn(session);
    RolePlayTurn turn = customerTurn(sessionId, "   ");
    when(turnRepository.findById(turnId)).thenReturn(Optional.of(turn));

    assertThatThrownBy(() -> service.generate(sessionId, turnId, userId))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.BAD_REQUEST));
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  private SessionResponse teluguSession(AvatarGender gender) {
    return new SessionResponse(sessionId, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
        "Test Scenario", "Test Persona", RolePlayDifficulty.INTERMEDIATE,
        "te-IN", gender, ConversationStartMode.AI_STARTS, 1800,
        RolePlayStatus.LISTENING, EvaluationStatus.PENDING,
        null, null, null, List.of(), null);
  }

  private SessionResponse englishSession(AvatarGender gender) {
    return new SessionResponse(sessionId, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
        "Test Scenario", "Test Persona", RolePlayDifficulty.INTERMEDIATE,
        "en-IN", gender, ConversationStartMode.AI_STARTS, 1800,
        RolePlayStatus.LISTENING, EvaluationStatus.PENDING,
        null, null, null, List.of(), null);
  }

  private SessionResponse hindiSession(AvatarGender gender) {
    return new SessionResponse(sessionId, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
        "Test Scenario", "Test Persona", RolePlayDifficulty.INTERMEDIATE,
        "hi-IN", gender, ConversationStartMode.AI_STARTS, 1800,
        RolePlayStatus.LISTENING, EvaluationStatus.PENDING,
        null, null, null, List.of(), null);
  }

  private RolePlayTurn customerTurn(UUID sessId, String text) {
    RolePlayTurn t = new RolePlayTurn();
    t.setSessionId(sessId);
    t.setSpeaker(Speaker.CUSTOMER);
    t.setText(text);
    return t;
  }
}
