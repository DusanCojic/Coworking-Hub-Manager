import mongoose from 'mongoose';

export interface SpaceElement {
  spaceId: mongoose.Types.ObjectId;
  type: 'open_space' | 'office' | 'conference_room';
  name: string;
  capacity: number;
  equipment?: string;
}