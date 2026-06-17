package in.thebotcompany.sthcrm.ai.kb.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record KbQueryRequest(@NotNull UUID projectId, @NotBlank String query) {}
