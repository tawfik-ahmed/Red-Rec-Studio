import { Body, Controller, Delete, Param, Post } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';
import { CreateWorkCategoryDto } from './dto/work-category.dto';
import { WorkCategoriesService } from './work-categories.service';

@Controller('work-categories')
export class WorkCategoriesController {
  constructor(
    private readonly workCategoriesService: WorkCategoriesService,
  ) {}

  @Roles(UserRole.ADMIN)
  @Post()
  create(@Body() body: CreateWorkCategoryDto) {
    return this.workCategoriesService.create(body);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.workCategoriesService.delete(id);
  }
}
