import mongoose, { Schema, Document, Model } from 'mongoose';
import { SpaceElement } from '../models/space-element.model';

const spaceElementSchema = new Schema({
  spaceId: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
  type: { type: String, enum: ['open_space', 'office', 'conference_room'], required: true },
  name: { type: String, required: true },
  capacity: { type: Number, required: true },
  equipment: { type: String, maxlength: 300 }
});

spaceElementSchema.index({ spaceId: 1, name: 1 }, { unique: true });

export const SpaceElementModel: Model<SpaceElement & Document> = mongoose.model<SpaceElement & Document>('SpaceElement', spaceElementSchema);