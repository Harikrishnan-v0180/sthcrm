package in.thebotcompany.sthcrm.ai.kb.service;

import in.thebotcompany.sthcrm.ai.kb.dto.KbAnswerResult;
import java.util.List;
import java.util.UUID;

public interface KbAnswerClient {

  KbAnswerResult generateAnswer(String query, List<ContextChunk> contextChunks);

  record ContextChunk(String chunkText, String fileName, Integer pageNumber, UUID chunkId) {}
}
