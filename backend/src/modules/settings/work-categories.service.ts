import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import {
  WorkCategory,
  WorkCategoryDocument,
} from './models/work-category.schema';
import { SettingsService } from './settings.service';
import { DEFAULT_WORK_CATEGORIES } from './work-category-defaults';

interface WorkCategoryInput {
  name: string;
  responsibilities: string;
}

@Injectable()
export class WorkCategoriesService implements OnModuleInit {
  private readonly logger = new Logger(WorkCategoriesService.name);

  constructor(
    @InjectModel(WorkCategory.name)
    private readonly workCategoryModel: Model<WorkCategoryDocument>,
    private readonly settingsService: SettingsService,
  ) {}

  async onModuleInit(): Promise<void> {
    if ((await this.workCategoryModel.countDocuments().exec()) > 0) {
      await this.settingsService.deleteSetting('work_categories');
      return;
    }

    const settings = await this.settingsService.findAll();
    const legacyValue = settings.find(
      (setting) => setting.key === 'work_categories',
    )?.value;
    const categories = this.readLegacyCategories(legacyValue);
    await this.workCategoryModel.insertMany(
      categories.map((category, order) => ({
        ...category,
        name_key: category.name.toLowerCase(),
        order,
      })),
    );
    await this.settingsService.deleteSetting('work_categories');
  }

  async findAll() {
    const categories = await this.workCategoryModel
      .find()
      .sort({ order: 1, _id: 1 })
      .lean()
      .exec();
    return categories.map((category) => ({
      id: category._id.toString(),
      name: category.name,
      responsibilities: category.responsibilities,
    }));
  }

  async create(input: WorkCategoryInput) {
    const name = input.name.trim();
    const responsibilities = input.responsibilities.trim();
    if (!name || !responsibilities) {
      throw new BadRequestException(
        'Work category name and responsibilities are required.',
      );
    }

    const categoryExists = await this.workCategoryModel.exists({
      name_key: name.toLowerCase(),
    });
    if (categoryExists) {
      throw new ConflictException('A work category with that name already exists.');
    }

    let category: WorkCategoryDocument;
    try {
      category = await this.workCategoryModel.create({
        name,
        name_key: name.toLowerCase(),
        responsibilities,
        order: await this.workCategoryModel.countDocuments().exec(),
      });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException(
          'A work category with that name already exists.',
        );
      }
      throw error;
    }
    return {
      id: category.id,
      name: category.name,
      responsibilities: category.responsibilities,
    };
  }

  async delete(id: string) {
    if (!isValidObjectId(id)) {
      throw new BadRequestException('Invalid work category id.');
    }

    const category = await this.workCategoryModel.findById(id).exec();
    if (!category) throw new NotFoundException('Work category not found.');

    if ((await this.workCategoryModel.countDocuments().exec()) <= 1) {
      throw new BadRequestException(
        'At least one work category must remain.',
      );
    }

    await category.deleteOne();
    await this.workCategoryModel
      .updateMany({ order: { $gt: category.order } }, { $inc: { order: -1 } })
      .exec();
    return { ok: true };
  }

  private readLegacyCategories(value?: string): WorkCategoryInput[] {
    if (value) {
      try {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed)) {
          const validCategories = parsed.filter(
            (category): category is WorkCategoryInput =>
              category !== null &&
              typeof category === 'object' &&
              typeof category.name === 'string' &&
              typeof category.responsibilities === 'string' &&
              category.name.trim().length > 0 &&
              category.responsibilities.trim().length > 0,
          );
          const uniqueCategories = this.uniqueByName(validCategories);
          if (uniqueCategories.length > 0) return uniqueCategories;
        }
        this.logger.warn(
          'Ignoring invalid legacy work categories; seeding the default categories.',
        );
      } catch (error) {
        this.logger.warn(
          `Unable to parse legacy work categories; seeding defaults: ${String(error)}`,
        );
      }
    }
    return DEFAULT_WORK_CATEGORIES;
  }

  private uniqueByName(categories: WorkCategoryInput[]): WorkCategoryInput[] {
    const seen = new Set<string>();
    return categories
      .map((category) => ({
        name: category.name.trim(),
        responsibilities: category.responsibilities.trim(),
      }))
      .filter((category) => {
        const key = category.name.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }
}
