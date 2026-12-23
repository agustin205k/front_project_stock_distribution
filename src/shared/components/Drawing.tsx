import { DRAWINGS, type KeyDrawing } from "../utils/drawings";

type DrawingProps = {
  drawing: KeyDrawing;
  empty?: boolean;
};

function Drawing({ drawing, empty = false }: DrawingProps) {
  const content =
    '<ellipse cx="100" cy="198" rx="54" ry="5" fill="#073047" opacity=".14"/>' +
    DRAWINGS[drawing];

  return (
    <svg
      className={`tarjeta-dibujo${empty ? " vacio" : ""}`}
      viewBox="30 0 140 204"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
}

export default Drawing;
