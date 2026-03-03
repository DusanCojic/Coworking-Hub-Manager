import mongoose from 'mongoose';

export interface Review {
  memberId: mongoose.Types.ObjectId;
  spaceId: mongoose.Types.ObjectId;
  text: string;
  createdAt: Date;
  username: string;
}