// Topes de cantidad por pedido. Son los mismos que valida el backend (PedidoService).
import type { ItemCarrito } from '../types'

export const MAXIMO_POR_PRODUCTO = 20 // unidades de un mismo producto, sumando todas sus líneas
export const MAXIMO_POR_PEDIDO = 30 // unidades en total

const unidades = (items: ItemCarrito[]) => items.reduce((s, i) => s + i.cantidad, 0)

export interface Limite {
  maximo: number // cantidad máxima que puede tener esta línea (o una línea nueva)
  motivo: string // mensaje para el cliente cuando llega al máximo
}

// Cuántas unidades puede tener una línea del carrito sin pasarse de los topes.
// `idLinea` es la línea que se está editando (se descuenta); sin él se calcula para una línea nueva.
export function limiteLinea(items: ItemCarrito[], productoId: number, nombre: string, idLinea?: string): Limite {
  const otras = items.filter((i) => i.idLinea !== idLinea)
  const libreProducto = MAXIMO_POR_PRODUCTO - unidades(otras.filter((i) => i.producto.id === productoId))
  const librePedido = MAXIMO_POR_PEDIDO - unidades(otras)
  return libreProducto <= librePedido
    ? { maximo: Math.max(0, libreProducto), motivo: `Puedes pedir como máximo ${MAXIMO_POR_PRODUCTO} unidades de ${nombre} por pedido` }
    : { maximo: Math.max(0, librePedido), motivo: `Tu pedido puede tener como máximo ${MAXIMO_POR_PEDIDO} productos` }
}

// Mensaje si el carrito ya se pasa de algún tope (por ejemplo, un carrito guardado antes de que existieran); si no, null.
export function excesoCarrito(items: ItemCarrito[]): string | null {
  const total = unidades(items)
  if (total > MAXIMO_POR_PEDIDO) return `Tu carrito tiene ${total} productos y el máximo es ${MAXIMO_POR_PEDIDO}. Quita algunos para continuar.`
  const porProducto = new Map<number, { nombre: string; cantidad: number }>()
  for (const i of items) {
    const actual = porProducto.get(i.producto.id)
    porProducto.set(i.producto.id, { nombre: i.producto.nombre, cantidad: (actual?.cantidad ?? 0) + i.cantidad })
  }
  for (const { nombre, cantidad } of porProducto.values()) {
    if (cantidad > MAXIMO_POR_PRODUCTO) return `Tienes ${cantidad} unidades de ${nombre} y el máximo es ${MAXIMO_POR_PRODUCTO}. Quita algunas para continuar.`
  }
  return null
}
