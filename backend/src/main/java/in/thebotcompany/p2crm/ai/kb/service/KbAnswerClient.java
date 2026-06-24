package in.thebotcompany.p2crm.ai.kb.service;

import in.thebotcompany.p2crm.ai.kb.dto.KbAnswerResult;
import java.util.List;
import java.util.UUID;

public interface KbAnswerClient {

  KbAnswerResult generateAnswer(String query, List<ContextChunk> contextChunks);

  record ContextChunk(String chunkText, String fileName, Integer pageNumber, UUID chunkId) {}
}
