import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { KnowledgeBaseService } from '../knowledge-base.service';
import { KnowledgeDocument } from '../entities/knowledge-document.entity';
import { KnowledgeChunk } from '../entities/knowledge-chunk.entity';
import { EmbeddingProvider } from '../providers/embedding.provider';
import { KnowledgeSourceStatus } from '@common/enums/knowledge-source-status.enum';

describe('KnowledgeBaseService', () => {
  let service: KnowledgeBaseService;

  const mockDocRepo = {
    create: jest.fn((x) => x),
    save: jest.fn((x) => Promise.resolve({ id: 'doc-1', ...x })),
    findOne: jest.fn(),
    find: jest.fn(),
    remove: jest.fn(),
  };
  const mockChunkRepo = {
    create: jest.fn((x) => x),
    save: jest.fn((x) => Promise.resolve(x)),
    find: jest.fn(),
  };
  const mockEmbeddingProvider = { isConfigured: false, embed: jest.fn(), embedOne: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockEmbeddingProvider.isConfigured = false;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KnowledgeBaseService,
        { provide: getRepositoryToken(KnowledgeDocument), useValue: mockDocRepo },
        { provide: getRepositoryToken(KnowledgeChunk), useValue: mockChunkRepo },
        { provide: EmbeddingProvider, useValue: mockEmbeddingProvider },
      ],
    }).compile();

    service = module.get<KnowledgeBaseService>(KnowledgeBaseService);
  });

  it('chunks and marks a document READY even without an embedding provider configured', async () => {
    mockDocRepo.findOne.mockResolvedValue({ id: 'doc-1', tenantId: 't1', status: KnowledgeSourceStatus.PENDING });

    await service.ingestText('t1', 'doc-1', 'Some short knowledge base text about firm hours.');

    const savedDoc = mockDocRepo.save.mock.calls[mockDocRepo.save.mock.calls.length - 1][0];
    expect(savedDoc.status).toBe(KnowledgeSourceStatus.READY);
    expect(savedDoc.chunkCount).toBeGreaterThan(0);
  });

  it('falls back to keyword search when no embeddings are available', async () => {
    mockChunkRepo.find.mockResolvedValue([
      { content: 'Our office hours are 9am to 5pm Monday through Friday.', embedding: [], document: { title: 'Hours FAQ' } },
      { content: 'We handle personal injury and family law cases.', embedding: [], document: { title: 'Practice Areas' } },
    ]);

    const results = await service.retrieve('t1', 'What are your office hours?');

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].content).toContain('office hours');
  });

  it('returns an empty array when the tenant has no knowledge chunks', async () => {
    mockChunkRepo.find.mockResolvedValue([]);
    const results = await service.retrieve('t1', 'anything');
    expect(results).toEqual([]);
  });
});
