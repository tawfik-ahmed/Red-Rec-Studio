import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Setting } from './schemas/setting.schema';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(Setting)
    private readonly settingRepository: Repository<Setting>,
  ) {}

  findAll() {
    return this.settingRepository.find();
  }

  async setSetting(key: string, value: string | number | boolean): Promise<void> {
    await this.settingRepository.save({
      key,
      value: String(value),
    });
  }

  async deleteSetting(key: string): Promise<void> {
    await this.settingRepository.delete({ key });
  }
}
