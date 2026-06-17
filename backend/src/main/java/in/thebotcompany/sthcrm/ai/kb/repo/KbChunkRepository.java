package in.thebotcompany.sthcrm.ai.kb.repo;

import in.thebotcompany.sthcrm.ai.kb.entity.KbChunk;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface KbChunkRepository extends JpaRepository<KbChunk, UUID> {

  List<KbChunk> findByDocumentIdOrderByChunkIndex(UUID documentId);

  @Modifying
  @Query("DELETE FROM KbChunk c WHERE c.documentId = :documentId")
  void deleteByDocumentId(UUID documentId);

  @Query(
      value =
          "SELECT c.id, c.document_id, c.tenant_id, c.project_id, c.chunk_index, c.chunk_text,"
              + " c.page_number, c.token_count, c.created_at,"
              + " (c.embedding <=> CAST(:queryEmbedding AS vector)) AS distance"
              + " FROM kb_chunks c"
              + " WHERE c.tenant_id = :tenantId AND c.project_id = :projectId"
              + " AND c.embedding IS NOT NULL"
              + " ORDER BY c.embedding <=> CAST(:queryEmbedding AS vector)"
              + " LIMIT :topK",
      nativeQuery = true)
  List<Object[]> findSimilarChunks(UUID tenantId, UUID projectId, String queryEmbedding, int topK);
}
