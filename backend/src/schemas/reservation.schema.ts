import mongoose, { Schema, Document, Model } from 'mongoose';
import { Reservation } from '../models/reservation.model';

const reservationSchema = new Schema({
  memberId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  spaceId: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
  elementId: { type: Schema.Types.ObjectId, ref: 'SpaceElement', required: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'confirmed', 'canceled', 'no_show'], 
    default: 'pending' 
  }
});

export const ReservationModel: Model<Reservation & Document> = mongoose.model<Reservation & Document>('Reservation', reservationSchema);