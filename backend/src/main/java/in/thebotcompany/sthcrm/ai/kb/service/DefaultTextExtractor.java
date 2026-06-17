package in.thebotcompany.sthcrm.ai.kb.service;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class DefaultTextExtractor implements TextExtractor {

  private static final Logger log = LoggerFactory.getLogger(DefaultTextExtractor.class);

  @Override
  public List<String> extractPages(InputStream inputStream, String fileType) {
    return switch (fileType.toLowerCase()) {
      case "pdf" -> extractPdf(inputStream);
      case "docx" -> extractDocx(inputStream);
      case "txt" -> extractTxt(inputStream);
      default -> throw new IllegalArgumentException("Unsupported file type: " + fileType);
    };
  }

  private List<String> extractPdf(InputStream inputStream) {
    try (PDDocument document = Loader.loadPDF(inputStream.readAllBytes())) {
      int totalPages = document.getNumberOfPages();
      List<String> pages = new ArrayList<>(totalPages);
      PDFTextStripper stripper = new PDFTextStripper();

      for (int i = 1; i <= totalPages; i++) {
        stripper.setStartPage(i);
        stripper.setEndPage(i);
        String text = stripper.getText(document).trim();
        if (!text.isEmpty()) {
          pages.add(text);
        }
      }

      log.info("Extracted {} pages from PDF", pages.size());
      return pages;
    } catch (Exception e) {
      throw new RuntimeException("Failed to extract text from PDF", e);
    }
  }

  private List<String> extractDocx(InputStream inputStream) {
    try (XWPFDocument document = new XWPFDocument(inputStream)) {
      StringBuilder sb = new StringBuilder();
      for (XWPFParagraph paragraph : document.getParagraphs()) {
        String text = paragraph.getText();
        if (text != null && !text.isBlank()) {
          sb.append(text).append("\n");
        }
      }

      String fullText = sb.toString().trim();
      log.info("Extracted {} chars from DOCX", fullText.length());
      return fullText.isEmpty() ? List.of() : List.of(fullText);
    } catch (Exception e) {
      throw new RuntimeException("Failed to extract text from DOCX", e);
    }
  }

  private List<String> extractTxt(InputStream inputStream) {
    try (BufferedReader reader =
        new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8))) {
      String fullText = reader.lines().collect(Collectors.joining("\n")).trim();
      log.info("Extracted {} chars from TXT", fullText.length());
      return fullText.isEmpty() ? List.of() : List.of(fullText);
    } catch (Exception e) {
      throw new RuntimeException("Failed to extract text from TXT", e);
    }
  }
}
