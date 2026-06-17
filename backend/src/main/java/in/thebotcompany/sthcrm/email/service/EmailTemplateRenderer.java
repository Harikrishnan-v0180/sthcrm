package in.thebotcompany.sthcrm.email.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Renders the STH-branded HTML shell around any email body and applies {{variable}} interpolation
 * for templated sends. Email-safe: table layout, inline CSS, no external stylesheets.
 *
 * <p>If the supplied body already contains {@code <!--sth-shell-->} we skip wrapping (allows
 * pre-rendered templates from the DB to opt out).
 */
@Service
public class EmailTemplateRenderer {

  private static final Logger log = LoggerFactory.getLogger(EmailTemplateRenderer.class);

  private static final String SHELL_MARKER = "<!--sth-shell-->";

  private final ObjectMapper objectMapper;

  @Value("${app.email.asset-base-url:http://localhost:8080}")
  private String assetBaseUrl;

  @Value("${app.email.app-base-url:http://localhost:3000}")
  private String appBaseUrl;

  @Value("${app.email.from-name:Sri Tirumala Housing}")
  private String companyName;

  public EmailTemplateRenderer(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
  }

  /** Render a templated subject + body using {{key}} substitution from JSON variables. */
  public String interpolate(String template, String variablesJson) {
    if (template == null) return null;
    Map<String, String> vars = parseVars(variablesJson);
    vars.putIfAbsent("companyName", companyName);
    vars.putIfAbsent("appUrl", appBaseUrl);
    vars.putIfAbsent("year", String.valueOf(java.time.Year.now().getValue()));

    String result = template;
    for (Map.Entry<String, String> e : vars.entrySet()) {
      result = result.replace("{{" + e.getKey() + "}}", e.getValue());
    }
    return result;
  }

  /** Wrap {@code innerHtml} in the branded shell (header banner, footer). */
  public String wrap(String subject, String innerHtml) {
    if (innerHtml != null && innerHtml.contains(SHELL_MARKER)) {
      return innerHtml;
    }
    String safeSubject = subject == null ? "" : escapeHtml(subject);
    String body = innerHtml == null ? "" : innerHtml;
    String bannerUrl = assetBaseUrl + "/assets/brand/sth-banner.jpg";

    return "<!DOCTYPE html><html lang=\"en\">"
        + SHELL_MARKER
        + "<head>"
        + "<meta charset=\"UTF-8\"/>"
        + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"/>"
        + "<title>"
        + safeSubject
        + "</title>"
        + "</head>"
        + "<body style=\"margin:0;padding:0;background:#f4f4f7;"
        + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;"
        + "color:#1f2937;\">"
        + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" "
        + "style=\"background:#f4f4f7;padding:32px 12px;\"><tr><td align=\"center\">"
        + "<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" "
        + "style=\"max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;"
        + "box-shadow:0 4px 16px rgba(15,23,42,0.06);\">"
        // ── Header banner ─────────────────────────────────────────────────
        + "<tr><td align=\"center\" style=\"background:#ffffff;padding:24px 32px 8px 32px;"
        + "border-bottom:3px solid #facc15;\">"
        + "<img src=\""
        + bannerUrl
        + "\" alt=\""
        + escapeHtml(companyName)
        + "\" width=\"360\" "
        + "style=\"display:block;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;\"/>"
        + "</td></tr>"
        // ── Subject strap ─────────────────────────────────────────────────
        + "<tr><td style=\"padding:24px 32px 0 32px;\">"
        + "<div style=\"font-size:13px;letter-spacing:.08em;text-transform:uppercase;"
        + "color:#dc2626;font-weight:600;margin-bottom:8px;\">Sri Tirumala Housing</div>"
        + "<h1 style=\"font-size:22px;line-height:1.3;margin:0 0 16px 0;color:#0f172a;font-weight:700;\">"
        + safeSubject
        + "</h1></td></tr>"
        // ── Body ──────────────────────────────────────────────────────────
        + "<tr><td style=\"padding:8px 32px 32px 32px;font-size:15px;line-height:1.6;color:#334155;\">"
        + body
        + "</td></tr>"
        // ── Footer ────────────────────────────────────────────────────────
        + "<tr><td style=\"background:#0f172a;color:#cbd5e1;padding:24px 32px;font-size:12px;line-height:1.6;\">"
        + "<div style=\"font-weight:600;color:#facc15;margin-bottom:6px;font-size:14px;\">"
        + escapeHtml(companyName)
        + "</div>"
        + "<div>Sri Tirumala Housing Pvt. Ltd. (Earlier Sri Balaji Real Estates)</div>"
        + "<div style=\"margin-top:2px;\">Estd. 1981 &middot; Hyderabad &middot; Telangana, India</div>"
        + "<div style=\"margin-top:12px;color:#94a3b8;\">"
        + "You're receiving this email because you're a customer or contact of Sri Tirumala Housing. "
        + "If this reached you in error, please reply and let us know."
        + "</div>"
        + "<div style=\"margin-top:10px;color:#64748b;font-size:11px;\">"
        + "&copy; "
        + java.time.Year.now()
        + " Sri Tirumala Housing Pvt. Ltd. All rights reserved."
        + "</div>"
        + "</td></tr>"
        + "</table></td></tr></table>"
        + "</body></html>";
  }

  /** Convenience: build a primary-action button block. Returns raw HTML. */
  public String button(String label, String href) {
    return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" "
        + "style=\"margin:24px 0;\"><tr><td style=\"background:#dc2626;border-radius:8px;\">"
        + "<a href=\""
        + escapeAttribute(href)
        + "\" style=\"display:inline-block;padding:12px 28px;color:#ffffff;"
        + "text-decoration:none;font-weight:600;font-size:15px;\">"
        + escapeHtml(label)
        + "</a></td></tr></table>";
  }

  private Map<String, String> parseVars(String variablesJson) {
    Map<String, String> out = new HashMap<>();
    if (variablesJson == null || variablesJson.isBlank()) return out;
    try {
      JsonNode node = objectMapper.readTree(variablesJson);
      Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
      while (fields.hasNext()) {
        Map.Entry<String, JsonNode> f = fields.next();
        out.put(f.getKey(), f.getValue().asText(""));
      }
    } catch (Exception e) {
      log.warn("Could not parse email template variables: {}", e.getMessage());
    }
    return out;
  }

  private String escapeHtml(String s) {
    if (s == null) return "";
    return s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;");
  }

  private String escapeAttribute(String s) {
    if (s == null) return "";
    return s.replace("\"", "&quot;").replace("'", "&#39;");
  }
}
