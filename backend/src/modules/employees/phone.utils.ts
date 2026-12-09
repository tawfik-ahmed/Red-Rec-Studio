import { BadRequestException } from '@nestjs/common';

const EGYPTIAN_MOBILE_NUMBER = /^1[0125]\d{8}$/;

export function normalizeEgyptianMobilePhone(phone: string): string {
  const trimmedPhone = phone.trim();
  if (!trimmedPhone) return '';
  const compactPhone = trimmedPhone.replace(/[\s().-]/g, '');

  let nationalNumber: string;
  if (compactPhone.startsWith('+20')) {
    nationalNumber = compactPhone.slice(3);
  } else if (compactPhone.startsWith('0020')) {
    nationalNumber = compactPhone.slice(4);
  } else if (compactPhone.startsWith('0')) {
    nationalNumber = compactPhone.slice(1);
  } else {
    throw new BadRequestException(
      'Phone number must be a valid Egyptian mobile number.',
    );
  }

  if (!EGYPTIAN_MOBILE_NUMBER.test(nationalNumber)) {
    throw new BadRequestException(
      'Phone number must be a valid Egyptian mobile number.',
    );
  }

  return `+20${nationalNumber}`;
}
