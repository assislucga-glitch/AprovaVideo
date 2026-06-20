import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { ProjectsService } from './projects.service'
import { CreateProjectDto, UpdateProjectDto, ProjectQueryDto } from './dto/project.dto'
import { CurrentUser } from '../../common/decorators/current-user.decorator'

@ApiTags('projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private projects: ProjectsService) {}

  @Get()
  list(@CurrentUser() u: { id: string }, @Query() q: ProjectQueryDto) {
    return this.projects.list(u.id, q)
  }

  @Get('stats')
  stats(@CurrentUser() u: { id: string }) {
    return this.projects.stats(u.id)
  }

  @Get(':id')
  get(@CurrentUser() u: { id: string }, @Param('id') id: string) {
    return this.projects.get(u.id, id)
  }

  @Post()
  create(@CurrentUser() u: { id: string }, @Body() dto: CreateProjectDto) {
    return this.projects.create(u.id, dto)
  }

  @Patch(':id')
  update(
    @CurrentUser() u: { id: string },
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(u.id, id, dto)
  }

  @Patch(':id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@CurrentUser() u: { id: string }, @Param('id') id: string) {
    return this.projects.archive(u.id, id)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@CurrentUser() u: { id: string }, @Param('id') id: string) {
    return this.projects.delete(u.id, id)
  }

  @Post(':id/regenerate-link')
  regenerateLink(@CurrentUser() u: { id: string }, @Param('id') id: string) {
    return this.projects.regenerateLink(u.id, id)
  }

  // Comentários do projeto (delegado ao CommentsModule via imports)
  // Versões do projeto (delegado ao VideosModule via imports)
}
