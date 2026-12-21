import { useEffect, useState } from "react";
import { API_URL, fetchAuth } from "../api/api";

// Imagen que cada producto tiene en Cloudinary (la que se carga en la
// pantalla Productos). Sólo se lee: acá no se edita ni se elimina nada.
type EntryImage = {
  id: string;
  name: string;
  imageUrl: string | null;
};

type ProductImageApi = {
  _id: string;
  name: string;
  imageUrl?: string | null;
};

// La lista se reutiliza unos segundos para no pedirla una vez por cada
// imagen que se muestra.
const VALIDITY_MS = 30_000;

let inCache: Promise<EntryImage[]> | null = null;
let orderIn = 0;

function loadImages(): Promise<EntryImage[]> {
  if (!inCache || Date.now() - orderIn > VALIDITY_MS) {
    orderIn = Date.now();
    inCache = fetchAuth(`${API_URL}/products`)
      .then(async (response) => {
        if (!response.ok) return [];

        const products = (await response.json()) as ProductImageApi[];

        return products.map((product) => ({
          id: String(product._id),
          name: product.name,
          imageUrl: product.imageUrl ?? null,
        }));
      })
      .catch(() => {
        inCache = null;

        return [];
      });
  }

  return inCache;
}

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

// Devuelve una función que da la imagen de un producto (por id o, si no
// hay, por nombre), o null si no tiene imagen cargada.
export function useImagesProducts(): (
  id: string | number | undefined,
  name: string,
) => string | null {
  const [list, setList] = useState<EntryImage[]>([]);

  useEffect(() => {
    let active = true;

    void loadImages().then((result) => {
      if (active) setList(result);
    });

    return () => {
      active = false;
    };
  }, []);

  return (id, name) => {
    const byId =
      id !== undefined ? list.find((item) => item.id === String(id)) : null;
    const found =
      byId ??
      list.find((item) => normalize(item.name) === normalize(name));

    return found?.imageUrl ?? null;
  };
}
