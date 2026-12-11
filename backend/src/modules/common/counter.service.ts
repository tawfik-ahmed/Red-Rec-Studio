import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Counter, CounterDocument } from './models/counter.schema';

@Injectable()
export class CounterService {
  constructor(
    @InjectModel(Counter.name) private readonly counterModel: Model<CounterDocument>,
  ) {}

  async nextId(sequenceName: string): Promise<number> {
    const counter = await this.counterModel
      .findOneAndUpdate(
        { _id: sequenceName },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' },
      )
      .lean();
    return counter.seq;
  }

  findAll() {
    return this.counterModel.find().lean();
  }
}
