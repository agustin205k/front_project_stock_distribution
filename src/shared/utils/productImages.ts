import { useEffect, useState } from "react";
import { API_URL, fetchAuth } from "../api/api";
import { KEY_DRAWINGS, type KeyDrawing } from "./drawings";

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

export function useImagesProducts(): (
  id: string | number | undefined,
  name: string,
) => string | null {
  const list = useImagesList();

  return (id, name) => findEntry(list, id, name)?.imageUrl ?? null;
}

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
