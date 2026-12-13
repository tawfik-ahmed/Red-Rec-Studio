import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { Client } from '../clients/schemas/client.schema';
import { Employee } from '../employees/schemas/employee.schema';
import { CloudinaryService } from './cloudinary.service';
import { MAX_IMAGE_FILE_SIZE_BYTES } from './photo.constants';

type UploadEntity = 'clients' | 'employees';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);

@Injectable()
export class UploadsService {
  constructor(
    @InjectRepository(Client)
    private readonly clientRepository: Repository<Client>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async uploadPhoto(entityName: string, id: number, file: Express.Multer.File) {
    const entity = this.parseEntity(entityName);
    this.validatePhoto(file);

    const previousUrl = await this.getPhotoUrl(entity, id);
    const folder = `redrec/uploads/${entity}`;
    const publicId = `${entity === 'clients' ? 'client' : 'employee'}-${id}`;
    const uploaded = await this.cloudinaryService.uploadImage(
      file.buffer,
      folder,
      publicId,
    );
    const result = await this.savePhotoUrl(entity, id, uploaded.url);
    if (result.affected === 0) {
      await this.cloudinaryService.deleteImageByUrl(uploaded.url);
      throw new NotFoundException(
        `${entity === 'clients' ? 'Client' : 'Employee'} not found`,
      );
    }

    if (previousUrl) {
      const previousPublicId =
        this.cloudinaryService.getPublicIdFromUrl(previousUrl);
      if (previousPublicId && previousPublicId !== uploaded.publicId) {
        await this.cloudinaryService.deleteImageByUrl(previousUrl);
      }
    }
    return { url: uploaded.url };
  }

  async uploadPendingPhoto(entityName: string, file: Express.Multer.File) {
    const entity = this.parseEntity(entityName);
    this.validatePhoto(file);
    const uploaded = await this.cloudinaryService.uploadImage(
      file.buffer,
      'redrec/uploads',
      `${entity}/pending-${randomUUID()}`,
    );
    return { url: uploaded.url };
  }

  async deletePendingPhoto(entityName: string, url: string) {
    const entity = this.parseEntity(entityName);
    const publicId = this.cloudinaryService.getPublicIdFromUrl(url || '');
    if (!publicId || !publicId.includes(`${entity}/pending-`)) {
      throw new BadRequestException(
        'The URL is not a pending photo for this entity',
      );
    }
    await this.cloudinaryService.deleteImageByUrl(url);
    return { ok: true };
  }

  async deletePhoto(entityName: string, id: number) {
    const entity = this.parseEntity(entityName);
    const photoUrl = await this.getPhotoUrl(entity, id);
    if (photoUrl) await this.cloudinaryService.deleteImageByUrl(photoUrl);
    await this.savePhotoUrl(entity, id, '');
    return { ok: true };
  }

  private parseEntity(entity: string): UploadEntity {
    if (entity === 'clients' || entity === 'employees') return entity;
    throw new BadRequestException(
      'Photos can only be uploaded for clients or employees',
    );
  }

  private validatePhoto(file: Express.Multer.File): void {
    if (!file) throw new BadRequestException('No file uploaded');
    if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
      throw new BadRequestException('Photo must be 1 MB or smaller');
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Only PNG, JPEG, WebP, or SVG images are allowed',
      );
    }
  }

  private async getPhotoUrl(
    entity: UploadEntity,
    id: number,
  ): Promise<string> {
    if (entity === 'clients') {
      const client = await this.clientRepository.findOne({
        where: { id },
        select: { id: true, logo_url: true },
      });
      if (!client) throw new NotFoundException('Client not found');
      return client.logo_url || '';
    }

    const employee = await this.employeeRepository.findOne({
      where: { id },
      select: { id: true, photo_url: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee.photo_url || '';
  }

  private savePhotoUrl(entity: UploadEntity, id: number, url: string) {
    if (entity === 'clients') {
      return this.clientRepository.update({ id }, { logo_url: url });
    }
    return this.employeeRepository.update({ id }, { photo_url: url });
  }
}
