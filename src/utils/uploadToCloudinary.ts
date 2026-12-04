import cloudinary from '../config/cloudinary';

export const uploadToCloudinary = async (
  fileBuffer: Buffer,
  folderName: string
): Promise<string> => {
  // Detect simple mime from magic bytes
  let mime = 'image/jpeg';
  if (fileBuffer[0] === 0x89 && fileBuffer[1] === 0x50) mime = 'image/png';
  if (fileBuffer[0] === 0x47 && fileBuffer[1] === 0x49) mime = 'image/gif';
  if (fileBuffer[0] === 0x52 && fileBuffer[1] === 0x49) mime = 'image/webp';

  const dataUri = `data:${mime};base64,${fileBuffer.toString('base64')}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder: folderName,
    resource_type: 'image',
    transformation: [{ width: 800, crop: 'limit', quality: 'auto' }],
  });

  if (!result?.secure_url) {
    throw new Error('Failed to get image URL from Cloudinary');
  }
  return result.secure_url;
};