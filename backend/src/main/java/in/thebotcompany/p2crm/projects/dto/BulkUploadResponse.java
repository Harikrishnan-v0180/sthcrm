package in.thebotcompany.p2crm.projects.dto;

import java.util.List;

public record BulkUploadResponse(
    int totalRows, int successCount, int failedCount, List<RowError> errors) {

  public record RowError(int row, String field, String message) {}
}
