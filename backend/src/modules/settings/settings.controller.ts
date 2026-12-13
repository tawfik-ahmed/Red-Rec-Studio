import { Body, Controller, Put } from '@nestjs/common';
import { SetSettingDto } from './dto/setting.dto';
import { SettingsService } from './settings.service';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Put()
  @Roles(UserRole.ADMIN)
  async set(@Body() body: SetSettingDto) {
    await this.settingsService.setSetting(body.key, body.value);
    return { ok: true };
  }
}
