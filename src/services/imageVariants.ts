/** Generate display copies without modifying the original file. */
export async function createImageVariants(file: File): Promise<{ thumbnail: File; display: File }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const encode = async (longestEdge: number): Promise<File> => {
      const scale = Math.min(1, longestEdge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create image display copies.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (result) => result?.type === "image/webp" ? resolve(result) : reject(new Error("Could not encode WebP display copies.")),
        "image/webp", 0.8,
      ));
      return new File([blob], "display.webp", { type: "image/webp" });
    };
    return { thumbnail: await encode(640), display: await encode(1600) };
  } finally {
    bitmap.close();
  }
}
