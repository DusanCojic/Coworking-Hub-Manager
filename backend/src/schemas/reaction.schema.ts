import mongoose, { Schema, Document, Model } from 'mongoose';
import { Reaction } from '../models/reaction.model';

const reactionSchema = new Schema({
  memberId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  spaceId: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
  type: { type: String, enum: ['like', 'dislike'], required: true },
  createdAt: { type: Date, default: Date.now }
});

export const ReactionModel: Model<Reaction & Document> = mongoose.model<Reaction & Document>('Reaction', reactionSchema);
