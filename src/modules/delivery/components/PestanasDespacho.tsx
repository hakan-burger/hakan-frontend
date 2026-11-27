// Pestañas del menú Despacho: pantalla 26 (pedidos listos) y 27 (pedidos en camino)
import { NavLink } from 'react-router-dom'

const PESTANAS = [
  { to: '/panel/despacho', texto: 'Pedidos listos' },
  { to: '/panel/despacho/en-camino', texto: 'En camino' },
]

export default function PestanasDespacho({ conteo }: { conteo?: Partial<Record<string, number>> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {PESTANAS.map((p) => (
        <NavLink
          key={p.to}
          to={p.to}
          end
          className={({ isActive }) =>
            `rounded-full border px-3.5 py-2 text-[13px] font-semibold ${
              isActive ? 'border-negro bg-negro text-blanco' : 'border-gris-300 bg-blanco hover:border-negro'
            }`
          }
        >
          {p.texto}
          {conteo?.[p.to] !== undefined && ` (${conteo[p.to]})`}
        </NavLink>
      ))}
    </div>
  )
}
