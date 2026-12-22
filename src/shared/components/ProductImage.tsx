import Drawing from "./Drawing";
import { chooseDrawing } from "../utils/drawings";
import { useImagesProducts } from "../utils/productImages";

type ImageProductProps = {
  name: string;
  productId?: string | number;
};

// Muestra la imagen del producto (la de Productos). Si el producto no
// tiene imagen, queda el dibujo de siempre.
function ImageProduct({ name, productId }: ImageProductProps) {
  const imageOf = useImagesProducts();
  const url = imageOf(productId, name);

  if (!url) return <Drawing drawing={chooseDrawing(name)} />;

  return <img className="tarjeta-dibujo imagen-producto" src={url} alt="" />;
}

export default ImageProduct;
