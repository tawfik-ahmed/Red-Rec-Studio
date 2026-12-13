import {
  Controller,
  Body,
  Delete,
  ForbiddenException,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { UploadsService } from './uploads.service';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';
import { MAX_IMAGE_FILE_SIZE_BYTES } from './photo.constants';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post(':entity/photo')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_FILE_SIZE_BYTES },
    }),
  )
  uploadPendingPhoto(
    @Param('entity') entity: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.uploadsService.uploadPendingPhoto(entity, file);
  }

  @Delete(':entity/photo')
  @Roles(UserRole.ADMIN)
  deletePendingPhoto(
    @Param('entity') entity: string,
    @Body('url') url: string,
  ) {
    return this.uploadsService.deletePendingPhoto(entity, url);
  }

  @Post(':entity/:id/photo')
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_FILE_SIZE_BYTES },
    }),
  )
  uploadPhoto(
    @Param('entity') entity: string,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @Req() request: AuthenticatedRequest,
  ) {
    this.assertPhotoAccess(entity, id, request);
    return this.uploadsService.uploadPhoto(entity, id, file);
  }

  @Delete(':entity/:id/photo')
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  deletePhoto(
    @Param('entity') entity: string,
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    this.assertPhotoAccess(entity, id, request);
    return this.uploadsService.deletePhoto(entity, id);
  }

  private assertPhotoAccess(
    entity: string,
    id: number,
    request: AuthenticatedRequest,
  ): void {
    if (request.user.role !== UserRole.MEMBER) return;
    if (entity !== 'employees' || request.user.employee?.id !== id) {
      throw new ForbiddenException('You can only manage your own employee photo.');
    }
  }
}
