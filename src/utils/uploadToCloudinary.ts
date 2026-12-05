import cloudinary from '../config/cloudinary';

export const uploadToCloudinary = async (
  input: Buffer | string,
  folderName: string
): Promise<string> => {
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new Error('Cloudinary environment variables are missing');
  }

  let dataUri: string;

  if (typeof input === 'string') {
    dataUri = input.startsWith('data:')
      ? input
      : `data:image/jpeg;base64,${input}`;
  } else {
    let mime = 'image/jpeg';
    if (input[0] === 0x89 && input[1] === 0x50) mime = 'image/png';
    if (input[0] === 0x47 && input[1] === 0x49) mime = 'image/gif';
    if (input[0] === 0x52 && input[1] === 0x49) mime = 'image/webp';
    dataUri = `data:${mime};base64,${input.toString('base64')}`;
  }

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