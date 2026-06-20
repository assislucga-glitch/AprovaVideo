import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { CommentsService } from './comments.service'
import { CreateCommentDto } from './dto/comment.dto'
import { CurrentUser } from '../../common/decorators/current-user.decorator'

@ApiTags('comments')
@ApiBearerAuth()
@Controller()
export class CommentsController {
  constructor(private comments: CommentsService) {}

  @Get('projects/:projectId/comments')
  list(
    @Param('projectId') projectId: string,
    @Query('versionId') versionId?: string,
  ) {
    return this.comments.list(projectId, versionId)
  }

  @Post('projects/:projectId/comments')
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.comments.create(projectId, dto, { isEditorComment: true })
  }

  @Patch('comments/:id/resolve')
  resolve(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.comments.resolve(id, user.id)
  }

  @Patch('comments/:id/unresolve')
  unresolve(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.comments.unresolve(id, user.id)
  }
}
