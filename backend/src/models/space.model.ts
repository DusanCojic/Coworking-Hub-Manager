import mongoose from 'mongoose';

export interface Space {
  _id?: string;
  name: string;
  city: string;
  address: string;
  description: string;
  managerId: mongoose.Types.ObjectId;
  companyName: string;
  pricePerHour: number;
  maxViolations: number;
  status: 'pending' | 'active';
  location: { lat: number; lng: number };
  mainImage: string;
  gallery: string[];
  likes: number;
  dislikes: number;
}