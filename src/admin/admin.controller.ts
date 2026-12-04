import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ADMIN_ACCESS } from './admin-role.js';
import {
  CreateAdminAccountDto,
  UpdateAdminAccountDto,
} from './admin-account.dto.js';
import { AdminAccountsService } from './admin-accounts.service.js';
import { AdminChatService } from './admin-chat.service.js';
import { AdminLoginDto } from './admin-auth.dto.js';
import { AdminService } from './admin.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminListQueryDto } from './admin-list-query.dto.js';
import { CreateAdminServiceDto, UpdateAdminServiceDto } from './admin-service.dto.js';

@ApiTags('Administration')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminAuth: AdminAuthService,
    private readonly admin: AdminService,
    private readonly adminAccounts: AdminAccountsService,
    private readonly adminChat: AdminChatService,
  ) {}

  @Post('auth/login')
  login(@Body() dto: AdminLoginDto) {
    return this.adminAuth.login(dto);
  }

  @Get('dashboard')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.all)
  dashboard() {
    return this.admin.dashboard();
  }

  @Get('vendor-approvals')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.vendors)
  pendingVendors(@Query() query: AdminListQueryDto) {
    return this.admin.pendingVendors(query);
  }

  @Patch('vendor-approvals/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.vendors)
  decideVendor(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
    @Body() body: { decision: 'Approved' | 'Rejected'; reason?: string },
  ) {
    return this.admin.decideVendor(id, request.user.id, body);
  }

  @Get('customers')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.supportRead)
  customers(@Query() query: AdminListQueryDto) {
    return this.admin.customers(query);
  }

  @Patch('customers/:id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.operations)
  customerStatus(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
    @Body() body: { status: string },
  ) {
    return this.admin.setCustomerStatus(id, request.user.id, body.status);
  }

  @Get('vendors')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.vendors)
  vendors(@Query() query: AdminListQueryDto) {
    return this.admin.vendorList(query);
  }

  @Get('services')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  services(@Query() query: AdminListQueryDto) {
    return this.admin.serviceList(query);
  }

  @Patch('services/:id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  serviceStatus(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
    @Body() body: { isActive: boolean },
  ) {
    return this.admin.setServiceStatus(id, request.user.id, body.isActive);
  }

  @Post('services')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  createService(
    @Body() dto: CreateAdminServiceDto,
    @Req() request: { user: { id: string } },
  ) {
    return this.admin.createService(dto, request.user.id);
  }

  @Patch('services/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  updateService(
    @Param('id') id: string,
    @Body() dto: UpdateAdminServiceDto,
    @Req() request: { user: { id: string } },
  ) {
    return this.admin.updateService(id, request.user.id, dto);
  }

  @Delete('services/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  archiveService(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
  ) {
    return this.admin.setServiceStatus(id, request.user.id, false);
  }

  @Get('bookings')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.supportRead)
  bookings(@Query() query: AdminListQueryDto) {
    return this.admin.bookingList(query);
  }

  @Get('conversations')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.supportRead)
  conversations() {
    return this.adminChat.listConversations();
  }

  @Get('conversations/:id/messages')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.supportRead)
  conversationMessages(@Param('id') id: string) {
    return this.adminChat.listMessages(id);
  }

  @Get('reviews')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  reviews(@Query() query: AdminListQueryDto) {
    return this.admin.reviewList(query);
  }

  @Patch('reviews/:id/moderation')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.content)
  reviewStatus(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
    @Body() body: { visible: boolean },
  ) {
    return this.admin.setReviewModeration(id, request.user.id, body.visible);
  }

  @Get('activity')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.operations)
  activity(@Query() query: AdminListQueryDto) {
    return this.admin.activityLog(query);
  }

  @Get('reports/summary')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.operations)
  reportSummary() {
    return this.admin.dashboard();
  }

  @Get('reports/:report/export.csv')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.operations)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="marketplace-report.csv"')
  exportReport(@Param('report') report: string) {
    return this.admin.exportCsv(report);
  }

  @Get('admins')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.superAdmin)
  adminAccountsList(@Query() query: AdminListQueryDto) {
    return this.adminAccounts.list(query);
  }

  @Post('admins')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.superAdmin)
  createAdminAccount(
    @Body() dto: CreateAdminAccountDto,
    @Req() request: { user: { id: string } },
  ) {
    return this.adminAccounts.create(dto, request.user.id);
  }

  @Patch('admins/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ACCESS.superAdmin)
  updateAdminAccount(
    @Param('id') id: string,
    @Body() dto: UpdateAdminAccountDto,
    @Req() request: { user: { id: string } },
  ) {
    return this.adminAccounts.update(id, request.user.id, dto);
  }
}
