const MAX_SIDE = 1280;

/**
 * The page as a white square, image at the top left, as a JPEG for the reader. Gemini places boxes on a square
 * canvas, so on a wide page it drifts down the page; a square image removes that. The result is base64 without the
 * data-URL prefix; coordinates the reader returns are fractions of `side`, see `unpad`.
 */
export async function squareJpeg(src: string): Promise<{ base64: string; mimeType: "image/jpeg" }> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const side = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = Math.min(1, MAX_SIDE / side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(side * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);
  // Throws a SecurityError for a cross-origin image; the exam pages are served from this app.
  return { base64: canvas.toDataURL("image/jpeg", 0.9).split(",")[1], mimeType: "image/jpeg" };
}
