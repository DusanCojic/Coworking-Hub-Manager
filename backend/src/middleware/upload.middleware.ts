import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { RequestHandler } from 'express';

const MIN_PROFILE_IMAGE_SIZE = 100;
const MAX_PROFILE_IMAGE_SIZE = 300;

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

function getImageDimensions(fileBuffer: Buffer): { width: number; height: number } {
    // PNG
    if (fileBuffer.length >= 24 && fileBuffer.toString('hex', 0, 8) === '89504e470d0a1a0a') {
        return {
            width: fileBuffer.readUInt32BE(16),
            height: fileBuffer.readUInt32BE(20)
        };
    }

    // JPEG
    if (fileBuffer.length >= 4 && fileBuffer[0] === 0xff && fileBuffer[1] === 0xd8) {
        let offset = 2;
        while (offset < fileBuffer.length) {
            if (fileBuffer[offset] !== 0xff) {
                offset++;
                continue;
            }

            const marker = fileBuffer[offset + 1];
            const markerHasDimensions = [
                0xc0, 0xc1, 0xc2, 0xc3,
                0xc5, 0xc6, 0xc7,
                0xc9, 0xca, 0xcb,
                0xcd, 0xce, 0xcf
            ].includes(marker);

            if (markerHasDimensions) {
                return {
                    height: fileBuffer.readUInt16BE(offset + 5),
                    width: fileBuffer.readUInt16BE(offset + 7)
                };
            }

            if (marker === 0xd9 || marker === 0xda) {
                break;
            }

            const segmentLength = fileBuffer.readUInt16BE(offset + 2);
            offset += 2 + segmentLength;
        }
    }

    // GIF
    if (fileBuffer.length >= 10 && (fileBuffer.toString('ascii', 0, 6) === 'GIF87a' || fileBuffer.toString('ascii', 0, 6) === 'GIF89a')) {
        return {
            width: fileBuffer.readUInt16LE(6),
            height: fileBuffer.readUInt16LE(8)
        };
    }

    throw new Error('Nepodržan ili neispravan format slike.');
}

export const validateProfileImageDimensions: RequestHandler = async (req, res, next) => {
    if (!req.file?.path) {
        return next();
    }

    try {
        const imageBuffer = await fs.promises.readFile(req.file.path);
        const { width, height } = getImageDimensions(imageBuffer);

        const invalidDimensions =
            width < MIN_PROFILE_IMAGE_SIZE ||
            height < MIN_PROFILE_IMAGE_SIZE ||
            width > MAX_PROFILE_IMAGE_SIZE ||
            height > MAX_PROFILE_IMAGE_SIZE;

        if (invalidDimensions) {
            await fs.promises.unlink(req.file.path).catch(() => null);
            return res.status(400).json({
                message: `Dimenzije slike moraju biti između ${MIN_PROFILE_IMAGE_SIZE}x${MIN_PROFILE_IMAGE_SIZE} i ${MAX_PROFILE_IMAGE_SIZE}x${MAX_PROFILE_IMAGE_SIZE} piksela.`
            });
        }

        next();
    }
    catch {
        await fs.promises.unlink(req.file.path).catch(() => null);
        return res.status(400).json({
            message: 'Nepodržan ili neispravan format slike.'
        });
    }
};

export const profileUpload = multer({ storage: makeStorage('profile_images') });
export const spaceUpload = multer({ storage: makeStorage('space_images') });
