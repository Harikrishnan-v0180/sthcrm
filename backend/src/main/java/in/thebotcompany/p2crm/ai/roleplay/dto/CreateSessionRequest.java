package in.thebotcompany.p2crm.ai.roleplay.dto;

import in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.p2crm.ai.roleplay.entity.ConversationStartMode;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayDifficulty;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CreateSessionRequest(
    @NotNull UUID projectId,
    @NotNull UUID scenarioId,
    @NotNull UUID personaId,
    RolePlayDifficulty difficulty,
    String languageCode,
    AvatarGender avatarGender,
    ConversationStartMode conversationStartMode,
    Integer maximumDurationSeconds) {}
