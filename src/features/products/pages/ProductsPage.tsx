import { useEffect, useRef, useState } from "react";
import {
  Card,
  Form,
  Button,
  Alert,
  Modal,
  Spinner,
} from "react-bootstrap";
import MoneyInput from "../../../shared/components/MoneyInput";
import Drawing from "../../../shared/components/Drawing";
import {
  KEY_DRAWINGS,
  chooseDrawing,
  type KeyDrawing,
} from "../../../shared/utils/drawings";
import { API_URL as API_BASE, isAdmin, fetchAuth, getUser } from "../../../shared/api/api";

const API_URL = `${API_BASE}/products`;

const MAX_BYTES_IMAGE = 4 * 1024 * 1024;
const TYPES_IMAGE_ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Nombre visible de cada asset para el selector del formulario.
const LABEL_ASSET: Record<KeyDrawing, string> = {
  agua: "Agua",
  soda: "Soda",
  bidon12: "Bidón 12 L",
  bidon20: "Bidón 20 L",
  natural: "Dispenser natural",
  frio: "Dispenser frío",
  gas: "Gas",
};

type Product = {
  id: string;
  name: string;
  price: number;
  image?: string | null;
  asset?: string | null;
};

type ProductApi = {
  _id: string;
  name: string;
  price: number;
  active: boolean;
  imageUrl?: string;
  asset?: string | null;
};

// Asset del producto: el que tiene cargado en el back si es un dibujo
// conocido; si no, el que corresponde a su nombre.
function assetOfProduct(product: Product): KeyDrawing {
  const asset = product.asset;

  if (asset && (KEY_DRAWINGS as string[]).includes(asset)) {
    return asset as KeyDrawing;
  }

  return chooseDrawing(product.name);
}

function Products() {
  const user = getUser();
  const admin = isAdmin(user);

  const [products, setProducts] = useState<Product[]>([]);
  const [productName, setProductName] = useState("");
  const [productPrice, setProductPrice] = useState("");
  // "" = sin asset fijo (el dibujo se deduce del nombre).
  const [productAsset, setProductAsset] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  function releaseObjectUrl() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    async function loadProducts() {
      try {
        setError("");

        const response = await fetchAuth(API_URL);

        if (!response.ok) {
          throw new Error("No se pudieron obtener los productos");
        }

        const productsApi: ProductApi[] = await response.json();

        const productsAdapted = productsApi.map((product) => ({
          id: product._id,
          name: product.name,
          price: product.price,
          image: product.imageUrl ?? null,
          asset: product.asset ?? null,
        }));

        setProducts(productsAdapted);
      } catch {
        setError(
          "No se pudieron cargar los productos. Verificá que el backend esté funcionando.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadProducts();
  }, []);

  function clearImageSeleccion() {
    releaseObjectUrl();
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
  }

  function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    if (!file) {
      return;
    }

    if (!TYPES_IMAGE_ALLOWED.has(file.type)) {
      setError("Formato de imagen no admitido. Usá JPG, PNG o WEBP");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_BYTES_IMAGE) {
      setError("La imagen supera el tamaño máximo de 4 MB");
      event.target.value = "";
      return;
    }

    releaseObjectUrl();
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;

    setImageFile(file);
    setImagePreview(url);
    setRemoveImage(false);
    setError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = productName.trim();
    const price = Number(productPrice);

    if (!name) {
      setError("Ingresá el nombre del producto");
      return;
    }

    if (productPrice.trim() === "" || !Number.isFinite(price) || price < 0) {
      setError("Ingresá un precio válido igual o mayor que cero");
      return;
    }

    const duplicatedProduct = products.some(
      (product) =>
        product.name.toLowerCase() === name.toLowerCase() &&
        product.id !== editingId,
    );

    if (duplicatedProduct) {
      setError("Ese producto ya existe");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const editing = editingId !== null;

      const url = editing ? `${API_URL}/${editingId}` : API_URL;

      // FormData para que el backend reciba también el campo "image".
      // No se fija Content-Type: el navegador arma el boundary del multipart.
      const formData = new FormData();
      formData.append("name", name);
      formData.append("price", String(price));

      // En la edición se manda siempre: un string vacío le pide al back
      // que quite el asset y vuelva a deducirlo del nombre.
      if (productAsset || editing) {
        formData.append("asset", productAsset);
      }

      if (!editing) {
        formData.append("active", "true");
      }

      if (imageFile) {
        formData.append("image", imageFile);
      } else if (editing && removeImage) {
        formData.append("removeImage", "true");
      }

      const response = await fetchAuth(url, {
        method: editing ? "PATCH" : "POST",
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || "No se pudo guardar el producto");
      }

      const responseProducts = await fetchAuth(API_URL);

      if (!responseProducts.ok) {
        throw new Error(
          "El cambio se guardó, pero no se pudo actualizar la lista",
        );
      }

      const productsApi: ProductApi[] = await responseProducts.json();

      setProducts(
        productsApi.map((product) => ({
          id: product._id,
          name: product.name,
          price: product.price,
          image: product.imageUrl ?? null,
          asset: product.asset ?? null,
        })),
      );

      setProductName("");
      setProductPrice("");
      setProductAsset("");
      setEditingId(null);
      clearImageSeleccion();
      setError("");
      setShowForm(false);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Ocurrió un error al guardar el producto",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(product: Product) {
    setProductName(product.name);
    setProductPrice(String(product.price));
    setProductAsset(product.asset ?? "");
    setEditingId(product.id);
    releaseObjectUrl();
    setImageFile(null);
    setImagePreview(product.image ?? null);
    setRemoveImage(false);
    setError("");
    setShowForm(true);
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "¿Estás seguro de eliminar este producto?",
    );

    if (!confirmed) {
      return;
    }

    setError("");
    setSaving(true);

    try {
      const response = await fetchAuth(`${API_URL}/${id}`, {
        method: "DELETE",
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || "No se pudo eliminar el producto",
        );
      }

      setProducts((currentProducts) =>
        currentProducts.filter((product) => product.id !== id),
      );

      if (editingId === id) {
        setProductName("");
        setProductPrice("");
        setEditingId(null);
        clearImageSeleccion();
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Ocurrió un error al eliminar el producto",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setShowForm(false);
    setProductName("");
    setProductPrice("");
    setProductAsset("");
    setEditingId(null);
    clearImageSeleccion();
    setError("");
  }

  function formatPrice(price: number) {
    return price.toLocaleString("es-AR", {
      style: "currency",
      currency: "ARS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  return (
    <>
      <h2 className="h5">Productos</h2>

      <p>
        {admin
          ? "Administrá los productos y sus precios de venta."
          : "Consultá los productos y sus precios de venta."}
      </p>

      {error && !showForm && (
        <Alert variant="danger" dismissible onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {admin && (
        <div className="mb-3">
          <Button
            variant="warning"
            size="sm"
            onClick={() => {
              handleCancel();
              setShowForm(true);
            }}
          >
            + Agregar producto
          </Button>
        </div>
      )}

      {admin && (
        <Modal
          show={showForm}
          onHide={handleCancel}
          animation={false}
          centered
          scrollable
        >
          <Modal.Header closeButton>
            <Modal.Title className="h5">
              {editingId !== null ? "Editar producto" : "Agregar producto"}
            </Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {error && (
              <Alert variant="danger" dismissible onClose={() => setError("")}>
                {error}
              </Alert>
            )}

            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3">
                <Form.Label>Nombre del producto</Form.Label>
  
                <Form.Control
                  type="text"
                  placeholder="Ej.: Bidón de agua de 20 litros"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  disabled={saving}
                />
              </Form.Group>
  
              <Form.Group className="mb-3">
                <Form.Label>Precio de venta (ARS)</Form.Label>
  
                <MoneyInput
                  placeholder="Ej.: 7.000"
                  value={productPrice}
                  onChange={setProductPrice}
                  disabled={saving}
                />
              </Form.Group>
  
              <Form.Group className="mb-3">
                <Form.Label>Imagen del producto (opcional)</Form.Label>
  
                <Form.Control
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={saving}
                />
  
                <Form.Text>
                  Formatos admitidos: JPG, PNG o WEBP. Hasta 4 MB.
                </Form.Text>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Asset del producto (opcional)</Form.Label>

                <div className="asset-opciones">
                  <button
                    type="button"
                    className={`asset-opcion${productAsset === "" ? " activa" : ""}`}
                    aria-pressed={productAsset === ""}
                    disabled={saving}
                    onClick={() => setProductAsset("")}
                  >
                    <span className="asset-auto" aria-hidden="true">
                      ?
                    </span>
                    <small>Por nombre</small>
                  </button>

                  {KEY_DRAWINGS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={`asset-opcion${productAsset === key ? " activa" : ""}`}
                      aria-pressed={productAsset === key}
                      disabled={saving}
                      onClick={() => setProductAsset(key)}
                    >
                      <Drawing drawing={key} />
                      <small>{LABEL_ASSET[key]}</small>
                    </button>
                  ))}
                </div>

                <Form.Text>
                  La imagen que subas tiene prioridad sobre el asset. Si no
                  elegís ninguno, el dibujo se deduce del nombre.
                </Form.Text>
              </Form.Group>
  
              {imagePreview && (
                <div className="mb-3">
                  <img
                    src={imagePreview}
                    alt={
                      imageFile
                        ? "Vista previa de la imagen seleccionada"
                        : "Imagen actual del producto"
                    }
                    style={{
                      maxWidth: "160px",
                      maxHeight: "160px",
                      objectFit: "cover",
                      borderRadius: "6px",
                      border: "1px solid #dee2e6",
                      display: "block",
                    }}
                  />
  
                  <Form.Check
                    type="checkbox"
                    id="quitar-imagen"
                    label="Quitar la imagen actual"
                    className="mt-2"
                    checked={removeImage}
                    onChange={(event) => setRemoveImage(event.target.checked)}
                    disabled={saving || imageFile !== null}
                  />
                </div>
              )}
  
              <Button
                type="submit"
                variant="warning"
                disabled={saving || loading}
              >
                {saving
                  ? "Guardando..."
                  : editingId !== null
                    ? "Guardar cambios"
                    : "Agregar producto"}
              </Button>
  
              {editingId !== null && (
                <Button
                  type="button"
                  variant="secondary"
                  className="ms-2"
                  onClick={handleCancel}
                  disabled={saving}
                >
                  Cancelar
                </Button>
              )}
            </Form>
          </Modal.Body>
        </Modal>
      )}

      <Card>
        <Card.Body>
          <Card.Title>Productos cargados</Card.Title>

          <p className="text-muted">Total de productos: {products.length}</p>

          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" role="status" />
              <p className="mt-2">Cargando productos...</p>
            </div>
          ) : (
            <>
              <div className="productos-grilla">
                {products.map((product) => (
                  <div key={product.id} className="producto-tarjeta">
                    {product.image ? (
                      <img
                        className="producto-imagen"
                        src={product.image}
                        alt={product.name}
                      />
                    ) : (
                      <div className="producto-imagen producto-sin-imagen">
                        <Drawing drawing={assetOfProduct(product)} />
                      </div>
                    )}

                    <strong className="producto-nombre">{product.name}</strong>
                    <span className="producto-precio">
                      {formatPrice(product.price)}
                    </span>

                    {admin && (
                      <div className="producto-acciones">
                        <Button
                          variant="outline-primary"
                          size="sm"
                          onClick={() => handleEdit(product)}
                          disabled={saving}
                        >
                          Editar
                        </Button>

                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => void handleDelete(product.id)}
                          disabled={saving}
                        >
                          Eliminar
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {products.length === 0 && (
                <p className="text-center mb-0">
                  Todavía no hay productos cargados.
                </p>
              )}
            </>
          )}
        </Card.Body>
      </Card>
    </>
  );
}

export default Products;
