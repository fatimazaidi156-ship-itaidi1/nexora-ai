import { Injectable, Logger } from '@nestjs/common';
import { KnowledgeBaseService } from '../knowledge-base.service';
import { PdfProcessingService } from './pdf-processing.service';
import { KnowledgeSourceType } from '@common/enums/knowledge-source-type.enum';

export interface UploadedFileInput {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * File Upload requirement: accepts an uploaded file (PDF or plain text),
 * extracts its text, and hands it to KnowledgeBaseService for chunking +
 * embedding. Storage of the raw file itself is left to the caller
 * (controller) — in production, upload the buffer to S3/GCS first and
 * pass the resulting URL as `sourceRef`; local disk is fine for dev.
 */
@Injectable()
export class FileUploadService {
  private readonly logger = new Logger(FileUploadService.name);
  private readonly supportedMimeTypes = ['application/pdf', 'text/plain', 'text/markdown'];

  constructor(
    private readonly knowledgeBaseService: KnowledgeBaseService,
    private readonly pdfProcessingService: PdfProcessingService,
  ) {}

  isSupported(mimeType: string): boolean {
    return this.supportedMimeTypes.includes(mimeType);
  }

  async processUpload(tenantId: string, file: UploadedFileInput): Promise<string> {
    if (!this.isSupported(file.mimeType)) {
      throw new Error(`Unsupported file type: ${file.mimeType}. Supported: ${this.supportedMimeTypes.join(', ')}`);
    }

    const document = await this.knowledgeBaseService.createDocument(
      tenantId,
      file.originalName,
      KnowledgeSourceType.FILE_UPLOAD,
      file.originalName,
    );

    let text: string;
    if (file.mimeType === 'application/pdf') {
      const extracted = await this.pdfProcessingService.extractText(file.buffer);
      text = extracted.text;
    } else {
      text = file.buffer.toString('utf-8');
    }

    // Ingestion runs synchronously here for simplicity/clarity of the demo
    // flow. For large files or high upload volume, dispatch this onto the
    // BullMQ/Redis job queue already provisioned in docker-compose instead.
    await this.knowledgeBaseService.ingestText(tenantId, document.id, text);

    return document.id;
  }
}
