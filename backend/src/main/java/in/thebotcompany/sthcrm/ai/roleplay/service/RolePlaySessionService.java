package in.thebotcompany.sthcrm.ai.roleplay.service;

import in.thebotcompany.sthcrm.ai.roleplay.dto.CreateSessionRequest;
import in.thebotcompany.sthcrm.ai.roleplay.dto.PersonaResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.ScenarioResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.TurnResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ConversationStartMode;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayDifficulty;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayPersona;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayScenario;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayTurn;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayPersonaRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayScenarioRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayTurnRepository;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RolePlaySessionService {

  private static final Logger log = LoggerFactory.getLogger(RolePlaySessionService.class);

  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayScenarioRepository scenarioRepository;
  private final RolePlayPersonaRepository personaRepository;
  private final RolePlayTurnRepository turnRepository;

  public RolePlaySessionService(
      RolePlaySessionRepository sessionRepository,
      RolePlayScenarioRepository scenarioRepository,
      RolePlayPersonaRepository personaRepository,
      RolePlayTurnRepository turnRepository) {
    this.sessionRepository = sessionRepository;
    this.scenarioRepository = scenarioRepository;
    this.personaRepository = personaRepository;
    this.turnRepository = turnRepository;
  }

  @Transactional
  public SessionResponse createSession(CreateSessionRequest request, UUID employeeId) {
    if ("ta-IN".equals(request.languageCode())) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "Tamil is currently unavailable for new role-play sessions.");
    }

    UUID tenantId = TenantContextHolder.getTenantId();

    RolePlayScenario scenario = scenarioRepository.findById(request.scenarioId())
        .orElseThrow(() -> new AiException("Scenario not found", HttpStatus.NOT_FOUND));
    RolePlayPersona persona = personaRepository.findById(request.personaId())
        .orElseThrow(() -> new AiException("Persona not found", HttpStatus.NOT_FOUND));

    RolePlaySession session = new RolePlaySession();
    session.setTenantId(tenantId);
    session.setEmployeeId(employeeId);
    session.setProjectId(request.projectId());
    session.setScenarioId(request.scenarioId());
    session.setPersonaId(request.personaId());
    session.setDifficulty(request.difficulty() != null ? request.difficulty() : RolePlayDifficulty.INTERMEDIATE);
    session.setLanguageCode(request.languageCode() != null ? request.languageCode() : "en-IN");
    session.setAvatarGender(request.avatarGender() != null ? request.avatarGender() : AvatarGender.MALE);
    session.setConversationStartMode(
        request.conversationStartMode() != null ? request.conversationStartMode() : ConversationStartMode.AI_STARTS);
    session.setMaximumDurationSeconds(
        request.maximumDurationSeconds() != null ? request.maximumDurationSeconds() : 1800);
    session.setStatus(RolePlayStatus.CREATED);
    session.setEvaluationStatus(EvaluationStatus.PENDING);

    sessionRepository.save(session);
    log.info("Created roleplay session {} for employee {}", session.getId(), employeeId);

    return SessionResponse.fromEntity(session, scenario.getName(), persona.getName(), List.of());
  }

  @Transactional
  public SessionResponse startSession(UUID sessionId, UUID employeeId) {
    RolePlaySession session = getOwnedSession(sessionId, employeeId);

    if (session.getStatus() != RolePlayStatus.CREATED) {
      throw new AiException("Session already started", HttpStatus.CONFLICT);
    }

    session.setStatus(RolePlayStatus.READY);
    session.setStartedAt(Instant.now());
    sessionRepository.save(session);

    return buildSessionResponse(session);
  }

  @Transactional
  public SessionResponse pauseSession(UUID sessionId, UUID employeeId) {
    RolePlaySession session = getOwnedSession(sessionId, employeeId);
    session.setStatus(RolePlayStatus.PAUSED);
    sessionRepository.save(session);
    return buildSessionResponse(session);
  }

  @Transactional
  public SessionResponse resumeSession(UUID sessionId, UUID employeeId) {
    RolePlaySession session = getOwnedSession(sessionId, employeeId);
    if (session.getStatus() != RolePlayStatus.PAUSED) {
      throw new AiException("Session is not paused", HttpStatus.CONFLICT);
    }
    session.setStatus(RolePlayStatus.LISTENING);
    sessionRepository.save(session);
    return buildSessionResponse(session);
  }

  @Transactional
  public void updateStatus(UUID sessionId, RolePlayStatus status) {
    RolePlaySession session = sessionRepository.findById(sessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    session.setStatus(status);
    sessionRepository.save(session);
  }

  @Transactional
  public SessionResponse completeSession(UUID sessionId, UUID employeeId) {
    RolePlaySession session = getOwnedSession(sessionId, employeeId);

    if (session.getStatus() == RolePlayStatus.COMPLETED) {
      return buildSessionResponse(session);
    }

    session.setStatus(RolePlayStatus.COMPLETED);
    session.setCompletedAt(Instant.now());
    sessionRepository.save(session);
    return buildSessionResponse(session);
  }

  @Transactional(readOnly = true)
  public SessionResponse getSession(UUID sessionId, UUID employeeId) {
    RolePlaySession session = getOwnedSession(sessionId, employeeId);
    return buildSessionResponse(session);
  }

  @Transactional(readOnly = true)
  public SessionResponse getSessionForTenant(UUID sessionId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    RolePlaySession session = sessionRepository.findByIdAndTenantIdAndDeletedAtIsNull(sessionId, tenantId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    return buildSessionResponse(session);
  }

  @Transactional(readOnly = true)
  public Page<SessionResponse> listMySessions(UUID employeeId, Pageable pageable) {
    return sessionRepository
        .findByEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(employeeId, pageable)
        .map(this::buildSessionResponse);
  }

  @Transactional(readOnly = true)
  public List<ScenarioResponse> listScenarios() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return scenarioRepository.findAllForTenant(tenantId)
        .stream().map(ScenarioResponse::fromEntity).toList();
  }

  @Transactional(readOnly = true)
  public List<PersonaResponse> listPersonas() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return personaRepository.findAllForTenant(tenantId)
        .stream().map(PersonaResponse::fromEntity).toList();
  }

  public RolePlaySession requireSession(UUID sessionId) {
    return sessionRepository.findById(sessionId)
        .orElseThrow(() -> new AiException("Session not found", HttpStatus.NOT_FOUND));
  }

  public RolePlayScenario requireScenario(UUID scenarioId) {
    return scenarioRepository.findById(scenarioId)
        .orElseThrow(() -> new AiException("Scenario not found", HttpStatus.NOT_FOUND));
  }

  public RolePlayPersona requirePersona(UUID personaId) {
    return personaRepository.findById(personaId)
        .orElseThrow(() -> new AiException("Persona not found", HttpStatus.NOT_FOUND));
  }

  private RolePlaySession getOwnedSession(UUID sessionId, UUID employeeId) {
    return sessionRepository.findByIdAndEmployeeIdAndDeletedAtIsNull(sessionId, employeeId)
        .orElseThrow(() -> new AiException("Session not found or access denied", HttpStatus.NOT_FOUND));
  }

  private SessionResponse buildSessionResponse(RolePlaySession session) {
    RolePlayScenario scenario = scenarioRepository.findById(session.getScenarioId()).orElse(null);
    RolePlayPersona persona = personaRepository.findById(session.getPersonaId()).orElse(null);
    List<TurnResponse> turns = turnRepository
        .findBySessionIdOrderBySequenceNumber(session.getId())
        .stream().map(TurnResponse::fromEntity).toList();

    return SessionResponse.fromEntity(
        session,
        scenario != null ? scenario.getName() : "",
        persona != null ? persona.getName() : "",
        turns);
  }
}
