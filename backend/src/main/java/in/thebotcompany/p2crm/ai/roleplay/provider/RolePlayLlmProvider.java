package in.thebotcompany.p2crm.ai.roleplay.provider;

public interface RolePlayLlmProvider {

  CustomerReply generateReply(RolePlayPrompt prompt);

  CustomerReply generateEvaluationOpening(RolePlayPrompt prompt);
}
