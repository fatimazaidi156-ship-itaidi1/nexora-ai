import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Faq } from '../entities/faq.entity';
import { KnowledgeBaseService } from '../knowledge-base.service';
import { KnowledgeSourceType } from '@common/enums/knowledge-source-type.enum';

export interface CreateFaqInput {
  question: string;
  answer: string;
  category?: string;
}

/**
 * FAQ Training requirement: firm staff curate a structured Q&A list.
 * Each entry is stored directly on `faqs` (for admin UI display / exact
 * lookup) AND ingested into the Knowledge Base (for semantic RAG
 * retrieval), so the AI can answer paraphrased versions of a trained
 * question, not just verbatim matches.
 */
@Injectable()
export class FaqTrainingService {
  constructor(
    @InjectRepository(Faq)
    private readonly faqsRepository: Repository<Faq>,
    private readonly knowledgeBaseService: KnowledgeBaseService,
  ) {}

  async create(tenantId: string, input: CreateFaqInput): Promise<Faq> {
    const document = await this.knowledgeBaseService.createDocument(
      tenantId,
      `FAQ: ${input.question.slice(0, 80)}`,
      KnowledgeSourceType.FAQ,
      null,
    );
    await this.knowledgeBaseService.ingestText(tenantId, document.id, `Q: ${input.question}\nA: ${input.answer}`);

    const faq = this.faqsRepository.create({
      tenantId,
      question: input.question,
      answer: input.answer,
      category: input.category ?? null,
      knowledgeDocumentId: document.id,
      isActive: true,
    });
    return this.faqsRepository.save(faq);
  }

  async findAll(tenantId: string): Promise<Faq[]> {
    return this.faqsRepository.find({ where: { tenantId, isActive: true }, order: { category: 'ASC' } });
  }

  async update(tenantId: string, id: string, input: Partial<CreateFaqInput>): Promise<Faq> {
    const faq = await this.faqsRepository.findOne({ where: { id, tenantId } });
    if (!faq) throw new NotFoundException(`FAQ ${id} not found`);

    if (input.question) faq.question = input.question;
    if (input.answer) faq.answer = input.answer;
    if (input.category !== undefined) faq.category = input.category ?? null;

    const saved = await this.faqsRepository.save(faq);

    // Re-ingest so the knowledge base reflects the edit
    if (faq.knowledgeDocumentId) {
      await this.knowledgeBaseService.ingestText(
        tenantId,
        faq.knowledgeDocumentId,
        `Q: ${saved.question}\nA: ${saved.answer}`,
      );
    }

    return saved;
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const faq = await this.faqsRepository.findOne({ where: { id, tenantId } });
    if (!faq) throw new NotFoundException(`FAQ ${id} not found`);

    faq.isActive = false;
    await this.faqsRepository.save(faq);

    if (faq.knowledgeDocumentId) {
      await this.knowledgeBaseService.deleteDocument(tenantId, faq.knowledgeDocumentId);
    }
  }

  /** Fast exact/near-exact lookup, tried before falling back to full RAG retrieval. */
  async findExactMatch(tenantId: string, question: string): Promise<Faq | null> {
    const faqs = await this.findAll(tenantId);
    const normalized = question.trim().toLowerCase();
    return faqs.find((f) => f.question.trim().toLowerCase() === normalized) ?? null;
  }
}
