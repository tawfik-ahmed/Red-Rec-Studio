import { ValueTransformer } from 'typeorm';

export const decimalNumberTransformer: ValueTransformer = {
  to(value: number | null): number | null {
    return value;
  },
  from(value: string | number | null): number | null {
    return value === null ? null : Number(value);
  },
};
