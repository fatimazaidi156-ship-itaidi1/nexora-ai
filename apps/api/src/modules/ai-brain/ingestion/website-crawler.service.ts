import { Injectable, Logger } from '@nestjs/common';
import { KnowledgeBaseService } from '../knowledge-base.service';
import { KnowledgeSourceType } from '@common/enums/knowledge-source-type.enum';

export interface CrawlOptions {
  maxPages?: number;
  sameDomainOnly?: boolean;
}

/**
 * Website Crawling requirement: fetches a firm's public pages (FAQ page,
 * practice-area pages, attorney bios, etc.) and feeds the extracted text
 * into the Knowledge Base. A simple breadth-first crawl bounded by
 * `maxPages` — intentionally NOT a full crawler framework; this covers the
 * realistic Phase-3 use case of "index our 10-20 page marketing site."
 */
@Injectable()
export class WebsiteCrawlerService {
  private readonly logger = new Logger(WebsiteCrawlerService.name);

  constructor(private readonly knowledgeBaseService: KnowledgeBaseService) {}

  async crawlAndIngest(tenantId: string, startUrl: string, options: CrawlOptions = {}): Promise<string[]> {
    const maxPages = options.maxPages ?? 10;
    const sameDomainOnly = options.sameDomainOnly ?? true;
    const startDomain = new URL(startUrl).hostname;

    const visited = new Set<string>();
    const queue = [startUrl];
    const documentIds: string[] = [];

    while (queue.length > 0 && visited.size < maxPages) {
      const url = queue.shift()!;
      if (visited.has(url)) continue;
      visited.add(url);

      try {
        const { text, title, links } = await this.fetchAndExtract(url);

        const document = await this.knowledgeBaseService.createDocument(
          tenantId,
          title || url,
          KnowledgeSourceType.WEBSITE_CRAWL,
          url,
        );
        await this.knowledgeBaseService.ingestText(tenantId, document.id, text);
        documentIds.push(document.id);

        for (const link of links) {
          if (visited.has(link)) continue;
          if (sameDomainOnly && new URL(link).hostname !== startDomain) continue;
          queue.push(link);
        }
      } catch (err) {
        this.logger.warn(`Failed to crawl ${url}: ${(err as Error).message}`);
      }
    }

    return documentIds;
  }

  private async fetchAndExtract(url: string): Promise<{ text: string; title: string; links: string[] }> {
    const response = await fetch(url, { headers: { 'user-agent': 'NexoraAI-Crawler/1.0' } });
    if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);

    const html = await response.text();
    const title = html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() ?? url;

    // Strip script/style blocks, then all remaining tags -> plain text.
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const links = [...html.matchAll(/href=["']([^"']+)["']/gi)]
      .map((m) => {
        try {
          return new URL(m[1], url).toString();
        } catch {
          return null;
        }
      })
      .filter((l): l is string => !!l && l.startsWith('http'));

    return { text, title, links: [...new Set(links)] };
  }
}
