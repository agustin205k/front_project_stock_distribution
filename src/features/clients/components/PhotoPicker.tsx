import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "react-bootstrap";

type SelectorPhotoProps = {
  // Foto que el cliente ya tiene guardada (si tiene).
  photoCurrent: string | null;
  // Foto nueva elegida y todavía sin subir.
  file: File | null;
  onChoose: (file: File | null) => void;
  // Marca la foto actual para quitarla al guardar.
  remove: boolean;
  onRemove: (remove: boolean) => void;
  disabled?: boolean;
};

// Para sacar (o elegir) una foto de la casa del cliente. En el celular el
// navegador ofrece la cámara o la galería.
function SelectorPhoto({
  photoCurrent,
  file,
  onChoose,
  remove,
  onRemove,
  disabled = false,
}: SelectorPhotoProps) {
  const entry = useRef<HTMLInputElement>(null);
  const [viewPreview, setViewPreview] = useState<string | null>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];

    // Se limpia para poder volver a elegir el mismo archivo.
    event.target.value = "";

    if (!chosen) return;

    const reader = new FileReader();

    reader.onload = () => setViewPreview(String(reader.result));
    reader.readAsDataURL(chosen);

    onChoose(chosen);
    onRemove(false);
  }

  // Lo que se ve: la foto nueva, si no la guardada (salvo que se quite).
  const shown = file
    ? viewPreview
    : photoCurrent && !remove
      ? photoCurrent
      : null;

  const hasPhoto = shown !== null || (photoCurrent !== null && !remove);

  return (
    <div className="selector-foto">
      <span className="im-subtitulo">Foto de la casa (opcional)</span>

      <div className="selector-foto-marco">
        {shown ? (
          <img src={shown} alt="Foto de la casa del cliente" />
        ) : (
          <span>Sin foto</span>
        )}
      </div>

      <input
        ref={entry}
        type="file"
        accept="image/*"
        hidden
        onChange={handleChange}
      />

      <div className="selector-foto-botones">
        <Button
          type="button"
          size="sm"
          variant="warning"
          disabled={disabled}
          onClick={() => entry.current?.click()}
        >
          {hasPhoto ? "Cambiar foto" : "Sacar o elegir foto"}
        </Button>

        {hasPhoto && (
          <Button
            type="button"
            size="sm"
            variant="outline-danger"
            disabled={disabled}
            onClick={() => {
              onChoose(null);
              setViewPreview(null);
              onRemove(photoCurrent !== null);
            }}
          >
            Quitar
          </Button>
        )}
      </div>
    </div>
  );
}

export default SelectorPhoto;
