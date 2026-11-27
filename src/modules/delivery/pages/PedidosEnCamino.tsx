// Pantalla 27 · Atención – Pedidos en camino (seguimiento de entregas)
// Cuando el repartidor entrega (y cobra, si faltaba), atención marca el pedido como Entregado.
import { useEffect, useState } from 'react'
import { Phone } from 'lucide-react'
import type { Pedido } from '../../../shared/types'
import { cambiarEstado, listarPedidos, verificarPago } from '../../../shared/services/pedidoService'
import { Alerta, Boton, Tarjeta } from '../../../shared/components/ui'
import { soles, textoMetodoPago } from '../../../shared/utils/calculos'
import { EncabezadoPanel } from '../../pedidos/components/comunes'
import PestanasDespacho from '../components/PestanasDespacho'

const MINUTOS_DEMORA = 30 // desde este tiempo en camino el pedido se marca como demorado

// Hora en que salió a reparto (si el backend aún no la envía, se usa la hora del pedido)
const salida = (p: Pedido) => p.fechaEstado ?? p.fecha
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })
const minutosEnCamino = (p: Pedido) => Math.max(0, Math.floor((Date.now() - new Date(salida(p)).getTime()) / 60000))
const cobroPendiente = (p: Pedido) =>
  p.pagoVerificado
    ? `Ninguno (${textoMetodoPago[p.pago.metodo]})`
    : p.pago.metodo === 'YAPE_PLIN'
      ? `${soles(p.totales.total)} · Yape/Plin sin verificar`
      : `${soles(p.totales.total)} · ${textoMetodoPago[p.pago.metodo]}`
const direccion = (p: Pedido) => p.entrega.direccion?.direccion ?? '—'

export default function PedidosEnCamino() {
  const [pedidos, setPedidos] = useState<Pedido[]>()
  const [listos, setListos] = useState<number>()
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState<number>()
  const [, setReloj] = useState(0)

  const cargar = () =>
    Promise.all([listarPedidos('EN_CAMINO'), listarPedidos('LISTO')]).then(([camino, l]) => {
      setPedidos(camino)
      setListos(l.length)
    })

  useEffect(() => {
    cargar()
    const datos = setInterval(cargar, 20000)
    const reloj = setInterval(() => setReloj((n) => n + 1), 30000) // actualiza los minutos en camino
    return () => {
      clearInterval(datos)
      clearInterval(reloj)
    }
  }, [])

  const entregar = async (p: Pedido) => {
    setError('')
    setEnviando(p.id)
    try {
      if (!p.pagoVerificado) await verificarPago(p.id) // el repartidor cobró al entregar
      await cambiarEstado(p.id, 'ENTREGADO')
      setAviso(`El pedido #${p.id} se marcó como entregado.`)
      await cargar()
    } catch (e) {
      setAviso('')
      setError(e instanceof Error ? e.message : 'No se pudo actualizar el pedido. Inténtalo otra vez.')
    } finally {
      setEnviando(undefined)
    }
  }

  const lista = [...(pedidos ?? [])].sort((a, b) => salida(a).localeCompare(salida(b))) // el que salió primero arriba
  const demorados = lista.filter((p) => minutosEnCamino(p) >= MINUTOS_DEMORA)
  const textoBoton = (p: Pedido) => (enviando === p.id ? 'Guardando...' : p.pagoVerificado ? 'Marcar entregado' : 'Cobrado y entregado')

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPanel titulo="Pedidos en camino" subtitulo="Seguimiento de las entregas" />
      <PestanasDespacho conteo={{ '/panel/despacho': listos, '/panel/despacho/en-camino': pedidos?.length }} />

      {error && <Alerta tipo="error" titulo={error} />}
      {aviso && !error && <Alerta tipo="ok" titulo={aviso} />}

      {demorados.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-error-claro p-4">
          <Alerta tipo="error" titulo={`#${p.id} lleva ${minutosEnCamino(p)} min en camino`}>
            Comunícate con el cliente para avisarle de la demora.
          </Alerta>
          <a href={`tel:${p.entrega.celularContacto}`} className="flex items-center gap-2 text-[13px] font-semibold text-error">
            <Phone size={16} /> Llamar al {p.entrega.celularContacto}
          </a>
        </div>
      ))}

      {!pedidos && <p className="text-[13px] text-gris-500">Cargando pedidos...</p>}

      {/* celular: tarjetas */}
      <div className="flex flex-col gap-3 md:hidden">
        {lista.map((p) => {
          const min = minutosEnCamino(p)
          return (
            <Tarjeta key={p.id} className="flex flex-col gap-2 !p-4">
              <div className="flex items-center justify-between">
                <strong>#{p.id} · salió {hora(salida(p))}</strong>
                <strong className={min >= MINUTOS_DEMORA ? 'text-error' : ''}>{min} min</strong>
              </div>
              <span className="text-[13px]">{p.cliente.nombre} · {direccion(p)}</span>
              <span className="text-[13px] text-gris-700">Cobro pendiente: {cobroPendiente(p)}</span>
              <Boton variante="oscuro" ancho className="!py-2.5" disabled={enviando === p.id} onClick={() => entregar(p)}>
                {textoBoton(p)}
              </Boton>
            </Tarjeta>
          )
        })}
        {pedidos && !lista.length && <Tarjeta className="text-center text-[13px] text-gris-500">No hay pedidos en camino.</Tarjeta>}
      </div>

      {/* computadora: tabla */}
      <Tarjeta className="hidden overflow-x-auto !p-0 md:block">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead className="bg-gris-50 text-xs font-semibold text-gris-500">
            <tr>
              <th className="w-20 px-4 py-3">Pedido</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Dirección</th>
              <th className="w-[70px] px-4 py-3">Salió</th>
              <th className="w-[80px] px-4 py-3">Tiempo</th>
              <th className="w-[170px] px-4 py-3">Cobro pendiente</th>
              <th className="w-[190px] px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => {
              const min = minutosEnCamino(p)
              return (
                <tr key={p.id} className="border-t border-gris-100">
                  <td className="px-4 py-3">#{p.id}</td>
                  <td className="px-4 py-3">{p.cliente.nombre}</td>
                  <td className="px-4 py-3">{direccion(p)}</td>
                  <td className="px-4 py-3">{hora(salida(p))}</td>
                  <td className={`px-4 py-3 ${min >= MINUTOS_DEMORA ? 'font-semibold text-error' : ''}`}>{min} min</td>
                  <td className="px-4 py-3">{cobroPendiente(p)}</td>
                  <td className="px-4 py-3">
                    <Boton variante="oscuro" className="whitespace-nowrap !px-4 !py-2" disabled={enviando === p.id} onClick={() => entregar(p)}>
                      {textoBoton(p)}
                    </Boton>
                  </td>
                </tr>
              )
            })}
            {pedidos && !lista.length && (
              <tr className="border-t border-gris-100">
                <td colSpan={7} className="px-4 py-6 text-center text-gris-500">No hay pedidos en camino.</td>
              </tr>
            )}
          </tbody>
        </table>
      </Tarjeta>
    </div>
  )
}
