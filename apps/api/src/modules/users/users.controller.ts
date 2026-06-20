import {
  Controller, Get, Patch, Delete, Body, Req, HttpCode, HttpStatus,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { Request } from 'express'
import { UsersService } from './users.service'
import { UpdateUserDto, ChangePasswordDto, UpdateNotificationPrefsDto } from './dto/user.dto'

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private users: UsersService) {}

  @Patch('me')
  updateMe(@Req() req: Request, @Body() dto: UpdateUserDto) {
    return this.users.updateMe((req as any).user.id, dto)
  }

  @Patch('me/password')
  changePassword(@Req() req: Request, @Body() dto: ChangePasswordDto) {
    return this.users.changePassword((req as any).user.id, dto)
  }

  @Get('me/notification-preferences')
  getNotificationPrefs(@Req() req: Request) {
    return this.users.getNotificationPrefs((req as any).user.id)
  }

  @Patch('me/notification-preferences')
  updateNotificationPrefs(
    @Req() req: Request,
    @Body() dto: UpdateNotificationPrefsDto,
  ) {
    return this.users.updateNotificationPrefs((req as any).user.id, dto.preferences)
  }

  @Get('me/storage')
  getStorage(@Req() req: Request) {
    return this.users.getStorageUsage((req as any).user.id)
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  deleteMe(@Req() req: Request) {
    return this.users.deleteMe((req as any).user.id)
  }
}
