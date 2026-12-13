import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WorkCategory } from './schemas/work-category.schema';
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
    @InjectRepository(WorkCategory)
    private readonly workCategoryRepository: Repository<WorkCategory>,
    private readonly settingsService: SettingsService,
  ) {}

  async onModuleInit(): Promise<void> {
    if ((await this.workCategoryRepository.count()) > 0) {
      await this.settingsService.deleteSetting('work_categories');
      return;
    }

    const settings = await this.settingsService.findAll();
    const legacyValue = settings.find(
      (setting) => setting.key === 'work_categories',
    )?.value;
    const categories = this.readLegacyCategories(legacyValue);
    await this.workCategoryRepository.insert(
      categories.map((category, order) => ({
        ...category,
        name_key: category.name.toLowerCase(),
        order,
      })),
    );
    await this.settingsService.deleteSetting('work_categories');
  }

  async findAll() {
    const categories = await this.workCategoryRepository.find({
      order: { order: 'ASC', id: 'ASC' },
    });
    return categories.map((category) => ({
      id: String(category.id),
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

    const name_key = name.toLowerCase();
    if (await this.workCategoryRepository.existsBy({ name_key })) {
      throw new ConflictException(
        'A work category with that name already exists.',
      );
    }

    try {
      const category = await this.workCategoryRepository.save(
        this.workCategoryRepository.create({
          name,
          name_key,
          responsibilities,
          order: await this.workCategoryRepository.count(),
        }),
      );
      return {
        id: String(category.id),
        name: category.name,
        responsibilities: category.responsibilities,
      };
    } catch (error) {
      if (this.isDuplicateEntry(error)) {
        throw new ConflictException(
          'A work category with that name already exists.',
        );
      }
      throw error;
    }
  }

  async delete(id: string) {
    const categoryId = Number(id);
    if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
      throw new BadRequestException('Invalid work category id.');
    }

    const category = await this.workCategoryRepository.findOneBy({
      id: categoryId,
    });
    if (!category) throw new NotFoundException('Work category not found.');

    const count = await this.workCategoryRepository.count();
    if (count <= 1) {
      throw new BadRequestException('At least one work category must remain.');
    }

    await this.workCategoryRepository.manager.transaction(async (manager) => {
      await manager.delete(WorkCategory, { id: categoryId });
      await manager
        .createQueryBuilder()
        .update(WorkCategory)
        .set({ order: () => '`order` - 1' })
        .where('`order` > :order', { order: category.order })
        .execute();
    });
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

  private isDuplicateEntry(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ER_DUP_ENTRY'
    );
  }
}
