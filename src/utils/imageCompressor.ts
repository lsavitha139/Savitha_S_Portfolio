/**
 * Utility to compress images in browser before saving to localStorage / server.
 * Resizes large high-resolution photos down to web-friendly dimensions
 * and compresses JPEG quality to ensure it fits easily into browser storage (~30KB-80KB).
 */
export function compressImage(
  file: File,
  maxWidth = 500,
  maxHeight = 500,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const resultStr = event.target?.result as string;
      if (!resultStr) {
        reject(new Error("Empty image data"));
        return;
      }

      const img = new Image();
      img.src = resultStr;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(resultStr);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedBase64 = canvas.toDataURL("image/jpeg", quality);
        resolve(compressedBase64);
      };

      img.onerror = () => {
        // Fallback to uncompressed base64 if image decoding fails
        resolve(resultStr);
      };
    };

    reader.onerror = (err) => reject(err);
  });
}
