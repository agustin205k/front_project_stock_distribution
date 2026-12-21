import { useEffect, useState } from "react";
import { divIcon } from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { Button } from "react-bootstrap";
import "leaflet/dist/leaflet.css";

export type Location = [number, number];

// Planta (Tafí Viejo): punto de partida del mapa cuando el cliente todavía
// no tiene ubicación.
const CENTER_TO_DEFAULT: Location = [-26.74, -65.256];

// Pin propio (un círculo con borde): evita depender de las imágenes por
// defecto de Leaflet, que el empaquetador no encuentra solas.
const ICON_PIN = divIcon({
  className: "pin-mapa",
  html: "<span></span>",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

// Precisión (en metros) a partir de la cual avisamos que la señal es floja.
const PRECISION_WRITE_OFF_M = 50;

type ClicksProps = {
  enabled: boolean;
  onChoose: (location: Location) => void;
};

function Clicks({ enabled, onChoose }: ClicksProps) {
  useMapEvents({
    click: (event) => {
      if (!enabled) return;

      onChoose([
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6)),
      ]);
    },
  });

  return null;
}

// Lleva el mapa hasta un punto cuando se toma la ubicación del GPS. Sólo
// se mueve cuando llega un destino nuevo, no con cada toque en el mapa.
function GoA({ destination }: { destination: Location | null }) {
  const map = useMap();

  useEffect(() => {
    if (destination) {
      map.setView(destination, Math.max(map.getZoom(), 18), { animate: false });
    }
  }, [map, destination]);

  return null;
}

type SelectorLocationProps = {
  value: Location | null;
  onChange: (location: Location | null) => void;
  // Cambia cuando se pasa a editar otro cliente: vuelve a centrar el mapa.
  key: string;
  disabled?: boolean;
  // Mapa más bajo, para formularios compactos.
  compact?: boolean;
};

function SelectorLocation({
  value,
  onChange,
  key,
  disabled = false,
  compact = false,
}: SelectorLocationProps) {
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState("");
  const [destination, setDestination] = useState<Location | null>(null);

  // "Estoy en el punto": toma la posición del GPS del celular, para usarla
  // cuando se está parado frente a la casa del cliente.
  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setNotice("Este aparato no tiene GPS.");
      return;
    }

    if (!window.isSecureContext) {
      setNotice("El GPS necesita que la app se abra por HTTPS (o localhost).");
      return;
    }

    setSearching(true);
    setNotice("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: Location = [
          Number(position.coords.latitude.toFixed(6)),
          Number(position.coords.longitude.toFixed(6)),
        ];
        const precision = Math.round(position.coords.accuracy);

        onChange(point);
        setDestination(point);
        setNotice(
          precision > PRECISION_WRITE_OFF_M
            ? `Ubicación tomada, pero la señal es floja (error de unos ${precision} m). Esperá unos segundos y volvé a tocar para mejorarla.`
            : `Ubicación tomada (error de unos ${precision} m).`,
        );
        setSearching(false);
      },
      (error) => {
        setNotice(
          error.code === error.PERMISSION_DENIED
            ? "El celular no dio permiso de ubicación. Activalo y probá de nuevo."
            : "No se pudo obtener la ubicación. Probá de nuevo.",
        );
        setSearching(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  return (
    <div className="selector-ubicacion">
      <span className="im-subtitulo">Ubicación en el mapa (opcional)</span>

      <MapContainer
        key={key}
        center={value ?? CENTER_TO_DEFAULT}
        zoom={value ? 16 : 13}
        scrollWheelZoom={false}
        className={`selector-ubicacion-mapa${compact ? " compacto" : ""}`}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          attribution="© OpenStreetMap"
        />

        <Clicks enabled={!disabled} onChoose={onChange} />
        <GoA destination={destination} />

        {value && <Marker position={value} icon={ICON_PIN} />}
      </MapContainer>

      <div className="selector-ubicacion-pie">
        <Button
          type="button"
          size="sm"
          variant="warning"
          disabled={disabled || searching}
          onClick={useMyLocation}
        >
          {searching ? "Buscando señal…" : "Estoy en el punto"}
        </Button>

        {value && (
          <Button
            type="button"
            size="sm"
            variant="outline-danger"
            disabled={disabled}
            onClick={() => {
              onChange(null);
              setNotice("");
            }}
          >
            Quitar ubicación
          </Button>
        )}
      </div>

      <div className="selector-ubicacion-texto" role="status">
        {notice ||
          (value
            ? `Marcado: ${value[0]}, ${value[1]}`
            : 'Tocá el mapa, o usá "Estoy en el punto" si estás frente a la casa.')}
      </div>
    </div>
  );
}

export default SelectorLocation;
