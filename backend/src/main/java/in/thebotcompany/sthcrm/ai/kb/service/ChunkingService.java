package in.thebotcompany.sthcrm.ai.kb.service;

import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class ChunkingService {

  private final int chunkSizeChars;
  private final int chunkOverlapChars;

  public ChunkingService(
      @Value("${app.ai.kb.chunk-size-chars:2000}") int chunkSizeChars,
      @Value("${app.ai.kb.chunk-overlap-chars:200}") int chunkOverlapChars) {
    this.chunkSizeChars = chunkSizeChars;
    this.chunkOverlapChars = chunkOverlapChars;
  }

  public List<TextChunk> chunk(List<String> pages) {
    List<TextChunk> chunks = new ArrayList<>();
    int chunkIndex = 0;

    for (int pageNum = 0; pageNum < pages.size(); pageNum++) {
      String pageText = pages.get(pageNum).trim();
      if (pageText.isEmpty()) {
        continue;
      }

      int offset = 0;
      while (offset < pageText.length()) {
        int end = Math.min(offset + chunkSizeChars, pageText.length());
        String chunkText = pageText.substring(offset, end).trim();

        if (!chunkText.isEmpty()) {
          int tokenEstimate = chunkText.length() / 4;
          chunks.add(new TextChunk(chunkText, pageNum + 1, tokenEstimate, chunkIndex));
          chunkIndex++;
        }

        if (end >= pageText.length()) {
          break;
        }

        offset = end - chunkOverlapChars;
      }
    }

    return chunks;
  }

  public record TextChunk(String text, int pageNumber, int tokenCountEstimate, int chunkIndex) {}
}
