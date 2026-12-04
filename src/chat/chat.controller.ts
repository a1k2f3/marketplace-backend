import { Body, Controller, Get, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ChatService } from './chat.service.js';

@ApiTags('Chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get('conversations')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@Req() request: { user: { id: string } }) {
    return this.chat.findForUser(request.user.id);
  }

  @Get('conversations/:id/messages')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  history(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
  ) {
    return this.chat.history(id, request.user.id);
  }

  @Get('guest-conversations/:id/messages')
  guestHistory(
    @Param('id') id: string,
    @Headers('x-guest-session') guestToken?: string,
  ) {
    return this.chat.guestHistory(id, guestToken);
  }

  @Post('conversations/:id/messages')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  sendMessage(
    @Param('id') id: string,
    @Req() request: { user: { id: string } },
    @Body() body: { text: string },
  ) {
    return this.chat.sendMessage(id, request.user.id, body.text);
  }

  @Post('guest-conversations/:id/messages')
  guestSendMessage(
    @Param('id') id: string,
    @Headers('x-guest-session') guestToken: string,
    @Body() body: { text: string },
  ) {
    return this.chat.sendGuestMessage(id, guestToken, body.text);
  }

  @Post('conversations')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  create(
    @Req() request: { user: { id: string } },
    @Body() body: { vendorId: string; bookingId?: string },
  ) {
    return this.chat.createForUser(request.user.id, body.vendorId, body.bookingId);
  }

  @Post('guest-conversations')
  createGuest(
    @Headers('x-guest-session') guestToken: string,
    @Body() body: { vendorId: string; bookingId?: string },
  ) {
    return this.chat.createForGuest(guestToken, body.vendorId, body.bookingId);
  }
}
