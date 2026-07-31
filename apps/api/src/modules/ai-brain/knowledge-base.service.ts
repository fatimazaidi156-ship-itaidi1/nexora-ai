import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { KnowledgeDocument } from './entities/knowledge-document.entity';
import { KnowledgeChunk } from './entities/knowledge-chunk.entity';
import { EmbeddingProvider } from './providers/embedding.provider';
import { KnowledgeSourceType } from '@common/enums/knowledge-source-type.enum';
import { KnowledgeSourceStatus } from '@common/enums/knowledge-source-status.enum';

const CHUNK_SIZE_CHARS = 1200;
const CHUNK_OVERLAP_CHARS = 150;

export interface RetrievedChunk {
  content: string;
  score: number;
  documentTitle: string;
}

/**
 * Core Retrieval-Augmented Generation engine (Knowledge Base requirement).
 * Ingestion services (FileUpload/Pdf/WebsiteCrawler/FaqTraining) all funnel
 * through `ingestText` here, which handles chunking + embedding + storage
 * uniformly regardless of source type.
 *
 * Similarity search runs in application code over jsonb-stored embeddings
 * (see KnowledgeChunk entity doc comment for the pgvector upgrade path).
 */
@Injectable()
export class KnowledgeBaseService {
  private readonly logger = new Logger(KnowledgeBaseService.name);

  constructor(
    @InjectRepository(KnowledgeDocument)
    private readonly documentsRepository: Repository<KnowledgeDocument>,
    @InjectRepository(KnowledgeChunk)
    private readonly chunksRepository: Repository<KnowledgeChunk>,
    private readonly embeddingProvider: EmbeddingProvider,
  ) {}

  async createDocument(
    tenantId: string,
    title: string,
    sourceType: KnowledgeSourceType,
    sourceRef: string | null,
  ): Promise<KnowledgeDocument> {
    const doc = this.documentsRepository.create({
      tenantId,
      title,
      sourceType,
      sourceRef,
      status: KnowledgeSourceStatus.PENDING,
    });
    return this.documentsRepository.save(doc);
  }

  /**
   * Chunks raw text, embeds each chunk, and persists it against the given
   * document. Called by every ingestion pathway (PDF, website crawl, FAQ,
   * manual paste) once they've reduced their source to plain text.
   */
  async ingestText(tenantId: string, documentId: string, rawText: string, language = 'en'): Promise<void> {
    const document = await this.documentsRepository.findOne({ where: { id: documentId, tenantId } });
    if (!document) throw new NotFoundException(`Knowledge document ${documentId} not found`);

    document.status = KnowledgeSourceStatus.PROCESSING;
    await this.documentsRepository.save(document);

    try {
      const chunks = this.chunkText(rawText);

      if (!this.embeddingProvider.isConfigured) {
        this.logger.warn(
          `Embedding provider not configured — storing ${chunks.length} chunks with empty embeddings (search will be degraded to keyword match).`,
        );
      }

      const embeddings = this.embeddingProvider.isConfigured ? await this.embeddingProvider.embed(chunks) : chunks.map(() => []);

      const chunkEntities = chunks.map((content, i) =>
        this.chunksRepository.create({
          tenantId,
          documentId,
          content,
          chunkIndex: i,
          embedding: embeddings[i] ?? [],
          language,
        }),
      );

      await this.chunksRepository.save(chunkEntities);

      document.status = KnowledgeSourceStatus.READY;
      document.chunkCount = chunkEntities.length;
      document.errorMessage = null;
    } catch (err) {
      document.status = KnowledgeSourceStatus.FAILED;
      document.errorMessage = (err as Error).message;
      this.logger.error(`Ingestion failed for document ${documentId}: ${document.errorMessage}`);
    }

    await this.documentsRepository.save(document);
  }

  /**
   * Retrieves the top-K most relevant chunks for a query, for injection
   * into the AI's context (RAG). Falls back to a simple substring/keyword
   * match if embeddings aren't available, so the knowledge base still
   * provides *some* value with zero AI provider configuration.
   */
  async retrieve(tenantId: string, query: string, topK = 4): Promise<RetrievedChunk[]> {
    const allChunks = await this.chunksRepository.find({
      where: { tenantId },
      relations: ['document'],
    });

    if (allChunks.length === 0) return [];

    if (this.embeddingProvider.isConfigured && allChunks.some((c) => c.embedding?.length)) {
      const [queryEmbedding] = await this.embeddingProvider.embed([query]);
      return allChunks
        .filter((c) => c.embedding?.length)
        .map((c) => ({
          content: c.content,
          score: this.cosineSimilarity(queryEmbedding, c.embedding),
          documentTitle: c.document?.title ?? 'Unknown',
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    }

    // Keyword fallback
    const lowerQuery = query.toLowerCase();
    const queryWords = lowerQuery.split(/\s+/).filter((w) => w.length > 3);
    return allChunks
      .map((c) => ({
        content: c.content,
        score: queryWords.filter((w) => c.content.toLowerCase().includes(w)).length,
        documentTitle: c.document?.title ?? 'Unknown',
      }))
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  /** Renders retrieved chunks as a context block for the system prompt. */
  async retrieveAsContext(tenantId: string, query: string, topK = 4): Promise<string | null> {
    const chunks = await this.retrieve(tenantId, query, topK);
    if (chunks.length === 0) return null;
    return chunks.map((c, i) => `[${i + 1}] (from "${c.documentTitle}") ${c.content}`).join('\n\n');
  }

  async listDocuments(tenantId: string): Promise<KnowledgeDocument[]> {
    return this.documentsRepository.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
  }

  async deleteDocument(tenantId: string, id: string): Promise<void> {
    const doc = await this.documentsRepository.findOne({ where: { id, tenantId } });
    if (!doc) throw new NotFoundException(`Knowledge document ${id} not found`);
    await this.documentsRepository.remove(doc); // cascades to knowledge_chunks
  }

  private chunkText(text: string): string[] {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= CHUNK_SIZE_CHARS) return [cleaned];

    const chunks: string[] = [];
    let start = 0;
    while (start < cleaned.length) {
      const end = Math.min(start + CHUNK_SIZE_CHARS, cleaned.length);
      chunks.push(cleaned.slice(start, end));
      start = end - CHUNK_OVERLAP_CHARS;
      if (start <= 0 || end === cleaned.length) break;
    }
    return chunks;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length || a.length === 0) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
