package in.thebotcompany.sthcrm.ai.kb.service;

public interface EmbeddingProviderClient {

  float[] embed(String text);

  String getProvider();
}
