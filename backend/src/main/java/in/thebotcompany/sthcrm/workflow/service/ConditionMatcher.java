package in.thebotcompany.sthcrm.workflow.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;

/**
 * Matches a rule's conditions JSON against an event payload. Conditions are
 * a JSON array of {field, op, value}; all must pass (implicit AND).
 *
 * <p>Supported ops: eq, neq, in, gt, gte, lt, lte, contains. Unknown ops or
 * missing fields fail closed (i.e. the rule does NOT fire) so a malformed
 * rule can never accidentally trigger an action on the wrong record.
 *
 * <p>Comparisons normalise numbers to double and strings via toString — good
 * enough for the kinds of CRM facts we match (stages, sources, scores,
 * budgets).
 */
public class ConditionMatcher {

  private ConditionMatcher() {}

  public static boolean matches(
      String conditionsJson, Map<String, Object> payload, ObjectMapper mapper) {
    if (conditionsJson == null || conditionsJson.isBlank() || conditionsJson.equals("[]")) {
      return true;
    }
    try {
      JsonNode root = mapper.readTree(conditionsJson);
      if (!root.isArray()) return false;
      for (JsonNode node : root) {
        if (!matchOne(node, payload)) return false;
      }
      return true;
    } catch (Exception e) {
      return false;
    }
  }

  private static boolean matchOne(JsonNode node, Map<String, Object> payload) {
    String field = textOrNull(node.get("field"));
    String op = textOrNull(node.get("op"));
    JsonNode valueNode = node.get("value");
    if (field == null || op == null) return false;
    Object actual = payload.get(field);
    return switch (op) {
      case "eq" -> equalsNorm(actual, valueNode);
      case "neq" -> !equalsNorm(actual, valueNode);
      case "in" -> inList(actual, valueNode);
      case "gt" -> compareNum(actual, valueNode) > 0;
      case "gte" -> compareNum(actual, valueNode) >= 0;
      case "lt" -> compareNum(actual, valueNode) < 0;
      case "lte" -> compareNum(actual, valueNode) <= 0;
      case "contains" -> actual != null && String.valueOf(actual)
          .toLowerCase()
          .contains(textOrNull(valueNode) == null ? "" : textOrNull(valueNode).toLowerCase());
      default -> false;
    };
  }

  private static boolean equalsNorm(Object actual, JsonNode value) {
    if (actual == null) return value == null || value.isNull();
    if (value == null || value.isNull()) return false;
    if (value.isNumber() && actual instanceof Number) {
      return ((Number) actual).doubleValue() == value.asDouble();
    }
    return String.valueOf(actual).equals(value.asText());
  }

  private static boolean inList(Object actual, JsonNode value) {
    if (actual == null || value == null || !value.isArray()) return false;
    String a = String.valueOf(actual);
    for (JsonNode item : value) {
      if (a.equals(item.asText())) return true;
    }
    return false;
  }

  /** Returns -1, 0, +1; or 99 (unmatchable) when types are incompatible. */
  private static int compareNum(Object actual, JsonNode value) {
    if (actual == null || value == null || !value.isNumber() || !(actual instanceof Number)) {
      return -99;
    }
    return Double.compare(((Number) actual).doubleValue(), value.asDouble());
  }

  private static String textOrNull(JsonNode n) {
    return n == null || n.isNull() ? null : n.asText();
  }
}
