package in.thebotcompany.sthcrm.ai.analysis.service;

import in.thebotcompany.sthcrm.ai.analysis.dto.LlmAnalysisResult;
import in.thebotcompany.sthcrm.ai.analysis.entity.LlmProvider;

public interface LlmProviderClient {

  LlmAnalysisResult analyzeTranscript(String transcriptText, String languageDetected);

  LlmProvider getProvider();
}
