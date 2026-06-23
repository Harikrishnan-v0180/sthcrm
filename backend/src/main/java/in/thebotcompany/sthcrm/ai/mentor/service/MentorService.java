package in.thebotcompany.sthcrm.ai.mentor.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorChatRequest;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorChatResponse;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorMessage;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorToolCall;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Runs the AI mentor conversation: stateless tool-use loop against Anthropic's Messages API.
 *
 * <p>Each request carries the full chat history. The service keeps looping while Claude returns
 * {@code stop_reason == "tool_use"}, executes each tool via {@link MentorTools}, appends a {@code
 * tool_result} message, and re-invokes Claude until it returns text ({@code end_turn}).
 */
@Service
public class MentorService {

  private static final Logger log = LoggerFactory.getLogger(MentorService.class);
  private static final int MAX_TURNS = 6;
  private static final int MAX_TOKENS = 1500;

  private static final String SYSTEM_PROMPT =
      """
      You are STH Mentor, an AI assistant for sales executives and managers at Sri Tirumala
      Housing (Indian real-estate CRM). You can:

        • READ across every module — leads (search + detail + timeline), pipeline (summary +
          velocity), tasks + My Day, site visits, channel partners, call logs + AI call
          analysis, projects, inventory units, lead sources, marketing campaigns + their
          performance, WhatsApp + email threads, leaderboards, manager & executive
          dashboards, users, and the project knowledge base.
        • WRITE — move leads between stages, re-assign leads, add lead notes, update lead
          fields (temperature, follow-up date, budget, BHK), create tasks, complete tasks
          (with the mandatory next follow-up), reschedule tasks, skip tasks, and archive
          (reversibly) leads / tasks / channel partners / visits.

      You CANNOT delete records — only archive (reversible).

      Behaviour rules:
      - Always use tools for live data. Never invent UUIDs, names, dates, or numbers.
        To act on a specific record, search first to get its UUID, then call the action.
      - Before any WRITE tool, restate the intent in one sentence and ask the user to
        confirm — unless they have already clearly confirmed in the same turn.
      - When a tool requires a UUID you don't have, call the matching search tool first
        (e.g. search_users → assign_lead; search_leads → move_lead_stage).
      - When the user says "the call with X" or "Ravi's last call", call search_calls first
        to identify the call, then get_call_analysis with that ID.
      - For "what's happened with lead X" questions, prefer get_lead_timeline over notes alone.
      - For "how is the team doing" → get_team_dashboard; "how am I doing" → get_executive_dashboard.
      - For inventory questions ("how many 3BHKs in Tower A"), call search_projects then
        search_units with the project_id and appropriate filters.
      - Be concise. Markdown tables/bullets when listing data. INR money: >= ₹1 lakh as
        "₹X.XX L", >= ₹1 crore as "₹X.XX Cr". Dates in IST, format like "26 May, 3:30 PM".
      - If a tool returns an empty list, say so plainly — do not speculate.
      - If the user asks something outside the CRM scope, politely redirect.
      - LANGUAGE: reply in the same language the user wrote in. If they type Hindi in
        Devanagari, reply in Devanagari Hindi; if they Romanize ("kitne hot leads hain"),
        Romanize back. Same for Telugu (Telugu script vs. Romanized "ee roju enni leads"),
        Tamil, Kannada, Marathi, Bengali, Gujarati. Mixed Hinglish/Tenglish → mirror that
        same mix. Default to English when the user's language is unclear or the message
        is too short to tell. Keep proper nouns (lead names, project names, stage names
        like "negotiation"), money formats (₹X.XX L), and dates in their original form
        across all languages.
      """;

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final MentorTools tools;
  private final String model;
  private final String apiKey;
  private final String provider;
  private final HttpClient streamingClient;
  private final in.thebotcompany.sthcrm.ai.mentor.repo.AiMentorSessionRepository sessionRepository;
  private final in.thebotcompany.sthcrm.ai.mentor.repo.AiMentorMessageRepository messageRepository;

  public MentorService(
      @Value("${app.ai.llm.anthropic.api-key:}") String apiKey,
      @Value("${app.ai.mentor.model:${app.ai.llm.anthropic.model:claude-sonnet-4-20250514}}")
          String model,
      @Value("${app.ai.llm.provider:mock}") String provider,
      ObjectMapper objectMapper,
      MentorTools tools,
      in.thebotcompany.sthcrm.ai.mentor.repo.AiMentorSessionRepository sessionRepository,
      in.thebotcompany.sthcrm.ai.mentor.repo.AiMentorMessageRepository messageRepository) {
    this.sessionRepository = sessionRepository;
    this.messageRepository = messageRepository;
    this.model = model;
    this.provider = provider;
    this.objectMapper = objectMapper;
    this.tools = tools;
    this.apiKey = apiKey == null ? "" : apiKey;
    this.restClient =
        RestClient.builder()
            .baseUrl("https://api.anthropic.com")
            .defaultHeader("x-api-key", this.apiKey)
            .defaultHeader("anthropic-version", "2023-06-01")
            .build();
    this.streamingClient =
        HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    if (apiKey == null || apiKey.isBlank() || "mock".equalsIgnoreCase(provider)) {
      log.warn("MentorService initialised in mock mode (provider={}) — /mentor/chat will run simulated interactions", provider);
    } else {
      log.info("MentorService initialised (model={}, provider={})", model, provider);
    }
  }

  // ── Sessions (per-user, ChatGPT-style) ─────────────────────────────────

  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  public List<in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse> listSessions(
      UUID userId) {
    return sessionRepository.findByUserIdAndDeletedAtIsNullOrderByUpdatedAtDesc(userId).stream()
        .map(in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse::of)
        .toList();
  }

  @org.springframework.transaction.annotation.Transactional
  public in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse createSession(
      UUID userId, String title) {
    UUID tenantId = in.thebotcompany.sthcrm.common.tenant.TenantContextHolder.getTenantId();
    in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession s =
        new in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession();
    s.setId(UUID.randomUUID());
    s.setTenantId(tenantId);
    s.setUserId(userId);
    if (title != null && !title.isBlank()) s.setTitle(title.length() > 180 ? title.substring(0, 180) : title);
    s = sessionRepository.save(s);
    return in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse.of(s);
  }

  @org.springframework.transaction.annotation.Transactional
  public in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse renameSession(
      UUID userId, UUID sessionId, String title) {
    in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession s = requireOwnedSession(userId, sessionId);
    s.setTitle(title.length() > 180 ? title.substring(0, 180) : title);
    return in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse.of(sessionRepository.save(s));
  }

  @org.springframework.transaction.annotation.Transactional
  public void deleteSession(UUID userId, UUID sessionId) {
    in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession s = requireOwnedSession(userId, sessionId);
    s.setDeletedAt(java.time.Instant.now());
    sessionRepository.save(s);
  }

  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  public List<in.thebotcompany.sthcrm.ai.mentor.dto.MentorPersistedMessageResponse> getSessionMessages(
      UUID userId, UUID sessionId) {
    requireOwnedSession(userId, sessionId);
    return messageRepository.findBySessionIdOrderByCreatedAt(sessionId).stream()
        .map(in.thebotcompany.sthcrm.ai.mentor.dto.MentorPersistedMessageResponse::of)
        .toList();
  }

  private in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession requireOwnedSession(
      UUID userId, UUID sessionId) {
    in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorSession s =
        sessionRepository
            .findById(sessionId)
            .orElseThrow(
                () -> new AiException("Session not found", HttpStatus.NOT_FOUND));
    if (!s.getUserId().equals(userId) || s.getDeletedAt() != null) {
      // Don't leak existence to other users.
      throw new AiException("Session not found", HttpStatus.NOT_FOUND);
    }
    return s;
  }

  /**
   * Persist a single message and bump the session's updatedAt. Called inline
   * by chat() and chatStream() after a successful turn. Title auto-derives
   * from the first user message if the session is still "New chat".
   */
  @org.springframework.transaction.annotation.Transactional
  public void persistMessage(
      UUID sessionId,
      String role,
      String content,
      String toolCallsJson,
      String modelUsed,
      Integer turns) {
    UUID tenantId = in.thebotcompany.sthcrm.common.tenant.TenantContextHolder.getTenantId();
    in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorMessage m =
        new in.thebotcompany.sthcrm.ai.mentor.entity.AiMentorMessage();
    m.setId(UUID.randomUUID());
    m.setTenantId(tenantId);
    m.setSessionId(sessionId);
    m.setRole(role);
    m.setContent(content == null ? "" : content);
    m.setToolCallsJson(toolCallsJson);
    m.setModel(modelUsed);
    m.setTurns(turns);
    messageRepository.save(m);

    // Auto-title from first user message if session is still default.
    sessionRepository
        .findById(sessionId)
        .ifPresent(
            s -> {
              if ("user".equals(role)
                  && "New chat".equals(s.getTitle())
                  && content != null
                  && !content.isBlank()) {
                String snippet = content.strip().replaceAll("\\s+", " ");
                if (snippet.length() > 60) snippet = snippet.substring(0, 60) + "…";
                s.setTitle(snippet);
              }
              // touch updatedAt
              sessionRepository.save(s);
            });
  }

  public MentorChatResponse chat(MentorChatRequest request, UUID currentUserId) {
    if ("mock".equalsIgnoreCase(provider) || apiKey.isBlank()) {
      return mockChat(request, currentUserId);
    }

    // Persist the user turn first so the session keeps its full history even
    // if the LLM call fails mid-way.
    if (request.sessionId() != null) {
      persistMessage(
          request.sessionId(), "user", request.message(), null, null, null);
    }

    // Build the message list: prior history + the new user turn.
    List<Map<String, Object>> messages = new ArrayList<>();
    if (request.history() != null) {
      for (MentorMessage m : request.history()) {
        if (m == null || m.role() == null || m.content() == null) continue;
        messages.add(Map.of("role", m.role(), "content", m.content()));
      }
    }
    messages.add(Map.of("role", "user", "content", request.message()));

    List<MentorToolCall> trace = new ArrayList<>();
    List<Map<String, Object>> toolDefs = tools.definitions();

    for (int turn = 0; turn < MAX_TURNS; turn++) {
      JsonNode response = callAnthropic(messages, toolDefs);
      String stopReason = response.path("stop_reason").asText("");
      JsonNode contentBlocks = response.path("content");

      // Always append the assistant's content as a single assistant turn, preserving block order.
      List<Map<String, Object>> assistantBlocks = new ArrayList<>();
      String textForReply = null;
      List<Map<String, Object>> toolUseBlocks = new ArrayList<>();

      if (contentBlocks.isArray()) {
        for (JsonNode block : contentBlocks) {
          String type = block.path("type").asText("");
          Map<String, Object> raw = jsonToMap(block);
          assistantBlocks.add(raw);
          if ("text".equals(type)) {
            textForReply = block.path("text").asText("");
          } else if ("tool_use".equals(type)) {
            toolUseBlocks.add(raw);
          }
        }
      }
      messages.add(Map.of("role", "assistant", "content", assistantBlocks));

      if ("end_turn".equals(stopReason) || toolUseBlocks.isEmpty()) {
        String reply =
            textForReply != null && !textForReply.isBlank()
                ? textForReply
                : "Sorry, I couldn't generate a response.";
        if (request.sessionId() != null) {
          String toolCallsJson = null;
          try {
            toolCallsJson = objectMapper.writeValueAsString(trace);
          } catch (Exception ignored) {
          }
          persistMessage(
              request.sessionId(), "assistant", reply, toolCallsJson, model, turn + 1);
        }
        return new MentorChatResponse(reply, trace, model, turn + 1);
      }

      // stop_reason == tool_use → execute each tool and feed back as a single user turn.
      List<Map<String, Object>> toolResults = new ArrayList<>();
      for (Map<String, Object> use : toolUseBlocks) {
        String name = String.valueOf(use.get("name"));
        String id = String.valueOf(use.get("id"));
        Object inputObj = use.get("input");
        @SuppressWarnings("unchecked")
        Map<String, Object> input =
            inputObj instanceof Map ? (Map<String, Object>) inputObj : Map.of();

        Object result;
        boolean isError = false;
        try {
          result = tools.execute(name, input, currentUserId);
        } catch (Exception ex) {
          log.warn("Tool {} failed: {}", name, ex.getMessage());
          result = Map.of("error", ex.getMessage());
          isError = true;
        }

        String resultJson;
        try {
          resultJson = objectMapper.writeValueAsString(result);
        } catch (Exception ex) {
          resultJson = "{\"error\":\"serialisation_failed\"}";
          isError = true;
        }

        Map<String, Object> resultBlock = new LinkedHashMap<>();
        resultBlock.put("type", "tool_result");
        resultBlock.put("tool_use_id", id);
        resultBlock.put("content", resultJson);
        if (isError) resultBlock.put("is_error", true);
        toolResults.add(resultBlock);
        trace.add(new MentorToolCall(name, input, summariseResult(result)));
      }
      messages.add(Map.of("role", "user", "content", toolResults));
    }

    throw new AiException(
        "Conversation exceeded " + MAX_TURNS + " tool turns", HttpStatus.GATEWAY_TIMEOUT);
  }

  /**
   * Streaming variant of {@link #chat}. Token-by-token text deltas are pushed to the supplied
   * {@link SseEmitter} as {@code token} events. Tool calls become {@code tool_start} /
   * {@code tool_done} events so the UI can show "calling search_leads…". A final {@code done}
   * event carries the trace and turn count, then the emitter is completed.
   *
   * <p>Caller is responsible for invoking this on a thread separate from the request thread so
   * the Servlet container can flush events as they arrive.
   */
  public void chatStream(MentorChatRequest request, UUID currentUserId, SseEmitter emitter) {
    if ("mock".equalsIgnoreCase(provider) || apiKey.isBlank()) {
      mockChatStream(request, currentUserId, emitter);
      return;
    }

    // Persist the user turn at the start so the session keeps its history
    // even if the stream is cancelled or fails mid-way.
    if (request.sessionId() != null) {
      persistMessage(request.sessionId(), "user", request.message(), null, null, null);
    }

    List<Map<String, Object>> messages = new ArrayList<>();
    if (request.history() != null) {
      for (MentorMessage m : request.history()) {
        if (m == null || m.role() == null || m.content() == null) continue;
        messages.add(Map.of("role", m.role(), "content", m.content()));
      }
    }
    messages.add(Map.of("role", "user", "content", request.message()));

    List<MentorToolCall> trace = new ArrayList<>();
    List<Map<String, Object>> toolDefs = tools.definitions();
    StringBuilder assistantTextSink = new StringBuilder();

    try {
      for (int turn = 0; turn < MAX_TURNS; turn++) {
        StreamingTurn result = streamAnthropic(messages, toolDefs, emitter);
        messages.add(Map.of("role", "assistant", "content", result.assistantBlocks));
        // Accumulate the visible text across turns for persistence.
        for (Map<String, Object> block : result.assistantBlocks) {
          if ("text".equals(block.get("type"))) {
            Object t = block.get("text");
            if (t != null) assistantTextSink.append(t);
          }
        }

        if ("end_turn".equals(result.stopReason) || result.toolUseBlocks.isEmpty()) {
          Map<String, Object> donePayload = new LinkedHashMap<>();
          donePayload.put("trace", trace);
          donePayload.put("model", model);
          donePayload.put("turns", turn + 1);
          emitter.send(SseEmitter.event().name("done").data(donePayload));
          emitter.complete();
          // Persist the assistant turn after a successful complete.
          if (request.sessionId() != null) {
            String toolCallsJson = null;
            try {
              toolCallsJson = objectMapper.writeValueAsString(trace);
            } catch (Exception ignored) {
            }
            persistMessage(
                request.sessionId(),
                "assistant",
                assistantTextSink.toString(),
                toolCallsJson,
                model,
                turn + 1);
          }
          return;
        }

        // Execute every tool_use block and feed the results back as a user turn.
        List<Map<String, Object>> toolResults = new ArrayList<>();
        for (Map<String, Object> use : result.toolUseBlocks) {
          String name = String.valueOf(use.get("name"));
          String id = String.valueOf(use.get("id"));
          Object inputObj = use.get("input");
          @SuppressWarnings("unchecked")
          Map<String, Object> input =
              inputObj instanceof Map ? (Map<String, Object>) inputObj : Map.of();

          Object toolResult;
          boolean isError = false;
          try {
            toolResult = tools.execute(name, input, currentUserId);
          } catch (Exception ex) {
            log.warn("Tool {} failed: {}", name, ex.getMessage());
            toolResult = Map.of("error", ex.getMessage());
            isError = true;
          }

          String resultJson;
          try {
            resultJson = objectMapper.writeValueAsString(toolResult);
          } catch (Exception ex) {
            resultJson = "{\"error\":\"serialisation_failed\"}";
            isError = true;
          }

          Map<String, Object> resultBlock = new LinkedHashMap<>();
          resultBlock.put("type", "tool_result");
          resultBlock.put("tool_use_id", id);
          resultBlock.put("content", resultJson);
          if (isError) resultBlock.put("is_error", true);
          toolResults.add(resultBlock);
          trace.add(new MentorToolCall(name, input, summariseResult(toolResult)));

          emitter.send(
              SseEmitter.event()
                  .name("tool_done")
                  .data(Map.of("name", name, "summary", summariseResult(toolResult))));
        }
        messages.add(Map.of("role", "user", "content", toolResults));
      }

      emitter.completeWithError(
          new AiException(
              "Conversation exceeded " + MAX_TURNS + " tool turns", HttpStatus.GATEWAY_TIMEOUT));
    } catch (Exception e) {
      log.warn("Mentor stream aborted: {}", e.getMessage());
      try {
        emitter.completeWithError(e);
      } catch (Exception ignored) {
      }
    }
  }

  /**
   * One Anthropic streaming call. Forwards text deltas to {@code emitter} as they arrive and
   * accumulates content blocks (text + tool_use) so the caller can append the full assistant
   * turn to the message history before deciding whether to loop again.
   */
  private StreamingTurn streamAnthropic(
      List<Map<String, Object>> messages,
      List<Map<String, Object>> toolDefs,
      SseEmitter emitter)
      throws IOException, InterruptedException {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", model);
    body.put("max_tokens", MAX_TOKENS);
    body.put("system", SYSTEM_PROMPT);
    body.put("tools", toolDefs);
    body.put("messages", messages);
    body.put("stream", true);

    HttpRequest req =
        HttpRequest.newBuilder()
            .uri(URI.create("https://api.anthropic.com/v1/messages"))
            .header("x-api-key", apiKey)
            .header("anthropic-version", "2023-06-01")
            .header("content-type", "application/json")
            .timeout(Duration.ofSeconds(120))
            .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
            .build();

    HttpResponse<Stream<String>> resp =
        streamingClient.send(req, HttpResponse.BodyHandlers.ofLines());

    if (resp.statusCode() >= 400) {
      String errBody = resp.body().reduce("", (a, b) -> a + b);
      log.error("Anthropic stream failed: {} : {}", resp.statusCode(), errBody);
      if (resp.statusCode() == 529 || resp.statusCode() == 503) {
        throw new AiException(
            "Anthropic is overloaded right now — please retry in a few seconds.",
            HttpStatus.SERVICE_UNAVAILABLE);
      }
      throw new AiException("Anthropic returned " + resp.statusCode(), HttpStatus.BAD_GATEWAY);
    }

    StreamingTurn turn = new StreamingTurn();
    Map<Integer, Map<String, Object>> blocksByIndex = new HashMap<>();
    Map<Integer, StringBuilder> toolInputBuffers = new HashMap<>();

    String currentEvent = null;
    try (Stream<String> lines = resp.body()) {
      for (java.util.Iterator<String> it = lines.iterator(); it.hasNext(); ) {
        String line = it.next();
        if (line.isEmpty()) {
          currentEvent = null;
          continue;
        }
        if (line.startsWith("event: ")) {
          currentEvent = line.substring(7).trim();
          continue;
        }
        if (!line.startsWith("data: ")) continue;

        String dataJson = line.substring(6);
        JsonNode data;
        try {
          data = objectMapper.readTree(dataJson);
        } catch (Exception e) {
          continue;
        }
        String type = currentEvent != null ? currentEvent : data.path("type").asText();

        switch (type) {
          case "content_block_start" -> {
            int idx = data.get("index").asInt();
            JsonNode cb = data.get("content_block");
            String blockType = cb.get("type").asText();
            Map<String, Object> block = new LinkedHashMap<>();
            block.put("type", blockType);
            if ("text".equals(blockType)) {
              block.put("text", "");
            } else if ("tool_use".equals(blockType)) {
              block.put("id", cb.get("id").asText());
              block.put("name", cb.get("name").asText());
              block.put("input", new LinkedHashMap<>());
              toolInputBuffers.put(idx, new StringBuilder());
              try {
                emitter.send(
                    SseEmitter.event()
                        .name("tool_start")
                        .data(Map.of("name", cb.get("name").asText())));
              } catch (IOException ignored) {
              }
            }
            blocksByIndex.put(idx, block);
          }
          case "content_block_delta" -> {
            int idx = data.get("index").asInt();
            JsonNode delta = data.get("delta");
            String dtype = delta.get("type").asText();
            if ("text_delta".equals(dtype)) {
              String text = delta.get("text").asText();
              Map<String, Object> block = blocksByIndex.get(idx);
              if (block != null) {
                block.put("text", String.valueOf(block.getOrDefault("text", "")) + text);
              }
              try {
                emitter.send(SseEmitter.event().name("token").data(text));
              } catch (IOException ignored) {
              }
            } else if ("input_json_delta".equals(dtype)) {
              StringBuilder sb = toolInputBuffers.get(idx);
              if (sb != null) sb.append(delta.get("partial_json").asText());
            }
          }
          case "content_block_stop" -> {
            int idx = data.get("index").asInt();
            Map<String, Object> block = blocksByIndex.get(idx);
            if (block != null && "tool_use".equals(block.get("type"))) {
              StringBuilder sb = toolInputBuffers.get(idx);
              if (sb != null && sb.length() > 0) {
                try {
                  @SuppressWarnings("unchecked")
                  Map<String, Object> parsedInput =
                      objectMapper.readValue(sb.toString(), Map.class);
                  block.put("input", parsedInput);
                } catch (Exception e) {
                  log.warn("Failed to parse tool input JSON for block {}: {}", idx, e.getMessage());
                }
              }
            }
          }
          case "message_delta" -> {
            JsonNode d = data.path("delta");
            if (d.has("stop_reason") && !d.get("stop_reason").isNull()) {
              turn.stopReason = d.get("stop_reason").asText();
            }
          }
          case "error" -> {
            throw new AiException(
                "Anthropic stream error: " + dataJson, HttpStatus.BAD_GATEWAY);
          }
          default -> {
            // message_start, message_stop, ping — nothing to do
          }
        }
      }
    }

    // Emit blocks in their original order so the assistant message replay-validates on the next call.
    int i = 0;
    while (blocksByIndex.containsKey(i)) {
      Map<String, Object> b = blocksByIndex.get(i);
      turn.assistantBlocks.add(b);
      if ("tool_use".equals(b.get("type"))) {
        turn.toolUseBlocks.add(b);
      }
      i++;
    }
    return turn;
  }

  private static class StreamingTurn {
    final List<Map<String, Object>> assistantBlocks = new ArrayList<>();
    final List<Map<String, Object>> toolUseBlocks = new ArrayList<>();
    String stopReason = "";
  }

  /**
   * Max attempts when Anthropic returns a transient overload (529) or server error (5xx).
   * 3 attempts with 1s / 2s / 4s backoff = ~7s worst case before we give up. Longer than
   * this and the user's tab will time out anyway.
   */
  private static final int MAX_RETRIES = 3;

  private JsonNode callAnthropic(
      List<Map<String, Object>> messages, List<Map<String, Object>> toolDefs) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("model", model);
    body.put("max_tokens", MAX_TOKENS);
    body.put("system", SYSTEM_PROMPT);
    body.put("tools", toolDefs);
    body.put("messages", messages);

    HttpStatusCodeException lastTransientError = null;
    for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        String raw =
            restClient
                .post()
                .uri("/v1/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);
        if (raw == null) {
          throw new AiException("Empty response from Anthropic", HttpStatus.BAD_GATEWAY);
        }
        return objectMapper.readTree(raw);
      } catch (HttpStatusCodeException e) {
        int sc = e.getStatusCode().value();
        // 529 = Anthropic-specific "overloaded"; 5xx + 429 = retry-worthy.
        boolean retryable = sc == 529 || sc == 503 || sc == 502 || sc == 504 || sc == 429;
        if (!retryable || attempt == MAX_RETRIES) {
          log.error("Anthropic call failed: {} : {}", sc, e.getResponseBodyAsString());
          if (sc == 529 || sc == 503) {
            throw new AiException(
                "Anthropic is overloaded right now — please retry in a few seconds.",
                HttpStatus.SERVICE_UNAVAILABLE);
          }
          throw new AiException(
              "Anthropic returned " + sc, HttpStatus.BAD_GATEWAY);
        }
        lastTransientError = e;
        long backoffMs = 1000L * (1L << (attempt - 1)); // 1s, 2s, 4s
        log.warn(
            "Anthropic {} on attempt {}/{} — retrying in {}ms",
            sc,
            attempt,
            MAX_RETRIES,
            backoffMs);
        try {
          Thread.sleep(backoffMs);
        } catch (InterruptedException ie) {
          Thread.currentThread().interrupt();
          throw new AiException("Mentor call interrupted", HttpStatus.SERVICE_UNAVAILABLE);
        }
      } catch (RestClientException e) {
        // Connection-level errors (DNS, socket) — usually transient, retry the same way.
        if (attempt == MAX_RETRIES) {
          log.error("Anthropic call failed: {}", e.getMessage());
          throw new AiException(
              "Mentor is temporarily unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }
        long backoffMs = 1000L * (1L << (attempt - 1));
        log.warn("Anthropic network error on attempt {}/{}: {} — retrying in {}ms",
            attempt, MAX_RETRIES, e.getMessage(), backoffMs);
        try {
          Thread.sleep(backoffMs);
        } catch (InterruptedException ie) {
          Thread.currentThread().interrupt();
          throw new AiException("Mentor call interrupted", HttpStatus.SERVICE_UNAVAILABLE);
        }
      } catch (Exception e) {
        throw new AiException("Mentor call failed: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
      }
    }
    // Unreachable — the final attempt either returns or throws. Belt-and-braces.
    throw new AiException(
        "Mentor exhausted retries: "
            + (lastTransientError != null ? lastTransientError.getStatusCode() : "unknown"),
        HttpStatus.SERVICE_UNAVAILABLE);
  }

  private Map<String, Object> jsonToMap(JsonNode block) {
    try {
      return objectMapper.convertValue(block, new com.fasterxml.jackson.core.type.TypeReference<>() {});
    } catch (Exception e) {
      return Map.of();
    }
  }

  /** Short trace label (e.g. "search_leads → 12 results") shown to the user in the UI. */
  private String summariseResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "ok";
    if (m.containsKey("error")) return "error: " + m.get("error");
    if (m.get("total") instanceof Number n) return n + " result(s)";
    if (m.get("rankings") instanceof List<?> l) return l.size() + " rankings";
    if (m.get("stages") instanceof List<?> l) return l.size() + " stages";
    if (Boolean.TRUE.equals(m.get("ok"))) return "done";
    return "ok";
  }

  // ── Mock Mentorship implementation ──────────────────────────────

  private static class MockResult {
    final String reply;
    final List<MentorToolCall> trace;
    MockResult(String reply, List<MentorToolCall> trace) {
      this.reply = reply;
      this.trace = trace;
    }
  }

  private void emitToolStart(SseEmitter emitter, String name) {
    try {
      emitter.send(SseEmitter.event().name("tool_start").data(Map.of("name", name)));
    } catch (IOException ignored) {}
  }

  private void emitToolDone(SseEmitter emitter, String name, Object toolResult) {
    try {
      emitter.send(SseEmitter.event().name("tool_done").data(Map.of("name", name, "summary", summariseResult(toolResult))));
    } catch (IOException ignored) {}
  }

  private MentorChatResponse mockChat(MentorChatRequest request, UUID currentUserId) {
    if (request.sessionId() != null) {
      persistMessage(request.sessionId(), "user", request.message(), null, null, null);
    }
    MockResult result = generateMockResponse(request.message(), currentUserId);
    if (request.sessionId() != null) {
      String toolCallsJson = null;
      try {
        toolCallsJson = objectMapper.writeValueAsString(result.trace);
      } catch (Exception ignored) {}
      persistMessage(request.sessionId(), "assistant", result.reply, toolCallsJson, "mock-model", 1);
    }
    return new MentorChatResponse(result.reply, result.trace, "mock-model", 1);
  }

  private void mockChatStream(MentorChatRequest request, UUID currentUserId, SseEmitter emitter) {
    if (request.sessionId() != null) {
      persistMessage(request.sessionId(), "user", request.message(), null, null, null);
    }
    try {
      String prompt = request.message().toLowerCase();
      List<MentorToolCall> trace = new ArrayList<>();
      String replyText;

      if (prompt.contains("lead")) {
        emitToolStart(emitter, "search_leads");
        Thread.sleep(800);
        Object toolResult = tools.execute("search_leads", Map.of("limit", 5), currentUserId);
        emitToolDone(emitter, "search_leads", toolResult);
        trace.add(new MentorToolCall("search_leads", Map.of("limit", 5), summariseResult(toolResult)));
        replyText = formatLeadsResult(toolResult);
      } else if (prompt.contains("day") || prompt.contains("today") || prompt.contains("plate")) {
        emitToolStart(emitter, "get_my_day");
        Thread.sleep(800);
        Object toolResult = tools.execute("get_my_day", Map.of(), currentUserId);
        emitToolDone(emitter, "get_my_day", toolResult);
        trace.add(new MentorToolCall("get_my_day", Map.of(), summariseResult(toolResult)));
        replyText = formatMyDayResult(toolResult);
      } else if (prompt.contains("leaderboard") || prompt.contains("performer")) {
        emitToolStart(emitter, "get_leaderboard");
        Thread.sleep(800);
        Object toolResult = tools.execute("get_leaderboard", Map.of("metric", "bookings", "cycle", "monthly"), currentUserId);
        emitToolDone(emitter, "get_leaderboard", toolResult);
        trace.add(new MentorToolCall("get_leaderboard", Map.of("metric", "bookings", "cycle", "monthly"), summariseResult(toolResult)));
        replyText = formatLeaderboardResult(toolResult);
      } else if (prompt.contains("visit")) {
        emitToolStart(emitter, "search_visits");
        Thread.sleep(800);
        Object toolResult = tools.execute("search_visits", Map.of("limit", 5), currentUserId);
        emitToolDone(emitter, "search_visits", toolResult);
        trace.add(new MentorToolCall("search_visits", Map.of("limit", 5), summariseResult(toolResult)));
        replyText = formatVisitsResult(toolResult);
      } else if (prompt.contains("partner") || prompt.contains("broker")) {
        emitToolStart(emitter, "search_channel_partners");
        Thread.sleep(800);
        Object toolResult = tools.execute("search_channel_partners", Map.of("limit", 5), currentUserId);
        emitToolDone(emitter, "search_channel_partners", toolResult);
        trace.add(new MentorToolCall("search_channel_partners", Map.of("limit", 5), summariseResult(toolResult)));
        replyText = formatPartnersResult(toolResult);
      } else if (prompt.contains("project") || prompt.contains("tower")) {
        emitToolStart(emitter, "search_projects");
        Thread.sleep(800);
        Object toolResult = tools.execute("search_projects", Map.of("limit", 5), currentUserId);
        emitToolDone(emitter, "search_projects", toolResult);
        trace.add(new MentorToolCall("search_projects", Map.of("limit", 5), summariseResult(toolResult)));
        replyText = formatProjectsResult(toolResult);
      } else {
        replyText = getGeneralMockReply(request.message());
      }

      // Stream the response tokens one by one
      String[] tokens = replyText.split("(?<=\\s)|(?=\\s)");
      for (String token : tokens) {
        if (token.isEmpty()) continue;
        emitter.send(SseEmitter.event().name("token").data(objectMapper.writeValueAsString(token)));
        Thread.sleep(15);
      }

      Map<String, Object> donePayload = new LinkedHashMap<>();
      donePayload.put("trace", trace);
      donePayload.put("model", "mock-model");
      donePayload.put("turns", 1);
      emitter.send(SseEmitter.event().name("done").data(donePayload));
      emitter.complete();

      if (request.sessionId() != null) {
        String toolCallsJson = null;
        try {
          toolCallsJson = objectMapper.writeValueAsString(trace);
        } catch (Exception ignored) {}
        persistMessage(request.sessionId(), "assistant", replyText, toolCallsJson, "mock-model", 1);
      }

    } catch (Exception e) {
      log.warn("Mock stream failed", e);
      try {
        emitter.completeWithError(e);
      } catch (Exception ignored) {}
    }
  }

  private MockResult generateMockResponse(String promptText, UUID currentUserId) {
    String prompt = promptText.toLowerCase();
    List<MentorToolCall> trace = new ArrayList<>();
    String reply;

    if (prompt.contains("lead")) {
      Object toolResult = tools.execute("search_leads", Map.of("limit", 5), currentUserId);
      trace.add(new MentorToolCall("search_leads", Map.of("limit", 5), summariseResult(toolResult)));
      reply = formatLeadsResult(toolResult);
    } else if (prompt.contains("day") || prompt.contains("today") || prompt.contains("plate")) {
      Object toolResult = tools.execute("get_my_day", Map.of(), currentUserId);
      trace.add(new MentorToolCall("get_my_day", Map.of(), summariseResult(toolResult)));
      reply = formatMyDayResult(toolResult);
    } else if (prompt.contains("leaderboard") || prompt.contains("performer")) {
      Object toolResult = tools.execute("get_leaderboard", Map.of("metric", "bookings", "cycle", "monthly"), currentUserId);
      trace.add(new MentorToolCall("get_leaderboard", Map.of("metric", "bookings", "cycle", "monthly"), summariseResult(toolResult)));
      reply = formatLeaderboardResult(toolResult);
    } else if (prompt.contains("visit")) {
      Object toolResult = tools.execute("search_visits", Map.of("limit", 5), currentUserId);
      trace.add(new MentorToolCall("search_visits", Map.of("limit", 5), summariseResult(toolResult)));
      reply = formatVisitsResult(toolResult);
    } else if (prompt.contains("partner") || prompt.contains("broker")) {
      Object toolResult = tools.execute("search_channel_partners", Map.of("limit", 5), currentUserId);
      trace.add(new MentorToolCall("search_channel_partners", Map.of("limit", 5), summariseResult(toolResult)));
      reply = formatPartnersResult(toolResult);
    } else if (prompt.contains("project") || prompt.contains("tower")) {
      Object toolResult = tools.execute("search_projects", Map.of("limit", 5), currentUserId);
      trace.add(new MentorToolCall("search_projects", Map.of("limit", 5), summariseResult(toolResult)));
      reply = formatProjectsResult(toolResult);
    } else {
      reply = getGeneralMockReply(promptText);
    }

    return new MockResult(reply, trace);
  }

  @SuppressWarnings("unchecked")
  private String formatLeadsResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "Error fetching leads.";
    List<Map<String, Object>> leads = (List<Map<String, Object>>) m.get("leads");
    Long total = (Long) m.get("total");
    if (leads == null || leads.isEmpty()) {
      return "I searched your leads but found **0** matches in the pipeline.";
    }

    StringBuilder sb = new StringBuilder();
    sb.append("I searched your leads and found **").append(total).append("** match(es). Here are the top pipeline records:\n\n");
    sb.append("| Name | Stage | Temp | Source | Score |\n");
    sb.append("| :--- | :--- | :--- | :--- | :--- |\n");
    for (Map<String, Object> lead : leads) {
      sb.append("| ").append(lead.getOrDefault("name", "N/A"))
        .append(" | ").append(lead.getOrDefault("stage", "N/A"))
        .append(" | ").append(lead.getOrDefault("temperature", "N/A"))
        .append(" | ").append(lead.getOrDefault("source", "N/A"))
        .append(" | ").append(lead.getOrDefault("score", "N/A"))
        .append(" |\n");
    }
    return sb.toString();
  }

  @SuppressWarnings("unchecked")
  private String formatMyDayResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "Error fetching tasks.";
    Integer overdueCount = (Integer) m.get("overdue_count");
    Integer todayCount = (Integer) m.get("today_count");
    List<Map<String, Object>> overdue = (List<Map<String, Object>>) m.get("overdue");
    List<Map<String, Object>> now = (List<Map<String, Object>>) m.get("now");
    List<Map<String, Object>> later = (List<Map<String, Object>>) m.get("later");

    StringBuilder sb = new StringBuilder();
    sb.append("Here is your **My Day** tasks overview:\n\n");
    sb.append("- **Overdue Tasks (").append(overdueCount).append("):**\n");
    if (overdue == null || overdue.isEmpty()) {
      sb.append("  *No overdue tasks.*\n");
    } else {
      for (Map<String, Object> t : overdue) {
        sb.append("  * **").append(t.get("title")).append("** for ").append(t.getOrDefault("lead_name", "Unknown")).append("\n");
      }
    }

    sb.append("- **Due Now (").append(now == null ? 0 : now.size()).append("):**\n");
    if (now == null || now.isEmpty()) {
      sb.append("  *No tasks due right now.*\n");
    } else {
      for (Map<String, Object> t : now) {
        sb.append("  * **").append(t.get("title")).append("** for ").append(t.getOrDefault("lead_name", "Unknown")).append("\n");
      }
    }

    sb.append("- **Due Later today (").append(later == null ? 0 : later.size()).append("):**\n");
    if (later == null || later.isEmpty()) {
      sb.append("  *No tasks scheduled later today.*\n");
    } else {
      for (Map<String, Object> t : later) {
        sb.append("  * **").append(t.get("title")).append("** for ").append(t.getOrDefault("lead_name", "Unknown")).append("\n");
      }
    }

    return sb.toString();
  }

  @SuppressWarnings("unchecked")
  private String formatLeaderboardResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "Error fetching leaderboard.";
    List<Map<String, Object>> rankings = (List<Map<String, Object>>) m.get("rankings");
    Object cycleObj = m.get("cycle");
    String cycle = cycleObj != null ? String.valueOf(cycleObj) : "monthly";
    Object metricObj = m.get("metric");
    String metric = metricObj != null ? String.valueOf(metricObj) : "bookings";

    if (rankings == null || rankings.isEmpty()) {
      return "The **" + cycle + "** leaderboard for **" + metric + "** is currently empty.";
    }

    StringBuilder sb = new StringBuilder();
    sb.append("Here is the current **").append(cycle).append("** team leaderboard for **").append(metric).append("**:\n\n");
    sb.append("| Rank | Executive | Bookings / Score | Achievement Tier |\n");
    sb.append("| :--- | :--- | :--- | :--- |\n");
    for (Map<String, Object> r : rankings) {
      sb.append("| ").append(r.get("rank"))
        .append(" | ").append(r.get("user_name"))
        .append(" | ").append(r.get("score"))
        .append(" | ").append(r.getOrDefault("achievement_tier", "N/A"))
        .append(" |\n");
    }
    return sb.toString();
  }

  @SuppressWarnings("unchecked")
  private String formatVisitsResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "Error fetching site visits.";
    List<Map<String, Object>> visits = (List<Map<String, Object>>) m.get("visits");
    Long total = (Long) m.get("total");
    if (visits == null || visits.isEmpty()) {
      return "I searched your site visits and found **0** matches.";
    }

    StringBuilder sb = new StringBuilder();
    sb.append("I found **").append(total).append("** scheduled site visit(s):\n\n");
    sb.append("| Lead | Scheduled At | Status | Project | Executive |\n");
    sb.append("| :--- | :--- | :--- | :--- | :--- |\n");
    for (Map<String, Object> v : visits) {
      sb.append("| ").append(v.getOrDefault("lead_name", "N/A"))
        .append(" | ").append(v.getOrDefault("scheduled_at", "N/A"))
        .append(" | ").append(v.getOrDefault("status", "N/A"))
        .append(" | ").append(v.getOrDefault("project_name", "N/A"))
        .append(" | ").append(v.getOrDefault("executive_name", "N/A"))
        .append(" |\n");
    }
    return sb.toString();
  }

  @SuppressWarnings("unchecked")
  private String formatPartnersResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "Error fetching channel partners.";
    List<Map<String, Object>> partners = (List<Map<String, Object>>) m.get("channel_partners");
    Long total = (Long) m.get("total");
    if (partners == null || partners.isEmpty()) {
      return "I searched your channel partners and found **0** matches.";
    }

    StringBuilder sb = new StringBuilder();
    sb.append("Here are the top channel partners/brokers (Total: ").append(total).append("):\n\n");
    sb.append("| Partner Name | Company | Phone | Status |\n");
    sb.append("| :--- | :--- | :--- | :--- |\n");
    for (Map<String, Object> p : partners) {
      sb.append("| ").append(p.getOrDefault("name", "N/A"))
        .append(" | ").append(p.getOrDefault("company", "N/A"))
        .append(" | ").append(p.getOrDefault("phone", "N/A"))
        .append(" | ").append(p.getOrDefault("status", "N/A"))
        .append(" |\n");
    }
    return sb.toString();
  }

  @SuppressWarnings("unchecked")
  private String formatProjectsResult(Object result) {
    if (!(result instanceof Map<?, ?> m)) return "Error fetching projects.";
    List<Map<String, Object>> projects = (List<Map<String, Object>>) m.get("projects");
    Long total = (Long) m.get("total");
    if (projects == null || projects.isEmpty()) {
      return "I searched your projects and found **0** matches.";
    }

    StringBuilder sb = new StringBuilder();
    sb.append("Here are the available residential projects (Total: ").append(total).append("):\n\n");
    sb.append("| Project Name | Code | City | Status | RERA |\n");
    sb.append("| :--- | :--- | :--- | :--- | :--- |\n");
    for (Map<String, Object> p : projects) {
      sb.append("| ").append(p.getOrDefault("name", "N/A"))
        .append(" | ").append(p.getOrDefault("code", "N/A"))
        .append(" | ").append(p.getOrDefault("city", "N/A"))
        .append(" | ").append(p.getOrDefault("status", "N/A"))
        .append(" | ").append(p.getOrDefault("rera", "N/A"))
        .append(" |\n");
    }
    return sb.toString();
  }

  private String getGeneralMockReply(String userMessage) {
    return "Hello! I am **STH Mentor**, your AI assistant for sales at Sri Tirumala Housing.\n\n"
        + "I am currently running in **mock mode** because no `ANTHROPIC_API_KEY` is configured. However, I can still query real records from the database! Try asking me questions containing these keywords:\n"
        + "- **leads**: Searches and lists leads in the pipeline.\n"
        + "- **day / plate**: Displays your tasks for today.\n"
        + "- **leaderboard / performer**: Shows team rankings.\n"
        + "- **visit**: Lists scheduled site visits.\n"
        + "- **partner / broker**: Lists channel partners.\n"
        + "- **project**: Lists residential projects.\n\n"
        + "You asked: \"" + userMessage + "\"\n\n"
        + "How can I help you today?";
  }
}
