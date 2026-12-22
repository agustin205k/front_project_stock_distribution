import Drawing from "./Drawing";
import { chooseDrawing } from "../utils/drawings";
import { useAssetsProducts, useImagesProducts } from "../utils/productImages";

type ImageProductProps = {
  name: string;
  productId?: string | number;
};

// Muestra la imagen del producto (la de Productos). Si no tiene imagen,
// el asset que tiene cargado en el back y, si tampoco, el dibujo que
// corresponde a su nombre.
function ImageProduct({ name, productId }: ImageProductProps) {
  const imageOf = useImagesProducts();
  const assetOf = useAssetsProducts();
  const url = imageOf(productId, name);

  if (url) {
    return <img className="tarjeta-dibujo imagen-producto" src={url} alt="" />;
  }

  const asset = assetOf(productId, name) ?? chooseDrawing(name);

  return <Drawing drawing={asset} />;
}

export default ImageProduct;
