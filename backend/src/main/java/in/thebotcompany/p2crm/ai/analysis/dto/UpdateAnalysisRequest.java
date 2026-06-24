package in.thebotcompany.p2crm.ai.analysis.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;

public record UpdateAnalysisRequest(
    @NotBlank String summaryText,
    String customerIntent,
    List<String> keyObjections,
    List<String> agreedNextSteps,
    String suggestedDisposition,
    String suggestedNextAction) {}
