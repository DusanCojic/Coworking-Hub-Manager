import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';

// helper to build storage with dynamic directory
function makeStorage(subfolder: string): multer.StorageEngine {
    return multer.diskStorage({
        destination: (req, file, cb) => {
            // ensure the folder exists
            const uploadPath = path.join(__dirname, '../../uploads', subfolder);
            fs.mkdirSync(uploadPath, { recursive: true });
            cb(null, uploadPath);
        },
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname);
            const randomName = crypto.randomBytes(16).toString('hex') + ext;
            cb(null, randomName);
        }
    });
}

export const profileUpload = multer({ storage: makeStorage('profile_images') });
export const spaceUpload = multer({ storage: makeStorage('space_images') });
