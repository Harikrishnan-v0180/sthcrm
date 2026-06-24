package in.thebotcompany.p2crm.ai.transcription.service;

import in.thebotcompany.p2crm.ai.transcription.dto.SttResult;
import in.thebotcompany.p2crm.ai.transcription.entity.SttProvider;

public interface SttProviderClient {

  SttResult transcribe(String recordingUrl, Integer durationSeconds);

  SttProvider getProvider();
}
