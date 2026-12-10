import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  WorkCategory,
  WorkCategorySchema,
} from './models/work-category.schema';
import { Setting, SettingSchema } from './models/setting.schema';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { WorkCategoriesController } from './work-categories.controller';
import { WorkCategoriesService } from './work-categories.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Setting.name, schema: SettingSchema },
      { name: WorkCategory.name, schema: WorkCategorySchema },
    ]),
  ],
  controllers: [SettingsController, WorkCategoriesController],
  providers: [SettingsService, WorkCategoriesService],
  exports: [SettingsService, WorkCategoriesService],
})
export class SettingsModule {}
