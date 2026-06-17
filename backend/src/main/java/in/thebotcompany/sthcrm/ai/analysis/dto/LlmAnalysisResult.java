package in.thebotcompany.sthcrm.ai.analysis.dto;

import in.thebotcompany.sthcrm.ai.analysis.entity.CustomerIntent;
import java.util.List;

public record LlmAnalysisResult(
    String summaryText,
    CustomerIntent customerIntent,
    List<String> keyQuestions,
    List<String> keyObjections,
    List<String> agreedNextSteps,
    String suggestedDisposition,
    String suggestedNextAction,
    Integer qualityScore,
    String qualityBreakdownJson,
    String model,
    Integer costPaise) {}
