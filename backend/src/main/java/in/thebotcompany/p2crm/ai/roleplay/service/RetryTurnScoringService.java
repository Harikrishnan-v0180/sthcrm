package in.thebotcompany.p2crm.ai.roleplay.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.EvaluationCategory;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlaySession;
import in.thebotcompany.p2crm.ai.roleplay.service.WeakTurnDetectionService.WeakTurn;
import in.thebotcompany.p2crm.projects.entity.Project;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class RetryTurnScoringService {

  private static final Logger log = LoggerFactory.getLogger(RetryTurnScoringService.class);

  private final ObjectMapper objectMapper;
  private final HttpClient httpClient;

  @Value("${app.ai.openai.api-key:}")
  private String openAiApiKey;

  @Value("${app.ai.openai.coach.model:gpt-4.1-mini-2025-04-14}")
  private String coachModel;

  public RetryTurnScoringService(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(30)).build();
  }

  public record RetryScore(
      int newScore,
      int improvement,
      List<String> improvedAreas,
      List<String> remainingIssues,
      String coachFeedback
  ) {}

  public RetryScore scoreRetry(
      RolePlaySession session,
      Project project,
      WeakTurn weakTurn,
      String improvedResponse) {

    String projectKnowledge = project != null && project.getSalesKnowledge() != null
        ? project.getSalesKnowledge() : "No approved project knowledge.";

    String categoryName = weakTurn.category() != null
        ? weakTurn.category().name() : EvaluationCategory.OBJECTION_HANDLING.name();
    int maxScore = weakTurn.maximumScore() > 0 ? weakTurn.maximumScore() : 20;

    String systemPrompt = buildRetrySystemPrompt(session.getLanguageCode());
    String userContent = buildRetryUserContent(
        weakTurn, improvedResponse, projectKnowledge, categoryName, maxScore);

    RetryScore result = callOpenAiForRetry(systemPrompt, userContent, weakTurn.originalScore(), maxScore);
    if (result != null) return result;

    // Fallback: basic heuristic if LLM fails
    log.warn("[RETRY-SCORE] LLM unavailable, using heuristic for turn={}", weakTurn.turnId());
    return new RetryScore(
        weakTurn.originalScore(),
        0,
        List.of(),
        List.of("Score could not be computed — please try again."),
        "The retry could not be scored automatically. Your coach will review it."
    );
  }

  private RetryScore callOpenAiForRetry(String systemPrompt, String userContent,
      int originalScore, int maxScore) {
    if (openAiApiKey == null || openAiApiKey.isBlank()) return null;
    try {
      Map<String, Object> body = Map.of(
          "model", coachModel,
          "temperature", 0.15,
          "max_tokens", 2048,
          "response_format", Map.of("type", "json_object"),
          "messages", List.of(
              Map.of("role", "system", "content", systemPrompt),
              Map.of("role", "user", "content", userContent)));

      HttpRequest request = HttpRequest.newBuilder()
          .uri(URI.create("https://api.openai.com/v1/chat/completions"))
          .header("Content-Type", "application/json")
          .header("Authorization", "Bearer " + openAiApiKey)
          .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
          .timeout(Duration.ofSeconds(60))
          .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      if (response.statusCode() != 200) {
        log.error("[RETRY-SCORE] OpenAI HTTP {}: {}", response.statusCode(),
            response.body().length() > 200 ? response.body().substring(0, 200) : response.body());
        return null;
      }

      var root = objectMapper.readTree(response.body());
      String text = root.path("choices").get(0).path("message").path("content").asText();
      if (text == null || text.isBlank()) return null;

      text = text.trim();
      if (text.startsWith("```json")) text = text.substring(7);
      if (text.startsWith("```")) text = text.substring(3);
      if (text.endsWith("```")) text = text.substring(0, text.length() - 3);
      text = text.trim();

      var node = objectMapper.readTree(text);
      int newScore = Math.max(0, Math.min(maxScore, node.path("newScore").asInt(originalScore)));
      int improvement = newScore - originalScore;

      List<String> improved = new ArrayList<>();
      var impArr = node.path("improvedAreas");
      if (impArr.isArray()) {
        for (var item : impArr) improved.add(item.asText());
      }

      List<String> remaining = new ArrayList<>();
      var remArr = node.path("remainingIssues");
      if (remArr.isArray()) {
        for (var item : remArr) remaining.add(item.asText());
      }

      String feedback = node.path("coachFeedback").asText("Good effort. Keep practising.");

      return new RetryScore(newScore, improvement, improved, remaining, feedback);

    } catch (Exception ex) {
      log.error("[RETRY-SCORE] Error: {}", ex.getMessage(), ex);
      return null;
    }
  }

  private String buildRetrySystemPrompt(String languageCode) {
    String langName = switch (languageCode != null ? languageCode : "en-IN") {
      case "hi-IN" -> "Hindi";
      case "te-IN" -> "Telugu";
      case "ta-IN" -> "Tamil";
      default -> "English";
    };
    return String.format("""
        You are an AI evaluator scoring a single retry response in a real-estate sales training.
        Score ONLY the improved response provided. Be fair and evidence-based.
        Use the original score as a baseline — reward genuine improvement.
        Do not award full marks for a mediocre response.
        All text in %s (%s).
        Return valid JSON only:
        {
          "newScore": <integer 0 to maxScore>,
          "improvedAreas": ["what improved in English bullet point"],
          "remainingIssues": ["what still needs work"],
          "coachFeedback": "1-2 sentence encouraging coaching message"
        }
        """, langName, languageCode != null ? languageCode : "en-IN");
  }

  private String buildRetryUserContent(
      WeakTurn weakTurn, String improvedResponse,
      String projectKnowledge, String categoryName, int maxScore) {
    return String.format("""
        CATEGORY BEING SCORED: %s (max %d points)

        ORIGINAL EMPLOYEE RESPONSE (scored %d/%d):
        Customer asked: %s
        Employee said: %s

        ISSUES IN ORIGINAL RESPONSE:
        %s

        APPROVED PROJECT KNOWLEDGE:
        %s

        EMPLOYEE'S IMPROVED RESPONSE TO SCORE:
        %s

        Score the improved response from 0 to %d. Be accurate and fair.
        """,
        categoryName, maxScore,
        weakTurn.originalScore(), maxScore,
        weakTurn.customerQuestion(),
        weakTurn.employeeResponse(),
        String.join("\n", weakTurn.issues().stream().map(i -> "- " + i).toList()),
        projectKnowledge,
        improvedResponse,
        maxScore);
  }
}
