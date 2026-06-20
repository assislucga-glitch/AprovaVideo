import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { VideosService } from './videos.service'
import { InitUploadDto } from './dto/video.dto'
import { CurrentUser } from '../../common/decorators/current-user.decorator'

@ApiTags('videos')
@ApiBearerAuth()
@Controller()
export class VideosController {
  constructor(private videos: VideosService) {}

  @Get('projects/:projectId/versions')
  listVersions(
    @Param('projectId') projectId: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.videos.listVersions(projectId, user.id)
  }

  @Post('videos/upload/init')
  initUpload(@Body() dto: InitUploadDto, @CurrentUser() user: { id: string }) {
    return this.videos.initUpload(dto, user.id)
  }

  @Get('videos/:id')
  getStatus(@Param('id') id: string) {
    return this.videos.getStatus(id)
  }

  @Patch('projects/:projectId/current-version')
  setCurrentVersion(
    @Param('projectId') projectId: string,
    @Body('versionId') versionId: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.videos.setCurrentVersion(projectId, versionId, user.id)
  }
}
