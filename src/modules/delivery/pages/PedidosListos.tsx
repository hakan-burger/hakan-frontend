// Pantalla 26 · Atención – Pedidos listos: enviar a reparto o entregar en local
// Cocina los marcó como Listos. Delivery -> "En camino"; recojo -> se cobra (si falta) y queda "Entregado".
import { useEffect, useState } from 'react'
import type { Pedido } from '../../../shared/types'
import { cambiarEstado, listarPedidos, verificarPago } from '../../../shared/services/pedidoService'
import { Alerta, Boton, Campo, Etiqueta, Tarjeta } from '../../../shared/components/ui'
import { calcularVuelto, soles, textoMetodoPago } from '../../../shared/utils/calculos'
import { EncabezadoPanel } from '../../pedidos/components/comunes'
import PestanasDespacho from '../components/PestanasDespacho'

// Yape/Plin se verifica en la pantalla 25; efectivo y POS los cobra el repartidor al entregar
const textoPago = (p: Pedido) =>
  p.pagoVerificado
    ? `${textoMetodoPago[p.pago.metodo]} (verificado)`
    : p.pago.metodo === 'YAPE_PLIN'
      ? 'Yape/Plin (sin verificar)'
      : `${textoMetodoPago[p.pago.metodo]} · se cobra al entregar`

// Tarjeta de un pedido de delivery: sale con el repartidor
const TarjetaDelivery = ({ pedido, onEnviar }: { pedido: Pedido; onEnviar: () => Promise<void> }) => {
  const [enviando, setEnviando] = useState(false)
  const d = pedido.entrega.direccion
  return (
    <Tarjeta className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="titulo-3">#{pedido.id} · Delivery</h3>
        <Etiqueta variante="disponible">Listo</Etiqueta>
      </div>
      <p className="text-[13px] text-gris-700">
        {pedido.cliente.nombre} · {d ? `${d.direccion}, ${d.distrito}` : 'Sin dirección'}
        {d?.referencia && <> · Ref.: {d.referencia}</>}
      </p>
      <p className="text-[13px] text-gris-700">
        Pago: {textoPago(pedido)} · {soles(pedido.totales.total)}
      </p>
      <p className="text-[13px] text-gris-700">Celular de contacto: {pedido.entrega.celularContacto}</p>
      <Boton
        ancho
        disabled={enviando}
        onClick={async () => {
          setEnviando(true)
          await onEnviar().finally(() => setEnviando(false))
        }}
      >
        {enviando ? 'Enviando...' : 'Enviar a reparto'}
      </Boton>
    </Tarjeta>
  )
}

// Tarjeta de un pedido para recoger: se cobra en caja (si falta) y se entrega
const TarjetaRecojo = ({ pedido, onEntregar }: { pedido: Pedido; onEntregar: () => Promise<void> }) => {
  const [enviando, setEnviando] = useState(false)
  const [recibido, setRecibido] = useState('')
  const total = pedido.totales.total
  const efectivo = !pedido.pagoVerificado && pedido.pago.metodo === 'EFECTIVO'
  const monto = Number(recibido.replace(',', '.'))
  const faltaMonto = efectivo && (!recibido || Number.isNaN(monto) || monto < total)

  return (
    <Tarjeta className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="titulo-3">#{pedido.id} · Recojo en local</h3>
        <Etiqueta variante="disponible">Listo</Etiqueta>
      </div>
      <p className="text-[13px] text-gris-700">
        {pedido.cliente.nombre} · {pedido.entrega.celularContacto} ·{' '}
        {pedido.pagoVerificado ? `Pagado con ${textoMetodoPago[pedido.pago.metodo]}` : `Pago pendiente ${soles(total)} (${textoMetodoPago[pedido.pago.metodo]})`}
      </p>

      {efectivo && (
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Campo etiqueta="Monto recibido" inputMode="decimal" placeholder={soles(total)} value={recibido} onChange={(e) => setRecibido(e.target.value)} />
          </div>
          {!faltaMonto && <strong className="pb-3 text-verde">Vuelto: {soles(calcularVuelto(total, monto))}</strong>}
        </div>
      )}
      {efectivo && recibido && faltaMonto && <p className="text-[13px] text-error">El monto debe cubrir el total de {soles(total)}.</p>}
      {!pedido.pagoVerificado && pedido.pago.metodo === 'POS' && (
        <p className="text-[13px] text-gris-700">Cobra {soles(total)} con el POS ({pedido.pago.tipoTarjeta === 'DEBITO' ? 'débito' : 'crédito'}).</p>
      )}

      <Boton
        variante="oscuro"
        ancho
        disabled={enviando || faltaMonto}
        onClick={async () => {
          setEnviando(true)
          await onEntregar().finally(() => setEnviando(false))
        }}
      >
        {enviando ? 'Registrando...' : pedido.pagoVerificado ? 'Entregar al cliente' : 'Registrar cobro y entregar'}
      </Boton>
    </Tarjeta>
  )
}

export default function PedidosListos() {
  const [pedidos, setPedidos] = useState<Pedido[]>()
  const [enCamino, setEnCamino] = useState<number>()
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const cargar = () =>
    Promise.all([listarPedidos('LISTO'), listarPedidos('EN_CAMINO')]).then(([listos, camino]) => {
      setPedidos(listos)
      setEnCamino(camino.length)
    })

  // Se actualiza sola cada 20 segundos (cocina va marcando pedidos como listos)
  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 20000)
    return () => clearInterval(t)
  }, [])

  const ejecutar = async (accion: () => Promise<void>, ok: string) => {
    setError('')
    try {
      await accion()
      setAviso(ok)
      await cargar()
    } catch (e) {
      setAviso('')
      setError(e instanceof Error ? e.message : 'No se pudo actualizar el pedido. Inténtalo otra vez.')
    }
  }

  const lista = [...(pedidos ?? [])].sort((a, b) => a.id - b.id) // el más antiguo primero
  const delivery = lista.filter((p) => p.entrega.modalidad === 'DELIVERY')
  const recojo = lista.filter((p) => p.entrega.modalidad === 'RECOJO')

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPanel titulo="Pedidos listos" subtitulo="Cocina los marcó como Listos" />
      <PestanasDespacho conteo={{ '/panel/despacho': pedidos?.length, '/panel/despacho/en-camino': enCamino }} />

      {error && <Alerta tipo="error" titulo={error} />}
      {aviso && !error && <Alerta tipo="ok" titulo={aviso} />}

      {!pedidos && <p className="text-[13px] text-gris-500">Cargando pedidos...</p>}
      {pedidos && !lista.length && (
        <Tarjeta className="text-center text-[13px] text-gris-500">No hay pedidos listos. Aparecerán aquí cuando cocina los marque como Listos.</Tarjeta>
      )}

      {lista.length > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="flex flex-col gap-4">
            <h2 className="titulo-3">Delivery ({delivery.length})</h2>
            {delivery.map((p) => (
              <TarjetaDelivery
                key={p.id}
                pedido={p}
                onEnviar={() => ejecutar(() => cambiarEstado(p.id, 'EN_CAMINO'), `El pedido #${p.id} salió a reparto.`)}
              />
            ))}
            {!delivery.length && <p className="text-[13px] text-gris-500">Sin pedidos de delivery listos.</p>}
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="titulo-3">Recojo en local ({recojo.length})</h2>
            {recojo.map((p) => (
              <TarjetaRecojo
                key={p.id}
                pedido={p}
                onEntregar={() =>
                  ejecutar(async () => {
                    if (!p.pagoVerificado) await verificarPago(p.id)
                    await cambiarEstado(p.id, 'ENTREGADO')
                  }, `El pedido #${p.id} se entregó al cliente.`)
                }
              />
            ))}
            {!recojo.length && <p className="text-[13px] text-gris-500">Sin pedidos para recoger.</p>}
          </section>
        </div>
      )}
    </div>
  )
}
