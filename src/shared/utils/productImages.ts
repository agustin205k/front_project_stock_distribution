import { useEffect, useState } from "react";
import { API_URL, fetchAuth } from "../api/api";
import { KEY_DRAWINGS, type KeyDrawing } from "./drawings";

// Imagen que cada producto tiene en Cloudinary (la que se carga en la
// pantalla Productos) y el asset SVG elegido para ese producto. Sólo se
// lee: acá no se edita ni se elimina nada.
type EntryImage = {
  id: string;
  name: string;
  imageUrl: string | null;
  asset: string | null;
};

type ProductImageApi = {
  _id: string;
  name: string;
  imageUrl?: string | null;
  asset?: string | null;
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
          asset: product.asset ?? null,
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

function findEntry(
  list: EntryImage[],
  id: string | number | undefined,
  name: string,
): EntryImage | null {
  const byId =
    id !== undefined ? list.find((item) => item.id === String(id)) : null;

  return (
    byId ?? list.find((item) => normalize(item.name) === normalize(name)) ?? null
  );
}

// La lista de productos, compartida por los dos hooks de abajo.
function useImagesList(): EntryImage[] {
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

  return list;
}

// Devuelve una función que da la imagen de un producto (por id o, si no
// hay, por nombre), o null si no tiene imagen cargada.
export function useImagesProducts(): (
  id: string | number | undefined,
  name: string,
) => string | null {
  const list = useImagesList();

  return (id, name) => findEntry(list, id, name)?.imageUrl ?? null;
}

// Devuelve una función que da el asset SVG que el producto tiene cargado
// en el back. Si no tiene (o no es un dibujo conocido) devuelve null y
// el que lo usa cae en chooseDrawing(name).
export function useAssetsProducts(): (
  id: string | number | undefined,
  name: string,
) => KeyDrawing | null {
  const list = useImagesList();

  return (id, name) => {
    const asset = findEntry(list, id, name)?.asset;

    if (!asset) return null;

    return (KEY_DRAWINGS as string[]).includes(asset)
      ? (asset as KeyDrawing)
      : null;
  };
}
