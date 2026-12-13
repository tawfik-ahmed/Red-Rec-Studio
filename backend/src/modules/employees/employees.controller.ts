import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Patch,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { EmployeesService } from './employees.service';
import {
  CreateEmployeeAccountDto,
  SaveEmployeeDto,
  UpdateOwnEmployeePhoneDto,
  UpdateSalaryDto,
} from './dto/employee.dto';
import { Roles } from '../auth/auth.decorators';
import { AuthenticatedRequest } from '../auth/auth.guard';
import { UserRole } from '../auth/schemas/user.schema';
import { MAX_IMAGE_FILE_SIZE_BYTES } from '../uploads/photo.constants';

@Controller('employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Post('with-account')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_FILE_SIZE_BYTES },
    }),
  )
  createWithAccount(
    @Body() body: CreateEmployeeAccountDto,
    @UploadedFile() photo: Express.Multer.File | undefined,
    @Query('month') month?: string,
  ) {
    return this.employeesService.createWithAccount(body, photo, month);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: SaveEmployeeDto, @Query('month') month?: string) {
    return this.employeesService.saveEmployee(body, month);
  }

  @Patch('me/phone')
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  updateOwnPhone(
    @Body() body: UpdateOwnEmployeePhoneDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const employeeId = request.user.employee?.id;
    if (typeof employeeId !== 'number') {
      throw new ForbiddenException('Your account is not linked to an employee.');
    }
    return this.employeesService.updateEmployeePhone(employeeId, body.phone);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveEmployeeDto,
    @Query('month') month?: string,
  ) {
    return this.employeesService.saveEmployee({ ...body, id }, month);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    await this.employeesService.deleteEmployee(id, request.user);
    return { ok: true };
  }
}

@Controller('salaries')
export class SalariesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Put()
  @Roles(UserRole.ADMIN)
  update(@Body() body: UpdateSalaryDto) {
    return this.employeesService.updateSalary(body);
  }
}
