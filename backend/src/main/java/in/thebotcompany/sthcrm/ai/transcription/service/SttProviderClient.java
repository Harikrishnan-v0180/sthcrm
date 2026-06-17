package in.thebotcompany.sthcrm.ai.transcription.service;

import in.thebotcompany.sthcrm.ai.transcription.dto.SttResult;
import in.thebotcompany.sthcrm.ai.transcription.entity.SttProvider;

public interface SttProviderClient {

  SttResult transcribe(String recordingUrl, Integer durationSeconds);

  SttProvider getProvider();
}
