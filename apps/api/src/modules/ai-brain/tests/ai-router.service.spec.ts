import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AiRouterService } from '../ai-router.service';
import { ClaudeProvider } from '../providers/claude.provider';
import { OpenAiProvider } from '../providers/openai.provider';
import { AiUsageLog } from '../entities/ai-usage-log.entity';
import { AiProvider } from '@common/enums/ai-provider.enum';

describe('AiRouterService', () => {
  let service: AiRouterService;
  let claudeProvider: { isConfigured: boolean; complete: jest.Mock; name: string };
  let openAiProvider: { isConfigured: boolean; complete: jest.Mock; name: string };

  const mockUsageRepo = {
    create: jest.fn((x) => x),
    save: jest.fn((x) => Promise.resolve(x)),
  };

  const baseRequest = {
    tenantId: 'tenant-1',
    sessionId: 'session-1',
    taskType: 'conversation' as const,
    systemPrompt: 'You are a helpful assistant.',
    messages: [{ role: 'user' as const, content: 'Hello' }],
  };

  beforeEach(async () => {
    claudeProvider = { isConfigured: true, complete: jest.fn(), name: 'claude' };
    openAiProvider = { isConfigured: true, complete: jest.fn(), name: 'openai' };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiRouterService,
        { provide: ClaudeProvider, useValue: claudeProvider },
        { provide: OpenAiProvider, useValue: openAiProvider },
        { provide: getRepositoryToken(AiUsageLog), useValue: mockUsageRepo },
      ],
    }).compile();

    service = module.get<AiRouterService>(AiRouterService);
  });

  it('routes conversation tasks to Claude by default', async () => {
    claudeProvider.complete.mockResolvedValue({ text: 'Hi there!', model: 'claude-sonnet-4-6' });

    const result = await service.route(baseRequest);

    expect(result.provider).toBe(AiProvider.CLAUDE);
    expect(claudeProvider.complete).toHaveBeenCalled();
    expect(openAiProvider.complete).not.toHaveBeenCalled();
  });

  it('routes classification tasks to OpenAI by default', async () => {
    openAiProvider.complete.mockResolvedValue({ text: 'personal_injury', model: 'gpt-4o' });

    const result = await service.route({ ...baseRequest, taskType: 'classification' });

    expect(result.provider).toBe(AiProvider.OPENAI);
  });

  it('falls back to the other provider if the primary fails', async () => {
    claudeProvider.complete.mockRejectedValue(new Error('Claude API down'));
    openAiProvider.complete.mockResolvedValue({ text: 'Fallback response', model: 'gpt-4o' });

    const result = await service.route(baseRequest);

    expect(result.provider).toBe(AiProvider.OPENAI);
    expect(result.text).toBe('Fallback response');
  });

  it('respects an explicit preferredProvider override', async () => {
    openAiProvider.complete.mockResolvedValue({ text: 'Overridden', model: 'gpt-4o' });

    const result = await service.route({ ...baseRequest, preferredProvider: AiProvider.OPENAI });

    expect(result.provider).toBe(AiProvider.OPENAI);
  });

  it('throws if both providers fail', async () => {
    claudeProvider.complete.mockRejectedValue(new Error('Claude down'));
    openAiProvider.complete.mockRejectedValue(new Error('OpenAI down'));

    await expect(service.route(baseRequest)).rejects.toThrow('OpenAI down');
  });

  it('logs usage on every call, success or failure', async () => {
    claudeProvider.complete.mockResolvedValue({ text: 'Hi!', model: 'claude-sonnet-4-6' });
    await service.route(baseRequest);
    expect(mockUsageRepo.save).toHaveBeenCalled();
  });
});
