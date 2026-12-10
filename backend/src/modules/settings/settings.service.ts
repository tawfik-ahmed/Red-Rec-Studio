import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Setting, SettingDocument } from './models/setting.schema';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(Setting.name) private readonly settingModel: Model<SettingDocument>,
  ) {}

  findAll() {
    return this.settingModel.find().lean();
  }

  async setSetting(key: string, value: string | number | boolean): Promise<void> {
    await this.settingModel.findOneAndUpdate(
      { key },
      { $set: { key, value: String(value) } },
      { upsert: true },
    );
  }

  async deleteSetting(key: string): Promise<void> {
    await this.settingModel.deleteOne({ key });
  }
}
