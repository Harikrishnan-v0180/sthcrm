package in.thebotcompany.sthcrm.ai.roleplay.dto;

import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.roleplay.entity.ConversationStartMode;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayDifficulty;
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
