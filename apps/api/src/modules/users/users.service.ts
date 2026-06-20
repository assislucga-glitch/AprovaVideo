import {
  Injectable, NotFoundException, ConflictException, UnauthorizedException,
} from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { UpdateUserDto, ChangePasswordDto } from './dto/user.dto'
import * as bcrypt from 'bcryptjs'

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async updateMe(userId: string, dto: UpdateUserDto) {
    if (dto.email) {
      const existing = await this.prisma.user.findUnique({ where: { email: dto.email } })
      if (existing && existing.id !== userId) {
        throw new ConflictException('E-mail já está em uso')
      }
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data:  { name: dto.name, email: dto.email },
    })

    return { data: this.sanitize(user) }
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException()

    if (!user.passwordHash) {
      throw new UnauthorizedException('Conta vinculada ao Google — use "Esqueci minha senha" para definir uma senha')
    }

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash)
    if (!valid) throw new UnauthorizedException('Senha atual incorreta')

    const newHash = await bcrypt.hash(dto.newPassword, 12)
    await this.prisma.user.update({
      where: { id: userId },
      data:  { passwordHash: newHash },
    })

    // Invalida todos os refresh tokens (força re-login em outros dispositivos)
    await this.prisma.refreshToken.deleteMany({ where: { userId } })

    return { data: { success: true } }
  }

  async getNotificationPrefs(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException()

    const defaults: Record<string, boolean> = {
      new_comment:    true,
      new_approval:   true,
      deadline_alert: true,
      revision_limit: true,
      new_version:    true,
    }

    const stored = (user as any).notificationPrefs as Record<string, boolean> | null
    return { data: { preferences: { ...defaults, ...stored } } }
  }

  async updateNotificationPrefs(userId: string, prefs: Record<string, boolean>) {
    await this.prisma.user.update({
      where: { id: userId },
      data:  { notificationPrefs: prefs } as any,
    })
    return { data: { preferences: prefs } }
  }

  async deleteMe(userId: string) {
    // Soft: only hard-delete non-approved project data; keep approvals for legal compliance
    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      this.prisma.notification.deleteMany({ where: { userId } }),
      this.prisma.user.delete({ where: { id: userId } }),
    ])
    return { data: { success: true } }
  }

  async getStorageUsage(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException()
    return { data: { storageUsedBytes: Number(user.storageUsedBytes) } }
  }

  private sanitize(user: any) {
    const { passwordHash, googleId, stripeCustomerId, ...safe } = user
    return {
      ...safe,
      storageUsedBytes: Number(safe.storageUsedBytes),
      createdAt: safe.createdAt?.toISOString(),
      updatedAt: safe.updatedAt?.toISOString(),
      planExpiresAt: safe.planExpiresAt?.toISOString() ?? null,
    }
  }
}
