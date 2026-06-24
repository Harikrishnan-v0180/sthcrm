package in.thebotcompany.p2crm.pipeline.dto;

import java.util.List;

public record KanbanColumnResponse(
    String stage,
    String displayName,
    int orderIndex,
    String color,
    long count,
    List<KanbanLeadCard> leads) {}
