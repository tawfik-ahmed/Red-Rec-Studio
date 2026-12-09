import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

export interface UploadedCloudinaryImage {
  url: string;
  publicId: string;
}

@Injectable()
export class CloudinaryService {
  constructor(private readonly configService: ConfigService) {}

  async uploadImage(
    buffer: Buffer,
    folder: string,
    publicId: string,
  ): Promise<UploadedCloudinaryImage> {
    this.configure();
    return new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          overwrite: true,
          invalidate: true,
          resource_type: 'image',
        },
        (error, result) => {
          if (error) {
            reject(new BadGatewayException('Cloudinary image upload failed.'));
            return;
          }
          if (!result?.secure_url || !result.public_id) {
            reject(new BadGatewayException('Cloudinary did not return the image URL.'));
            return;
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );
      upload.end(buffer);
    });
  }

  async deleteImageByUrl(url: string): Promise<void> {
    this.configure();
    const publicId = this.getPublicIdFromUrl(url);
    if (!publicId) return;

    const result = await cloudinary.uploader.destroy(publicId, {
      invalidate: true,
      resource_type: 'image',
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new BadGatewayException('Cloudinary could not delete the image.');
    }
  }

  getPublicIdFromUrl(url: string): string | null {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    if (!cloudName) return null;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return null;
    }

    const prefix = `/${cloudName}/image/upload/`;
    if (parsedUrl.hostname !== 'res.cloudinary.com' || !parsedUrl.pathname.startsWith(prefix)) {
      return null;
    }

    const segments = parsedUrl.pathname.slice(prefix.length).split('/');
    const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));
    if (versionIndex < 0) return null;

    const publicIdSegments = segments.slice(versionIndex + 1);
    const filename = publicIdSegments.pop();
    if (!filename) return null;
    publicIdSegments.push(filename.replace(/\.[^.]+$/, ''));
    return publicIdSegments.join('/');
  }

  private configure(): void {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to upload client and employee photos.',
      );
    }
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }
}
