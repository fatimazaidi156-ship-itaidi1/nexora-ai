import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { KnowledgeBaseService } from './knowledge-base.service';
import { FileUploadService } from './ingestion/file-upload.service';
import { WebsiteCrawlerService } from './ingestion/website-crawler.service';
import { FaqTrainingService } from './ingestion/faq-training.service';
import { CrawlWebsiteDto } from './dto/crawl-website.dto';
import { CreateFaqDto } from './dto/create-faq.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@UseGuards(RolesGuard)
@Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
@Controller('knowledge-base')
export class KnowledgeBaseController {
  constructor(
    private readonly knowledgeBaseService: KnowledgeBaseService,
    private readonly fileUploadService: FileUploadService,
    private readonly websiteCrawlerService: WebsiteCrawlerService,
    private readonly faqTrainingService: FaqTrainingService,
  ) {}

  // ---------- File Upload + PDF Processing ----------

  @Post('upload')
  @AuditLog('knowledge_base.file_upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
  async upload(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthenticatedUser) {
    const documentId = await this.fileUploadService.processUpload(user.tenantId!, {
      originalName: file.originalname,
      mimeType: file.mimetype,
      buffer: file.buffer,
    });
    return { documentId };
  }

  // ---------- Website Crawling ----------

  @Post('crawl')
  @AuditLog('knowledge_base.website_crawl')
  async crawl(@Body() dto: CrawlWebsiteDto, @CurrentUser() user: AuthenticatedUser) {
    const documentIds = await this.websiteCrawlerService.crawlAndIngest(user.tenantId!, dto.url, {
      maxPages: dto.maxPages,
      sameDomainOnly: dto.sameDomainOnly,
    });
    return { documentIds, pagesIndexed: documentIds.length };
  }

  // ---------- FAQ Training ----------

  @Post('faqs')
  @AuditLog('knowledge_base.faq_create')
  async createFaq(@Body() dto: CreateFaqDto, @CurrentUser() user: AuthenticatedUser) {
    return this.faqTrainingService.create(user.tenantId!, dto);
  }

  @Get('faqs')
  async listFaqs(@CurrentUser() user: AuthenticatedUser) {
    return this.faqTrainingService.findAll(user.tenantId!);
  }

  // ---------- Documents (all source types) ----------

  @Get('documents')
  async listDocuments(@CurrentUser() user: AuthenticatedUser) {
    return this.knowledgeBaseService.listDocuments(user.tenantId!);
  }

  @Delete('documents/:id')
  @AuditLog('knowledge_base.document_delete')
  async deleteDocument(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.knowledgeBaseService.deleteDocument(user.tenantId!, id);
    return { message: 'Document deleted' };
  }

  @Get('search')
  async search(@CurrentUser() user: AuthenticatedUser, @Query('q') query: string) {
    return this.knowledgeBaseService.retrieve(user.tenantId!, query);
  }
}
