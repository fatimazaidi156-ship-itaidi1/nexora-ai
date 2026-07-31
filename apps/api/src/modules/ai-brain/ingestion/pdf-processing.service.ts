import { Injectable, Logger } from '@nestjs/common';
// pdf-parse is a lightweight, dependency-light PDF text extractor —
// see package.json. No native bindings required.
import pdfParse from 'pdf-parse';

/**
 * PDF Processing requirement: extracts plain text from an uploaded PDF
 * buffer so it can be handed to KnowledgeBaseService.ingestText.
 */
@Injectable()
export class PdfProcessingService {
  private readonly logger = new Logger(PdfProcessingService.name);

  async extractText(buffer: Buffer): Promise<{ text: string; pageCount: number }> {
    try {
      const result = await pdfParse(buffer);
      return { text: result.text, pageCount: result.numpages };
    } catch (err) {
      this.logger.error(`PDF extraction failed: ${(err as Error).message}`);
      throw new Error(`Could not extract text from PDF: ${(err as Error).message}`);
    }
  }
}
