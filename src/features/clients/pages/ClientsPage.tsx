
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  ListGroup,
  Row,
  Spinner,
  Modal,
} from 'react-bootstrap'
import {
  API_URL as API_BASE,
  isAdmin,
  fetchAuth,
  getUser,
  getAllSales,
  getAllMovements,
  removePhotoClient,
  uploadPhotoClient,
  textOfError,
} from '../../../shared/api/api'
import {
  adaptSaleAVisit,
  calculateBalanceClient,
  loadAccounts,
  mergeMovements,
  type AccountMovement,
  type Visit,
} from '../../sales/utils/salesStorage'
import CounterSmall from '../../../shared/components/SmallCounter'
import CreateDay from '../components/CreateDay'
import { DAYS_OF__WEEK, normalizeOrder, orderEmpty, type DayWeek } from '../../../shared/utils/days'
import { useDays } from '../../../shared/hooks/useDays'
import SelectorPhoto from '../components/PhotoPicker'
import { reduceImage } from '../../../shared/utils/imageTools'
import OptionsBig from '../../../shared/components/BigOptions'
import SelectorLocation, { type Location } from '../components/LocationPicker'

type Day = DayWeek

type Client = {
  id: string
  name: string
  phone: string
  address: string
  usualDay: Day
  specialPrices: Record<string, number>
  sodaContainers: number
  containers12L: number
  containers20L: number
  naturalDispenser: number
  hotColdDispenser: number
  lat: number | null
  lng: number | null
  photoUrl: string | null
}

type ClientApi = Omit<Client, 'id'> & {
  _id: string
}

type OrderClients = Record<Day, string[]>

const COUNTERS = [
  'sodaContainers',
  'containers12L',
  'containers20L',
  'naturalDispenser',
  'hotColdDispenser',
] as const

const API_URL = `${API_BASE}/clients`
const ORDER_KEY = 'agua-y-soda-orden-clientes'

const ORDER_EMPTY: OrderClients = orderEmpty()

function loadOrder(): OrderClients {
  try {
    const data = localStorage.getItem(ORDER_KEY)
    if (!data) return ORDER_EMPTY

    const saved = JSON.parse(data) as Partial<OrderClients>

    return normalizeOrder(saved)
  } catch {
    return ORDER_EMPTY
  }
}

function saveOrder(order: OrderClients) {
  localStorage.setItem(ORDER_KEY, JSON.stringify(order))
}

function adaptClient(client: ClientApi): Client {
  return {
    id: client._id,
    name: client.name ?? '',
    phone: client.phone ?? '',
    address: client.address ?? '',
    usualDay: client.usualDay ?? 'Martes',
    specialPrices: client.specialPrices ?? {},
    sodaContainers: client.sodaContainers ?? 0,
    containers12L: client.containers12L ?? 0,
    containers20L: client.containers20L ?? 0,
    naturalDispenser: client.naturalDispenser ?? 0,
    hotColdDispenser: client.hotColdDispenser ?? 0,
    lat: typeof client.lat === 'number' ? client.lat : null,
    lng: typeof client.lng === 'number' ? client.lng : null,
    photoUrl: typeof client.photoUrl === 'string' ? client.photoUrl : null,
  }
}

function sortClients(
  clients: Client[],
  order: string[],
  day: Day,
): Client[] {
  const ofDay = clients.filter((client) => client.usualDay === day)

  return ofDay.sort((a, b) => {
    const positionA = order.indexOf(a.id)
    const positionB = order.indexOf(b.id)

    if (positionA === -1 && positionB === -1) {
      return a.name.localeCompare(b.name)
    }
    if (positionA === -1) return 1
    if (positionB === -1) return -1

    return positionA - positionB
  })
}

function Clients() {
  const [clients, setClients] = useState<Client[]>([])

  const [order, setOrder] = useState<OrderClients>(loadOrder)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [usualDay, setUsualDay] = useState<Day>('Martes')
  const [positionAfterOf, setPositionAfterOf] = useState('')
  const [dayOrder, setDayOrder] = useState<Day>('Martes')
  const [sodaContainers, setSodaContainers] = useState(0)
  const [containers12L, setContainers12L] = useState(0)
  const [containers20L, setContainers20L] = useState(0)
  const [naturalDispenser, setNaturalDispenser] = useState(0)
  const [hotColdDispenser, setHotColdDispenser] = useState(0)
  const [location, setLocation] = useState<Location | null>(null)
  const [message, setMessage] = useState('')
  const [typeMessage, setTypeMessage] = useState<'success' | 'danger'>('success')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [clientEditingId, setClientEditingId] = useState<string | null>(null)

  const [routeOpen, setRouteOpen] = useState(false)
  // Lista de clientes en cuadros chicos: búsqueda, filtro por día y detalle.
  // Foto de la casa: la nueva (sin subir todavía) y si se quiere quitar.
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [search, setSearch] = useState('')
  const [dayFilter, setDayFilter] = useState<Day | null>(null)
  // Días de reparto: los de siempre, los que se crearon y los que ya están
  // en uso (clientes o lo que se está eligiendo ahora).
  const daysInUse: string[] = [
    ...clients.map((client) => client.usualDay),
    usualDay,
    dayOrder,
    ...(dayFilter ? [dayFilter] : []),
  ]
  const { days: DAYS } = useDays(daysInUse)
  const [clientDetailId, setClientDetailId] = useState<string | null>(null)
  // Para mostrar cuánto debe cada cliente (sólo lectura).
  const [visits, setVisits] = useState<Visit[]>([])
  const [accounts, setAccounts] = useState<AccountMovement[]>(loadAccounts)

  const clientsOfDay = sortClients(clients, order[usualDay], usualDay)
  const clientsForSort = sortClients(clients, order[dayOrder], dayOrder)

  useEffect(() => {
    async function loadClients() {
      try {
        setLoading(true)
        const response = await fetchAuth(API_URL)

        if (!response.ok) {
          throw new Error('No se pudieron obtener los clientes.')
        }

        const data = (await response.json()) as ClientApi[]
        setClients(data.map(adaptClient))
      } catch (error) {
        setMessage(textOfError(error, 'No se pudieron cargar los clientes.'))
        setTypeMessage('danger')
      } finally {
        setLoading(false)
      }
    }

    void loadClients()
  }, [])

  useEffect(() => {
    let live = true

    Promise.allSettled([getAllSales(), getAllMovements()]).then(
      ([sales, movements]) => {
        if (!live) return

        if (sales.status === 'fulfilled') {
          setVisits(sales.value.map(adaptSaleAVisit))
        }

        if (movements.status === 'fulfilled') {
          setAccounts(mergeMovements(movements.value, loadAccounts()))
        }
      },
    )

    return () => {
      live = false
    }
  }, [])

  function showMessage(text: string, type: 'success' | 'danger' = 'success') {
    setMessage(text)
    setTypeMessage(type)
  }

  function updateOrder(newOrder: OrderClients) {
    setOrder(newOrder)
    saveOrder(newOrder)
  }

  function clearForm() {
    setClientEditingId(null)
    setName('')
    setPhone('')
    setAddress('')
    setUsualDay('Martes')
    setPositionAfterOf('')
    setSodaContainers(0)
    setContainers12L(0)
    setContainers20L(0)
    setNaturalDispenser(0)
    setHotColdDispenser(0)
    setLocation(null)
    setPhotoFile(null)
    setRemovePhoto(false)
  }

  function getDataForm() {
    return {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      usualDay,
      sodaContainers,
      containers12L,
      containers20L,
      naturalDispenser,
      hotColdDispenser,
      lat: location ? location[0] : null,
      lng: location ? location[1] : null,
    }
  }

  // Sube, cambia o quita la foto del cliente una vez guardado. Devuelve la
  // foto que queda y un aviso si algo falló (el cliente ya quedó guardado).
  async function applyPhoto(
    clientId: string,
    photoCurrent: string | null,
  ): Promise<{ photoUrl: string | null; notice: string }> {
    try {
      if (photoFile) {
        const reduced = await reduceImage(photoFile)
        const url = await uploadPhotoClient(clientId, reduced)

        return { photoUrl: url, notice: '' }
      }

      if (removePhoto && photoCurrent) {
        await removePhotoClient(clientId)

        return { photoUrl: null, notice: '' }
      }

      return { photoUrl: photoCurrent, notice: '' }
    } catch {
      return {
        photoUrl: photoCurrent,
        notice: ' Pero no se pudo guardar la foto: probá de nuevo con "Actualizar".',
      }
    }
  }

  async function addClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (saving) return

    const dataClient = getDataForm()

    try {
      setSaving(true)

      const response = await fetchAuth(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...dataClient,
          specialPrices: {},
        }),
      })

      const result = (await response.json()) as {
        message?: string
        client?: ClientApi
      }

      if (!response.ok) {
        throw new Error(result.message ?? 'No se pudo crear el cliente.')
      }

      if (!result.client?._id) {
        throw new Error('El backend no devolvió el cliente creado.')
      }

      const photo = await applyPhoto(result.client._id, null)
      const newClient = {
        ...adaptClient(result.client),
        photoUrl: photo.photoUrl,
      }
      const newList = [...clients, newClient]
      // Los clientes del día tal como se ven: el orden guardado puede no
      // tenerlos a todos (por ejemplo, en un dispositivo nuevo).
      const orderCurrent = clientsOfDay.map((client) => client.id)

      const indexClient = positionAfterOf
        ? orderCurrent.indexOf(positionAfterOf)
        : -1

      const position = positionAfterOf
        ? indexClient + 1
        : 0

      orderCurrent.splice(
        position < 0 ? orderCurrent.length : position,
        0,
        newClient.id,
      )

      const newOrder = {
        ...order,
        [usualDay]: orderCurrent,
      }

      setClients(newList)
      updateOrder(newOrder)


      clearForm()
      showMessage(
        (result.message ?? 'Cliente agregado correctamente.') + photo.notice,
        photo.notice ? 'danger' : 'success',
      )
    } catch (error) {
      showMessage(
        textOfError(error, 'No se pudo crear el cliente.'),
        'danger',
      )
    } finally {
      setSaving(false)
    }
  }

  function editClient(client: Client) {
    setClientEditingId(client.id)
    setName(client.name)
    setPhone(client.phone)
    setAddress(client.address)
    setUsualDay(client.usualDay)
    setPositionAfterOf('')
    setSodaContainers(client.sodaContainers)
    setContainers12L(client.containers12L)
    setContainers20L(client.containers20L)
    setNaturalDispenser(client.naturalDispenser)
    setHotColdDispenser(client.hotColdDispenser)
    setLocation(
      client.lat !== null && client.lng !== null
        ? [client.lat, client.lng]
        : null,
    )
    // Una foto elegida para otro cliente no tiene que pasar a este.
    setPhotoFile(null)
    setRemovePhoto(false)

    showMessage(`Estás editando a ${client.name}.`)
  }

  async function updateClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (clientEditingId === null || saving) return

    const clientPrevious = clients.find(
      (client) => client.id === clientEditingId,
    )

    if (!clientPrevious) {
      showMessage('No se encontró el cliente que querés actualizar.', 'danger')
      return
    }

    const dataClient = getDataForm()
    const changes: Partial<typeof dataClient> = { ...dataClient }

    // Los envases que no se tocaron no se envían: una venta pudo cambiarlos
    // mientras esta pantalla estaba abierta.
    for (const field of COUNTERS) {
      if (dataClient[field] === clientPrevious[field]) delete changes[field]
    }

    try {
      setSaving(true)

      const response = await fetchAuth(`${API_URL}/${clientEditingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      })

      const result = (await response.json()) as {
        message?: string
        client?: ClientApi
      }

      if (!response.ok) {
        throw new Error(result.message ?? 'No se pudo actualizar el cliente.')
      }

      const photo = await applyPhoto(clientEditingId, clientPrevious.photoUrl)

      const clientsUpdated = clients.map((client) =>
        client.id === clientEditingId
          ? {
              ...client,
              ...dataClient,
              ...(result.client ? adaptClient(result.client) : {}),
              photoUrl: photo.photoUrl,
            }
          : client,
      )

      let newOrder = { ...order }

      if (clientPrevious.usualDay !== usualDay) {
        newOrder = {
          ...newOrder,
          [clientPrevious.usualDay]: newOrder[
            clientPrevious.usualDay
          ].filter((id) => id !== clientEditingId),
          [usualDay]: [...newOrder[usualDay], clientEditingId],
        }
      }

      setClients(clientsUpdated)
      updateOrder(newOrder)


      clearForm()
      showMessage(
        (result.message ?? 'Cliente actualizado correctamente.') + photo.notice,
        photo.notice ? 'danger' : 'success',
      )
    } catch (error) {
      showMessage(
        textOfError(error, 'No se pudo actualizar el cliente.'),
        'danger',
      )
    } finally {
      setSaving(false)
    }
  }

  function moveClient(clientId: string, newPosition: number) {
    const list = [...clientsForSort]
    const positionCurrent = list.findIndex(
      (client) => client.id === clientId,
    )

    if (positionCurrent === -1) return

    const [clientMoved] = list.splice(positionCurrent, 1)
    if (!clientMoved) return

    list.splice(newPosition, 0, clientMoved)

    const newOrder = {
      ...order,
      [dayOrder]: list.map((client) => client.id),
    }

    updateOrder(newOrder)
    showMessage('Orden del reparto actualizado.')
  }

  async function deleteClient(id: string) {
    const client = clients.find((item) => item.id === id)
    if (!client) return

    const confirm = window.confirm(
      `¿Estás seguro de que querés eliminar al cliente ${client.name}?`,
    )

    if (!confirm) return

    try {
      const response = await fetchAuth(`${API_URL}/${id}`, {
        method: 'DELETE',
      })

      const result = (await response.json()) as { message?: string }

      if (!response.ok) {
        throw new Error(result.message ?? 'No se pudo eliminar el cliente.')
      }

      const newList = clients.filter((item) => item.id !== id)

      const newOrder = Object.fromEntries(
        DAYS_OF__WEEK.map((day) => [
          day,
          order[day].filter((clientId) => clientId !== id),
        ]),
      ) as OrderClients

      setClients(newList)
      updateOrder(newOrder)

      if (clientEditingId === id) clearForm()

      showMessage(result.message ?? `El cliente ${client.name} fue eliminado.`)
    } catch (error) {
      showMessage(
        textOfError(error, 'No se pudo eliminar el cliente.'),
        'danger',
      )
    }
  }

  // Cuánto debe cada cliente (misma cuenta que usan Ventas y el Dashboard).
  const balances = useMemo(() => {
    const result: Record<string, number> = {}

    for (const client of clients) {
      result[client.id] = calculateBalanceClient(visits, accounts, client.id)
    }

    return result
  }, [clients, visits, accounts])

  // Muestra los importes sin ",00" ("$ 10.500"); sólo para mostrar.
  function pesos(amount: number): string {
    return amount.toLocaleString('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    })
  }

  const textSearch = search.trim().toLowerCase()

  // Primero los que más deben, como en la demo; después por nombre.
  const clientsVisible = clients
    .filter((client) => {
      if (dayFilter && client.usualDay !== dayFilter) return false
      if (!textSearch) return true

      return (
        client.name.toLowerCase().includes(textSearch) ||
        client.address.toLowerCase().includes(textSearch) ||
        client.usualDay.toLowerCase().includes(textSearch) ||
        client.phone.toLowerCase().includes(textSearch)
      )
    })
    .sort(
      (a, b) =>
        (balances[b.id] ?? 0) - (balances[a.id] ?? 0) ||
        a.name.localeCompare(b.name),
    )

  const clientDetail = clients.find((client) => client.id === clientDetailId)

  return (
    <Container className="py-4">
      <h2 className="mb-4">Clientes</h2>

      {message && (
        <Alert
          className="mb-3"
          variant={typeMessage}
          dismissible
          onClose={() => setMessage('')}
        >
          {message}
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" role="status" />
          <p className="mt-2 mb-0">Cargando clientes desde MongoDB...</p>
        </div>
      ) : (
        <>
        <Row className="g-4">
          <Col xs={12}>
            <Card className="shadow-sm">
              <Card.Body>
                <Card.Title className="h5">
                  {clientEditingId === null ? 'Agregar cliente' : 'Actualizar cliente'}
                </Card.Title>

                <Form
                  className="form-compacto"
                  onSubmit={clientEditingId === null ? addClient : updateClient}
                >
                  <Row className="g-2">
                    <Col md={4}>
                      <Form.Group>
                        <Form.Label>Nombre del cliente</Form.Label>
                        <Form.Control
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          required
                          placeholder="Nombre y apellido"
                        />
                      </Form.Group>
                    </Col>

                    <Col md={3}>
                      <Form.Group>
                        <Form.Label>Teléfono</Form.Label>
                        <Form.Control
                          type="tel"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          placeholder="Número de teléfono"
                        />
                      </Form.Group>
                    </Col>

                    <Col md={5}>
                      <Form.Group>
                        <Form.Label>Dirección</Form.Label>
                        <Form.Control
                          value={address}
                          onChange={(event) => setAddress(event.target.value)}
                          required
                          placeholder="Dirección del cliente"
                        />
                      </Form.Group>
                    </Col>
                  </Row>

                  <Row className="g-2 mt-1 align-items-end">
                    <Col md={clientEditingId === null ? 7 : 12}>
                      <OptionsBig<Day>
                        compact
                        title="Día habitual de reparto"
                        value={usualDay}
                        onChange={(day) => {
                          setUsualDay(day)
                          setPositionAfterOf('')
                        }}
                        options={DAYS.map((day) => ({ value: day, text: day }))}
                      />
                      <CreateDay onCreated={setUsualDay} inUse={daysInUse} />
                    </Col>

                    {clientEditingId === null && (
                      <Col md={5}>
                        <Form.Group className="mb-3">
                          <Form.Label>Lugar en el recorrido</Form.Label>
                          <Form.Select
                            value={positionAfterOf}
                            onChange={(event) => setPositionAfterOf(event.target.value)}
                          >
                            <option value="">Al principio del recorrido</option>
                            {clientsOfDay.map((client) => (
                              <option key={client.id} value={client.id}>
                                Después de {client.name}
                              </option>
                            ))}
                          </Form.Select>
                        </Form.Group>
                      </Col>
                    )}
                  </Row>

                  <Row className="g-3 mt-0">
                    <Col md={5}>
                      <SelectorLocation
                        compact
                        value={location}
                        onChange={setLocation}
                        key={clientEditingId ?? 'nuevo'}
                        disabled={saving}
                      />
                    </Col>

                    <Col md={4}>
                      <span className="im-subtitulo">
                        Envases y equipos que tiene el cliente
                      </span>

                      <CounterSmall
                        title="Soda 1,5 L"
                        value={sodaContainers}
                        onChange={setSodaContainers}
                      />
                      <CounterSmall
                        title="Bidón 12 L"
                        value={containers12L}
                        onChange={setContainers12L}
                      />
                      <CounterSmall
                        title="Bidón 20 L"
                        value={containers20L}
                        onChange={setContainers20L}
                      />
                      <CounterSmall
                        title="Dispenser natural"
                        value={naturalDispenser}
                        onChange={setNaturalDispenser}
                      />
                      <CounterSmall
                        title="Dispenser frío/calor"
                        value={hotColdDispenser}
                        onChange={setHotColdDispenser}
                      />
                    </Col>

                    <Col md={3}>
                      <SelectorPhoto
                        photoCurrent={
                          clients.find((client) => client.id === clientEditingId)
                            ?.photoUrl ?? null
                        }
                        file={photoFile}
                        onChoose={setPhotoFile}
                        remove={removePhoto}
                        onRemove={setRemovePhoto}
                        disabled={saving}
                      />
                    </Col>
                  </Row>

                  <div className="d-flex flex-wrap justify-content-end gap-2 mt-3">
                    {clientEditingId !== null && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={saving}
                        onClick={() => {
                          clearForm()
                          showMessage('Edición cancelada.')
                        }}
                      >
                        Cancelar edición
                      </Button>
                    )}

                    <Button type="submit" variant="warning" disabled={saving}>
                      {saving
                        ? 'Guardando...'
                        : clientEditingId === null
                          ? 'Agregar cliente'
                          : 'Guardar cambios'}
                    </Button>
                  </div>
                </Form>
              </Card.Body>
            </Card>
          </Col>

          <Col xs={12}>
            <Card className="shadow-sm mb-4">
              <Card.Header className="bg-body">
                <Button
                  variant="link"
                  className="text-decoration-none text-start text-body w-100 p-0"
                  onClick={() => setRouteOpen(!routeOpen)}
                  aria-expanded={routeOpen}
                >
                  <span className="d-flex align-items-center justify-content-between gap-2">
                    <strong>Ordenar recorrido existente</strong>
                    <span>{routeOpen ? '▼' : '▶'}</span>
                  </span>
                </Button>
              </Card.Header>

              {routeOpen && (
                <Card.Body>
                  <OptionsBig<Day>
                    title="Día del recorrido"
                    value={dayOrder}
                    onChange={setDayOrder}
                    options={DAYS.map((day) => ({ value: day, text: day }))}
                  />

                  {clientsForSort.length === 0 ? (
                    <p className="text-muted mb-0">
                      No hay clientes cargados para el día {dayOrder}.
                    </p>
                  ) : (
                    <ListGroup>
                      {clientsForSort.map((client, index) => (
                        <ListGroup.Item
                          key={client.id}
                          className="d-flex align-items-center gap-2"
                        >
                          <strong className="text-muted">{index + 1}.</strong>

                          <div className="flex-grow-1">
                            <strong>{client.name}</strong>
                            <div className="small text-muted">{client.address}</div>
                          </div>

                          <div className="d-flex flex-column gap-1">
                            <Button
                              size="sm"
                              variant="outline-primary"
                              disabled={index === 0}
                              onClick={() => moveClient(client.id, index - 1)}
                              aria-label={`Mover ${client.name} arriba`}
                            >
                              ↑
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-primary"
                              disabled={index === clientsForSort.length - 1}
                              onClick={() => moveClient(client.id, index + 1)}
                              aria-label={`Mover ${client.name} abajo`}
                            >
                              ↓
                            </Button>
                          </div>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  )}

                  <Form.Text className="text-muted d-block mt-2">
                    Podés ajustar el orden con las flechas. El orden se guarda automáticamente en el navegador.
                  </Form.Text>
                </Card.Body>
              )}
            </Card>

          </Col>
        </Row>

        <section className="mt-4">
          <h3 className="h5 mb-3">
            Clientes cargados <Badge bg="secondary">{clients.length}</Badge>
          </h3>

          <Form.Control
            className="buscar-clientes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, día o dirección"
            aria-label="Buscar cliente"
          />

          <div className="dias-botones dias-chicos mb-3">
            <button
              type="button"
              aria-pressed={dayFilter === null}
              onClick={() => setDayFilter(null)}
            >
              <b>Todos</b>
            </button>

            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={dayFilter === day}
                onClick={() => setDayFilter(day)}
              >
                <b>{day}</b>
              </button>
            ))}
          </div>

          {clients.length === 0 ? (
            <p className="text-muted mb-0">
              Todavía no hay clientes en MongoDB.
            </p>
          ) : clientsVisible.length === 0 ? (
            <p className="text-muted mb-0">
              No hay clientes que coincidan con la búsqueda.
            </p>
          ) : (
            <div className="clientes-mini-grilla">
              {clientsVisible.map((client) => (
                <button
                  key={client.id}
                  type="button"
                  className="cliente-mini"
                  onClick={() => setClientDetailId(client.id)}
                >
                  <b>{client.name}</b>
                  <small>{client.usualDay}</small>
                  <small>{client.address}</small>

                  {(balances[client.id] ?? 0) > 0 && (
                    <span className="cliente-mini-debe">
                      Debe {pesos(balances[client.id])}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        <Modal
          show={clientDetail !== undefined}
          onHide={() => setClientDetailId(null)}
          centered
        >
          {clientDetail && (
            <>
              <Modal.Header closeButton>
                <Modal.Title className="h5">{clientDetail.name}</Modal.Title>
              </Modal.Header>

              <Modal.Body className="d-flex flex-column">
                {clientDetail.photoUrl && (
                  <img
                    className="cliente-foto mb-3"
                    src={clientDetail.photoUrl}
                    alt={`Casa de ${clientDetail.name}`}
                  />
                )}

                <span className="cliente-dato">
                  Dirección: {clientDetail.address}
                </span>
                <span className="cliente-dato">
                  Teléfono: {clientDetail.phone || 'No indicado'}
                </span>
                <span className="cliente-dato">
                  Día habitual: <strong>{clientDetail.usualDay}</strong>
                </span>
                <span className="cliente-dato">
                  {clientDetail.lat !== null && clientDetail.lng !== null
                    ? 'Ubicación marcada en el mapa'
                    : 'Sin ubicación en el mapa'}
                </span>

                {(balances[clientDetail.id] ?? 0) > 0 && (
                  <span className="cliente-mini-debe mt-2">
                    Debe {pesos(balances[clientDetail.id])}
                  </span>
                )}

                <div className="cliente-envases">
                  <span>Sodas 1,5 L: {clientDetail.sodaContainers}</span>
                  <span>Bidones 12 L: {clientDetail.containers12L}</span>
                  <span>Bidones 20 L: {clientDetail.containers20L}</span>
                  <span>Disp. natural: {clientDetail.naturalDispenser}</span>
                  <span>Disp. frío/calor: {clientDetail.hotColdDispenser}</span>
                </div>
              </Modal.Body>

              <Modal.Footer>
                {isAdmin(getUser()) && (
                  <Button
                    variant="outline-danger"
                    onClick={() => {
                      setClientDetailId(null)
                      void deleteClient(clientDetail.id)
                    }}
                  >
                    Eliminar
                  </Button>
                )}
                <Button
                  variant="warning"
                  onClick={() => {
                    editClient(clientDetail)
                    setClientDetailId(null)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Actualizar
                </Button>
              </Modal.Footer>
            </>
          )}
        </Modal>
        </>
      )}
    </Container>
  )
}

export default Clients
