package in.thebotcompany.p2crm.ai.roleplay.tts;

public record TtsSynthesizeRequest(
    String text,
    String languageCode,
    String gender
) {}
