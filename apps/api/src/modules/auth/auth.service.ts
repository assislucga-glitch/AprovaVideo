import {
  Injectable, UnauthorizedException,
  ConflictException, NotFoundException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../../database/prisma.service'
import { RegisterDto, LoginDto } from './dto/auth.dto'
import * as bcrypt from 'bcryptjs'
import { v4 as uuid } from 'uuid'
import { addDays } from '../../common/utils/date.util'

@Injectable()
export class AuthService {
  constructor(
    private prisma:  PrismaService,
    private jwt:     JwtService,
    private config:  ConfigService,
  ) {}

  // ─── Register ──────────────────────────────────────────────
  async register(dto: RegisterDto) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } })
    if (exists) throw new ConflictException('E-mail já cadastrado')

    const passwordHash = await bcrypt.hash(dto.password, 12)

    const user = await this.prisma.user.create({
      data: {
        name:         dto.name,
        email:        dto.email,
        passwordHash,
        persona:      dto.persona as any,
        plan:         (dto.plan as any) ?? 'starter',
        planExpiresAt: dto.plan === 'pro' ? addDays(new Date(), 14) : undefined,
      },
    })

    const tokens = await this.generateTokens(user.id, user.email)
    return { user: this.sanitize(user), tokens }
  }

  // ─── Login ─────────────────────────────────────────────────
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } })
    if (!user || !user.passwordHash) throw new UnauthorizedException('E-mail ou senha incorretos')

    const valid = await bcrypt.compare(dto.password, user.passwordHash)
    if (!valid) throw new UnauthorizedException('E-mail ou senha incorretos')

    const tokens = await this.generateTokens(user.id, user.email)
    return { user: this.sanitize(user), tokens }
  }

  // ─── Google OAuth ──────────────────────────────────────────
  async loginWithGoogle(googleUser: {
    googleId: string; name: string; email: string; avatarUrl?: string
  }) {
    let user = await this.prisma.user.findFirst({
      where: { OR: [{ googleId: googleUser.googleId }, { email: googleUser.email }] },
    })

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          name:          googleUser.name,
          email:         googleUser.email,
          googleId:      googleUser.googleId,
          avatarUrl:     googleUser.avatarUrl,
          emailVerified: true,
          plan:          'pro',
          planExpiresAt: addDays(new Date(), 14),
        },
      })
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data:  { googleId: googleUser.googleId, avatarUrl: googleUser.avatarUrl },
      })
    }

    const tokens = await this.generateTokens(user.id, user.email)
    return { user: this.sanitize(user), tokens }
  }

  // ─── Refresh token ─────────────────────────────────────────
  async refresh(refreshToken: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where:   { token: refreshToken },
      include: { user: true },
    })

    if (!stored || stored.expiresAt < new Date()) {
      if (stored) await this.prisma.refreshToken.delete({ where: { id: stored.id } })
      throw new UnauthorizedException('Refresh token inválido ou expirado')
    }

    await this.prisma.refreshToken.delete({ where: { id: stored.id } })
    const tokens = await this.generateTokens(stored.user.id, stored.user.email)
    return tokens
  }

  // ─── Logout ────────────────────────────────────────────────
  async logout(userId: string) {
    await this.prisma.refreshToken.deleteMany({ where: { userId } })
  }

  // ─── Me ────────────────────────────────────────────────────
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException()
    return this.sanitize(user)
  }

  // ─── Helpers ───────────────────────────────────────────────
  private async generateTokens(userId: string, email: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        { sub: userId, email },
        { secret: this.config.get('JWT_SECRET'), expiresIn: '15m' },
      ),
      this.jwt.signAsync(
        { sub: userId },
        { secret: this.config.get('JWT_REFRESH_SECRET'), expiresIn: '30d' },
      ),
    ])

    await this.prisma.refreshToken.create({
      data: {
        token:     refreshToken,
        userId,
        expiresAt: addDays(new Date(), 30),
      },
    })

    return { accessToken, refreshToken, expiresIn: 900 }
  }

  private sanitize(user: Record<string, unknown>) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, googleId, stripeCustomerId, ...safe } = user
    return {
      ...safe,
      storageUsedBytes: String(safe.storageUsedBytes), // BigInt → string
    }
  }
}
