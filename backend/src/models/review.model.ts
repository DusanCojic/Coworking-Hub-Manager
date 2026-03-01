import mongoose from 'mongoose';

export interface Review {
  memberId: mongoose.Types.ObjectId;
  spaceId: mongoose.Types.ObjectId;
  text: string;
  sentiment: 'like' | 'dislike';
  createdAt: Date;
  username: string;
}