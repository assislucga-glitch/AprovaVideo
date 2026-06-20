import {
  Controller, Post, Get, Body, UseGuards,
  Req, Res, HttpCode, HttpStatus,
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { Response } from 'express'
import { ConfigService } from '@nestjs/config'
import { AuthService } from './auth.service'
import { LoginDto, RegisterDto, RefreshTokenDto } from './dto/auth.dto'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { Public } from '../../common/decorators/public.decorator'
import { Throttle } from '@nestjs/throttler'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private auth:   AuthService,
    private config: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body() dto: RegisterDto) {
    const result = await this.auth.register(dto)
    return { data: result }
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() dto: LoginDto) {
    const result = await this.auth.login(dto)
    return { data: result }
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto) {
    const tokens = await this.auth.refresh(dto.refreshToken)
    return { data: tokens }
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  async logout(@CurrentUser() user: { id: string }) {
    await this.auth.logout(user.id)
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiBearerAuth()
  async me(@CurrentUser() user: { id: string }) {
    const data = await this.auth.me(user.id)
    return { data }
  }

  // ─── Google OAuth ─────────────────────────────────────────
  @Public()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleAuth() { /* passport redirect */ }

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: { user: any }, @Res() res: Response) {
    const result  = await this.auth.loginWithGoogle(req.user)
    const appUrl  = this.config.get<string>('APP_URL', 'http://localhost:3000')
    const encoded = encodeURIComponent(JSON.stringify(result.tokens))
    res.redirect(`${appUrl}/auth/google/callback?tokens=${encoded}`)
  }
}
