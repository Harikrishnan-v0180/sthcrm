package in.thebotcompany.sthcrm.ai.roleplay.tts;

public record TtsSynthesizeRequest(
    String text,
    String languageCode,
    String gender
) {}
