package in.thebotcompany.sthcrm.ai.kb.service;

import java.io.InputStream;
import java.util.List;

public interface TextExtractor {

  List<String> extractPages(InputStream inputStream, String fileType);
}
