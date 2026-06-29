package in.thebotcompany.p2crm.ai.roleplay.builder.dto;

import java.util.List;
import java.util.UUID;

public record BuilderCustomiseRequest(
    UUID projectId,
    UUID scenarioId,
    UUID personaId,
    String difficulty,
    String languageCode,
    String avatarGender,
    String conversationStartMode,
    Integer durationSeconds,
    Integer targetScore,
    List<String> focusAreas) {}
