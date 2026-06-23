package in.thebotcompany.sthcrm.ai.roleplay.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.thebotcompany.sthcrm.ai.roleplay.dto.CategoryScoreResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.EvaluationResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.RecommendedResponseItem;
import in.thebotcompany.sthcrm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.TurnResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RolePlayReportService {

  private static final Logger log = LoggerFactory.getLogger(RolePlayReportService.class);

  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
  private static final DateTimeFormatter DATE_FMT =
      DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a z");

  // Page geometry
  private static final float PAGE_W = PDRectangle.A4.getWidth();
  private static final float PAGE_H = PDRectangle.A4.getHeight();
  private static final float MARGIN = 50f;
  private static final float BODY_W = PAGE_W - 2 * MARGIN;

  // Font sizes
  private static final float FS_TITLE = 20f;
  private static final float FS_H1 = 14f;
  private static final float FS_H2 = 11f;
  private static final float FS_BODY = 9.5f;
  private static final float FS_SMALL = 8f;

  // Line heights (leading)
  private static final float LH_TITLE = 26f;
  private static final float LH_H1 = 20f;
  private static final float LH_H2 = 16f;
  private static final float LH_BODY = 13.5f;
  private static final float LH_SMALL = 11f;

  private final RolePlaySessionService sessionService;
  private final RolePlayEvaluationService evaluationService;

  public RolePlayReportService(
      RolePlaySessionService sessionService,
      RolePlayEvaluationService evaluationService) {
    this.sessionService = sessionService;
    this.evaluationService = evaluationService;
  }

  @Transactional(readOnly = true)
  public byte[] generateReport(UUID sessionId, UUID requesterId) throws IOException {
    SessionResponse session = sessionService.getSession(sessionId, requesterId);

    if (session.evaluationStatus() != EvaluationStatus.COMPLETED) {
      throw new AiException("Evaluation not yet completed", HttpStatus.CONFLICT);
    }

    EvaluationResponse eval = evaluationService.getEvaluation(sessionId);
    if (eval.overallScore() == null) {
      throw new AiException("Evaluation has no score", HttpStatus.CONFLICT);
    }

    try (PDDocument doc = new PDDocument()) {
      PDFont regular = loadUnicodeFont(doc);
      PDFont bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

      Ctx ctx = new Ctx(doc, regular, bold);

      writeCoverPage(ctx, session, eval);
      writeEvaluationPage(ctx, session, eval);
      writeCategoryPage(ctx, eval);
      writeCoachingPage(ctx, eval);
      writeStrengthsPage(ctx, eval);
      writePracticePlanPage(ctx, eval);
      writeTranscriptPages(ctx, session);

      ByteArrayOutputStream baos = new ByteArrayOutputStream();
      doc.save(baos);
      return baos.toByteArray();
    }
  }

  // ── Font loading ─────────────────────────────────────────────────────────────

  private PDFont loadUnicodeFont(PDDocument doc) {
    // Try classpath first (NotoSans bundled in resources/fonts/)
    try (InputStream is = getClass().getResourceAsStream("/fonts/NotoSans-Regular.ttf")) {
      if (is != null) {
        return PDType0Font.load(doc, is);
      }
    } catch (Exception e) {
      log.debug("NotoSans classpath load failed: {}", e.getMessage());
    }
    // Try common system font paths
    String[] systemPaths = {
      "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
      "C:\\Windows\\Fonts\\arial.ttf",
    };
    for (String path : systemPaths) {
      try {
        File f = new File(path);
        if (f.exists()) return PDType0Font.load(doc, f);
      } catch (Exception e) {
        log.debug("System font {} load failed: {}", path, e.getMessage());
      }
    }
    log.warn("No Unicode font found; falling back to Helvetica (Indian scripts may not render)");
    return new PDType1Font(Standard14Fonts.FontName.HELVETICA);
  }

  // ── Page writing ─────────────────────────────────────────────────────────────

  private void writeCoverPage(Ctx ctx, SessionResponse s, EvaluationResponse e) throws IOException {
    ctx.newPage();
    float y = PAGE_H - MARGIN - 30f;

    y = ctx.drawLine("STH CRM — Role-Play Practice Report", ctx.bold, FS_TITLE, MARGIN, y, LH_TITLE);
    y -= 6f;
    y = ctx.drawHLine(y);
    y -= 14f;

    String date = s.completedAt() != null
        ? ZonedDateTime.ofInstant(s.completedAt(), IST).format(DATE_FMT)
        : ZonedDateTime.ofInstant(s.createdAt(), IST).format(DATE_FMT);

    y = ctx.drawLabelValue("Session ID",   s.id().toString(),       y);
    y = ctx.drawLabelValue("Date",         date,                    y);
    y = ctx.drawLabelValue("Scenario",     s.scenarioName(),        y);
    y = ctx.drawLabelValue("Persona",      s.personaName(),         y);
    y = ctx.drawLabelValue("Difficulty",   s.difficulty().name(),   y);
    y = ctx.drawLabelValue("Language",     s.languageCode(),        y);
    y = ctx.drawLabelValue("Overall Score", e.overallScore() + " / 100", y);
    if (e.performanceBand() != null) {
      y = ctx.drawLabelValue("Performance Band", e.performanceBand().name().replace('_', ' '), y);
    }
    ctx.drawLabelValue("Compliance", e.complianceStatus() != null ? e.complianceStatus() : "PASS", y);
  }

  private void writeEvaluationPage(Ctx ctx, SessionResponse s, EvaluationResponse e) throws IOException {
    ctx.newPage();
    float y = PAGE_H - MARGIN;

    y = ctx.heading("Overall Evaluation", y);
    if (e.overallSummary() != null) {
      y = ctx.paragraph(e.overallSummary(), y);
    }
    y -= 6f;
    if (e.primaryStrength() != null) {
      y = ctx.drawLabelValue("Key Strength", e.primaryStrength(), y);
    }
    if (e.primaryImprovement() != null) {
      y = ctx.drawLabelValue("Main Improvement", e.primaryImprovement(), y);
    }

    // Qualification analysis
    JsonNode qa = e.qualificationAnalysis();
    if (qa != null) {
      y -= 10f;
      y = ctx.subHeading("Lead Qualification", y);
      JsonNode captured = qa.get("captured");
      JsonNode missing = qa.get("missing");
      if (captured != null && captured.isArray() && !captured.isEmpty()) {
        y = ctx.drawLabel("Captured:", y);
        for (JsonNode item : captured) {
          y = ctx.bullet(item.asText(), y);
        }
      }
      if (missing != null && missing.isArray() && !missing.isEmpty()) {
        y = ctx.drawLabel("Missing:", y);
        for (JsonNode item : missing) {
          y = ctx.bullet(item.asText(), y);
        }
      }
    }

    // Objection analysis
    JsonNode oa = e.objectionAnalysis();
    if (oa != null && oa.isArray() && !oa.isEmpty()) {
      y -= 10f;
      y = ctx.subHeading("Objection Handling", y);
      for (JsonNode obj : oa) {
        String type = nodeText(obj, "objectionType", "Objection");
        String quality = nodeText(obj, "responseQuality", "");
        String analysis = nodeText(obj, "analysis", "");
        y = ctx.drawLabelValue(type, quality, y);
        if (!analysis.isEmpty()) y = ctx.paragraph("  " + analysis, y);
      }
    }
  }

  private void writeCategoryPage(Ctx ctx, EvaluationResponse e) throws IOException {
    if (e.categoryScores().isEmpty()) return;
    ctx.newPage();
    float y = PAGE_H - MARGIN;

    y = ctx.heading("Category Breakdown", y);

    for (CategoryScoreResponse cat : e.categoryScores()) {
      if (ctx.wouldOverflow(y, 40f)) { ctx.newPage(); y = PAGE_H - MARGIN - 20f; }
      String name = cat.category().name().replace('_', ' ');
      int pct = cat.maximumScore() > 0 ? (int) Math.round(100.0 * cat.score() / cat.maximumScore()) : 0;
      y = ctx.subHeading(name + "  —  " + cat.score() + "/" + cat.maximumScore() + "  (" + pct + "%)", y);
      if (cat.feedback() != null) y = ctx.paragraph(cat.feedback(), y);
      if (!cat.strengths().isEmpty()) {
        y = ctx.drawLabel("Strengths:", y);
        for (String s : cat.strengths()) y = ctx.bullet(s, y);
      }
      if (!cat.improvements().isEmpty()) {
        y = ctx.drawLabel("To Improve:", y);
        for (String s : cat.improvements()) y = ctx.bullet(s, y);
      }
      y -= 6f;
    }
  }

  private void writeCoachingPage(Ctx ctx, EvaluationResponse e) throws IOException {
    if (e.recommendedResponses().isEmpty()) return;
    ctx.newPage();
    float y = PAGE_H - MARGIN;

    y = ctx.heading("Coaching Tips", y);

    for (RecommendedResponseItem rec : e.recommendedResponses()) {
      if (ctx.wouldOverflow(y, 50f)) { ctx.newPage(); y = PAGE_H - MARGIN - 20f; }
      y = ctx.subHeading("Turn " + rec.turnSequence(), y);
      if (rec.employeeResponse() != null) {
        y = ctx.drawLabel("You said:", y);
        y = ctx.paragraph("  \"" + rec.employeeResponse() + "\"", y);
      }
      y = ctx.drawLabel("Better response:", y);
      y = ctx.paragraph("  \"" + rec.recommendedResponse() + "\"", y);
      if (rec.reason() != null) {
        y = ctx.paragraph("  Why: " + rec.reason(), y);
      }
      y -= 6f;
    }
  }

  private void writeStrengthsPage(Ctx ctx, EvaluationResponse e) throws IOException {
    if (e.strengths().isEmpty() && e.improvementAreas().isEmpty()) return;
    ctx.newPage();
    float y = PAGE_H - MARGIN;

    if (!e.strengths().isEmpty()) {
      y = ctx.heading("What You Did Well", y);
      for (String s : e.strengths()) y = ctx.bullet(s, y);
      y -= 10f;
    }
    if (!e.improvementAreas().isEmpty()) {
      y = ctx.heading("Areas to Improve", y);
      for (String s : e.improvementAreas()) y = ctx.bullet(s, y);
    }
  }

  private void writePracticePlanPage(Ctx ctx, EvaluationResponse e) throws IOException {
    JsonNode plan = e.nextPracticeRecommendation();
    if (plan == null) return;
    ctx.newPage();
    float y = PAGE_H - MARGIN;

    y = ctx.heading("Future Practice Plan", y);
    y = ctx.drawLabelValue("Recommended Scenario", nodeText(plan, "scenario", "—"), y);
    y = ctx.drawLabelValue("Suggested Difficulty",  nodeText(plan, "difficulty", "—"), y);
    y = ctx.drawLabelValue("Focus Area",            nodeText(plan, "focus", "—"), y);
  }

  private void writeTranscriptPages(Ctx ctx, SessionResponse s) throws IOException {
    List<TurnResponse> turns = s.turns();
    if (turns == null || turns.isEmpty()) return;

    ctx.newPage();
    float y = PAGE_H - MARGIN;
    y = ctx.heading("Complete Conversation Transcript", y);

    for (TurnResponse turn : turns) {
      if (ctx.wouldOverflow(y, 30f)) { ctx.newPage(); y = PAGE_H - MARGIN - 20f; }
      String speaker = "EMPLOYEE".equals(turn.speaker().name()) ? "You" : s.personaName();
      y = ctx.subHeading(turn.sequenceNumber() + ". " + speaker, y);
      y = ctx.paragraph(turn.text(), y);
      y -= 4f;
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  private static String nodeText(JsonNode node, String field, String defaultVal) {
    JsonNode n = node.get(field);
    return (n != null && !n.isNull()) ? n.asText() : defaultVal;
  }

  // ── Rendering context ─────────────────────────────────────────────────────────

  private static class Ctx {
    final PDDocument doc;
    final PDFont regular;
    final PDFont bold;
    PDPage page;
    PDPageContentStream cs;

    Ctx(PDDocument doc, PDFont regular, PDFont bold) {
      this.doc = doc;
      this.regular = regular;
      this.bold = bold;
    }

    void newPage() throws IOException {
      if (cs != null) cs.close();
      page = new PDPage(PDRectangle.A4);
      doc.addPage(page);
      cs = new PDPageContentStream(doc, page);
    }

    boolean wouldOverflow(float y, float needed) {
      return y - needed < MARGIN + 20f;
    }

    /** Draw a single text line; returns new y (decreased by leading). */
    float drawLine(String text, PDFont font, float size, float x, float y, float leading)
        throws IOException {
      cs.beginText();
      cs.setFont(font, size);
      cs.newLineAtOffset(x, y);
      cs.showText(sanitize(text));
      cs.endText();
      return y - leading;
    }

    /** Horizontal rule. */
    float drawHLine(float y) throws IOException {
      cs.moveTo(MARGIN, y);
      cs.lineTo(PAGE_W - MARGIN, y);
      cs.stroke();
      return y - 6f;
    }

    float heading(String text, float y) throws IOException {
      y -= 8f;
      y = drawLine(text, bold, FS_H1, MARGIN, y, LH_H1);
      y = drawHLine(y - 2f);
      return y - 4f;
    }

    float subHeading(String text, float y) throws IOException {
      return drawLine(text, bold, FS_H2, MARGIN, y, LH_H2);
    }

    float drawLabel(String label, float y) throws IOException {
      return drawLine(label, bold, FS_BODY, MARGIN, y, LH_BODY);
    }

    float drawLabelValue(String label, String value, float y) throws IOException {
      // Draw bold label + plain value on same line if it fits, else wrap value
      float labelW = (bold.getStringWidth(label + ": ") / 1000f) * FS_BODY;
      String full = label + ": " + value;
      // Draw label part
      cs.beginText();
      cs.setFont(bold, FS_BODY);
      cs.newLineAtOffset(MARGIN, y);
      cs.showText(sanitize(label + ": "));
      cs.endText();
      // Draw value part after label
      List<String> valueLines = wrapText(value, regular, FS_BODY, BODY_W - labelW);
      float vx = MARGIN + labelW;
      for (int i = 0; i < valueLines.size(); i++) {
        float lineY = y - (i * LH_BODY);
        cs.beginText();
        cs.setFont(regular, FS_BODY);
        cs.newLineAtOffset(i == 0 ? vx : MARGIN + labelW, lineY);
        cs.showText(sanitize(valueLines.get(i)));
        cs.endText();
      }
      return y - Math.max(1, valueLines.size()) * LH_BODY;
    }

    float paragraph(String text, float y) throws IOException {
      List<String> lines = wrapText(text, regular, FS_BODY, BODY_W);
      for (String line : lines) {
        if (wouldOverflow(y, LH_BODY)) {
          try { newPage(); } catch (IOException e) { throw new RuntimeException(e); }
          y = PAGE_H - MARGIN - 20f;
        }
        y = drawLine(line, regular, FS_BODY, MARGIN, y, LH_BODY);
      }
      return y;
    }

    float bullet(String text, float y) throws IOException {
      List<String> lines = wrapText(text, regular, FS_BODY, BODY_W - 14f);
      boolean first = true;
      for (String line : lines) {
        if (wouldOverflow(y, LH_BODY)) {
          try { newPage(); } catch (IOException e) { throw new RuntimeException(e); }
          y = PAGE_H - MARGIN - 20f;
        }
        String prefix = first ? "• " : "  ";
        y = drawLine(prefix + line, regular, FS_BODY, MARGIN + 4f, y, LH_BODY);
        first = false;
      }
      return y;
    }

    private List<String> wrapText(String text, PDFont font, float size, float maxWidth)
        throws IOException {
      List<String> lines = new ArrayList<>();
      if (text == null || text.isBlank()) { lines.add(""); return lines; }
      String[] words = text.split("\\s+");
      StringBuilder current = new StringBuilder();
      for (String word : words) {
        String candidate = current.isEmpty() ? word : current + " " + word;
        float w;
        try {
          w = (font.getStringWidth(sanitize(candidate)) / 1000f) * size;
        } catch (Exception e) {
          w = candidate.length() * size * 0.5f; // rough fallback
        }
        if (w > maxWidth && !current.isEmpty()) {
          lines.add(current.toString());
          current = new StringBuilder(word);
        } else {
          current = new StringBuilder(candidate);
        }
      }
      if (!current.isEmpty()) lines.add(current.toString());
      return lines.isEmpty() ? List.of("") : lines;
    }

    /**
     * Strip characters the bundled/system font cannot encode.
     * Arial and Helvetica only cover Latin-1 (U+0000–U+00FF). Non-Latin text
     * (Telugu, Hindi, CJK) causes PDFBox to throw during glyph encoding.
     * Replace everything outside Latin-1 with "?" so the PDF always generates.
     */
    private String sanitize(String s) {
      if (s == null) return "";
      return s.replaceAll("[^\\x00-\\xFF]", "?");
    }
  }
}
