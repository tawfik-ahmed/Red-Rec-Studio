import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Setting } from './schemas/setting.schema';
import { WorkCategory } from './schemas/work-category.schema';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { WorkCategoriesController } from './work-categories.controller';
import { WorkCategoriesService } from './work-categories.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Setting, WorkCategory]),
  ],
  controllers: [SettingsController, WorkCategoriesController],
  providers: [SettingsService, WorkCategoriesService],
  exports: [SettingsService, WorkCategoriesService],
})
export class SettingsModule {}
