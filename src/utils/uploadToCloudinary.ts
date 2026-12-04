import cloudinary from '../config/cloudinary';

export const uploadToCloudinary = (
  fileBuffer: Buffer,
  folderName: string
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: folderName,
        resource_type: 'image',
        transformation: [{ width: 800, crop: 'limit', quality: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url) {
          return reject(new Error('Failed to get image URL from Cloudinary'));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(fileBuffer);
  });
};