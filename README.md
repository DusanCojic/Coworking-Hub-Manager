# Coworking Hub Manager

This repository contains two parts:

- `backend/`: Express/MongoDB REST API
- `frontend/`: Angular client application

## File Uploads

Images can be uploaded by the frontend using `multipart/form-data` requests. Uploaded files are stored under `backend/uploads`:

- **Profile pictures**: `uploads/profile_images`  
  Send the file under field name `profileImage` when calling `POST /api/users/register` or `PUT /api/users/update`.

- **Space pictures**: `uploads/space_images`  
  When creating a space (`POST /api/spaces/create`) send:
  - one file under field `mainImage` (required)
  - zero or more files under field `gallery` (max 10 allowed)

Each file is given a random name to avoid conflicts. The server serves the directory statically at `/uploads`, so saved URLs look like `/uploads/profile_images/abcd1234.jpg`.

The `uploads` folder is ignored by git and is created automatically by the middleware.
