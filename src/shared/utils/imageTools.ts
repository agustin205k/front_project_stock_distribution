// Achica una foto antes de subirla. Las fotos del celular pesan varios MB;
// la foto de una casa se ve bien con unos 1280 px de lado, y así sube rápido
// (y entra en el máximo de 4 MB del servidor).
export async function reduceImage(
  file: File,
  sideMax = 1280,
  quality = 0.8,
): Promise<File> {
  const image = await createImageBitmap(file);

  try {
    const scale = Math.min(1, sideMax / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("SIN-LIENZO");
    }

    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolver) =>
      canvas.toBlob(resolver, "image/jpeg", quality),
    );

    if (!blob) {
      throw new Error("SIN-IMAGEN");
    }

    return new File([blob], "casa.jpg", { type: "image/jpeg" });
  } finally {
    image.close();
  }
}
