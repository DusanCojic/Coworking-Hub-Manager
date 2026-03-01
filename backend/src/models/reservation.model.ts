import mongoose from 'mongoose';

export interface Reservation {
  memberId: mongoose.Types.ObjectId;
  spaceId: mongoose.Types.ObjectId;
  elementId: mongoose.Types.ObjectId;
  startTime: Date;
  endTime: Date;
  status: 'pending' | 'confirmed' | 'canceled' | 'no_show';
}