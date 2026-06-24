package in.thebotcompany.p2crm.ai.kb.dto;

import java.util.List;

public record KbAnswerResult(String answer, List<SourceCitation> citations) {

  public record SourceCitation(String documentName, Integer pageNumber, String snippetText) {}
}
