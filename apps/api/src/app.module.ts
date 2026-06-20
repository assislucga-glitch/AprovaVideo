import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { APP_GUARD, APP_FILTER } from '@nestjs/core'

import { validate } from './config/env.validation'
import { DatabaseModule } from './database/database.module'
import { AllExceptionsFilter } from './common/filters/http-exception.filter'
import { JwtAuthGuard } from './common/guards/jwt-auth.guard'

import { AuthModule } from './modules/auth/auth.module'
import { ProjectsModule } from './modules/projects/projects.module'
import { VideosModule } from './modules/videos/videos.module'
import { CommentsModule } from './modules/comments/comments.module'
import { ApprovalsModule } from './modules/approvals/approvals.module'
import { ReviewModule } from './modules/review/review.module'
import { UsersModule } from './modules/users/users.module'
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module'
import { HealthController } from './health.controller'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate,
      envFilePath: ['.env.local', '.env'],
    }),

    ThrottlerModule.forRoot([{
      ttl:   60_000,
      limit: 60,
    }]),

    DatabaseModule,
    AuthModule,
    ProjectsModule,
    VideosModule,
    CommentsModule,
    ApprovalsModule,
    ReviewModule,
    UsersModule,
    SubscriptionsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD,  useClass: JwtAuthGuard },
    { provide: APP_GUARD,  useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
