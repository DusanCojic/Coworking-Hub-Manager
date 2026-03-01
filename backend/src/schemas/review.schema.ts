import mongoose, { Schema, Document, Model } from 'mongoose';
import { Review } from '../models/review.model';

const reviewSchema = new Schema({
  memberId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  spaceId: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
  text: { type: String, required: true },
  sentiment: { type: String, enum: ['like', 'dislike'], required: true },
  createdAt: { type: Date, default: Date.now },
  username: { type: String, required: true }
});

export const ReviewModel: Model<Review & Document> = mongoose.model<Review & Document>('Review', reviewSchema);