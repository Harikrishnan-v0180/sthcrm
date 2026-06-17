package in.thebotcompany.sthcrm.leads.dto;

import java.util.List;

public record LeadBulkImportResponse(
    int totalRows, int successCount, int failedCount, List<RowError> errors) {

  public record RowError(int row, String field, String message) {}
}
