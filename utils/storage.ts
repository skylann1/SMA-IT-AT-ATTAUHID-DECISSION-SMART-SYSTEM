import { supabase } from "@/lib/supabase";

/**
 * Uploads a file to Supabase Storage and returns the public URL.
 * @param file The file to upload (File or Blob)
 * @param bucket The name of the bucket (default: "images")
 * @param path The path inside the bucket (optional)
 * @returns The public URL of the uploaded file
 */
export async function uploadToSupabase(
  file: File | Blob,
  bucket: string = "images",
  path?: string
): Promise<string> {
  // Generate a unique filename if path is not provided
  const fileExt = file instanceof File ? file.name.split(".").pop() : "png";
  const fileName = path || `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: true,
    });

  if (error) {
    throw new Error(`Upload to Supabase failed: ${error.message}`);
  }

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from(bucket)
    .getPublicUrl(data.path);

  return publicUrl;
}
