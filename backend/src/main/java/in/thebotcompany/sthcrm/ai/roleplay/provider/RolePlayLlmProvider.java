package in.thebotcompany.sthcrm.ai.roleplay.provider;

public interface RolePlayLlmProvider {

  CustomerReply generateReply(RolePlayPrompt prompt);

  CustomerReply generateEvaluationOpening(RolePlayPrompt prompt);
}
