package in.thebotcompany.p2crm.ai.analysis.service;

import in.thebotcompany.p2crm.ai.analysis.dto.LlmAnalysisResult;
import in.thebotcompany.p2crm.ai.analysis.entity.LlmProvider;

public interface LlmProviderClient {

  LlmAnalysisResult analyzeTranscript(String transcriptText, String languageDetected);

  LlmProvider getProvider();
}
