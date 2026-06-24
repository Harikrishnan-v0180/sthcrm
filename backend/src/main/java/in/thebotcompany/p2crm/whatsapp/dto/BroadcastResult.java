package in.thebotcompany.p2crm.whatsapp.dto;

import java.util.List;

public record BroadcastResult(
    String name,
    int totalLeads,
    int sent,
    int skippedOptedOut,
    int failed,
    List<String> errors) {}
