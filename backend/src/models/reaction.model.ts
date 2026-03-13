import mongoose from 'mongoose';

export interface Reaction {
  memberId: mongoose.Types.ObjectId;
  spaceId: mongoose.Types.ObjectId;
  type: 'like' | 'dislike';
  createdAt: Date;
}
