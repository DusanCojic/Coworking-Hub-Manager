import mongoose, { Schema, Document, Model } from 'mongoose';
import { Space } from '../models/space.model';

const spaceSchema = new Schema({
  name: { type: String, required: true },
  city: { type: String, required: true },
  address: { type: String, required: true },
  description: { type: String, required: true },
  managerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  companyName: { type: String, required: true },
  pricePerHour: { type: Number, required: true },
  maxViolations: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'active'], default: 'pending' },
  location: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  mainImage: { type: String, required: true },
  gallery: [{ type: String }],
  likes: { type: Number, default: 0 },
  dislikes: { type: Number, default: 0 }
});

export const SpaceModel: Model<Space & Document> = mongoose.model<Space & Document>('Space', spaceSchema);