import mongoose, { Schema, Document, Model } from 'mongoose';
import { User } from "../models/user.model";

interface IUserDocument extends Omit<User, '_id'>, Document {}

const userSchema = new Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  profilePicture: { type: String, default: '/uploads/profile_images/default.png' },
  role: { type: String, enum: ['member', 'manager', 'admin'], required: true },
  status: { type: String, enum: ['pending', 'active', 'rejected'], default: 'pending' },
  companyName: { type: String },
  companyAddress: { type: String },
  companyId: { type: String, sparse: true, unique: true },
  pib: { type: String, sparse: true, unique: true }
});

export const UserModel: Model<IUserDocument> = mongoose.model<IUserDocument>('User', userSchema);