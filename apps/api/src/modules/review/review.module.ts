import { Module } from '@nestjs/common'
import { ReviewController } from './review.controller'
import { CommentsModule } from '../comments/comments.module'
import { ApprovalsModule } from '../approvals/approvals.module'

@Module({
  imports:     [CommentsModule, ApprovalsModule],
  controllers: [ReviewController],
})
export class ReviewModule {}
