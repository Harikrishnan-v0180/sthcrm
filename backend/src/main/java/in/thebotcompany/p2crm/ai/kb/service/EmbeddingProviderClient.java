package in.thebotcompany.p2crm.ai.kb.service;

public interface EmbeddingProviderClient {

  float[] embed(String text);

  String getProvider();
}
