import { useEffect, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { fotoPlatilloUrl, type CalificacionPlatillo, type Platillo } from '@/lib/platillos'
import { Card, KpiRow, KpiCard, Table, Tr, Td, Btn, Alert, EmptyState, Stars, Spinner } from '@/components/UI'

type Props = { hotelId: string }

type FiltroEstrellas = 'todas' | 'altas' | 'bajas'

const PAGE_SIZE = 50

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
}

function promedio(cs: CalificacionPlatillo[]) {
  return cs.length ? cs.reduce((s, c) => s + c.estrellas, 0) / cs.length : 0
}

// Reseñas de platillos: lo que el cliente calificó y comentó de cada platillo. Son del negocio, no de un colaborador.
export function ResenasPlatillos({ hotelId }: Props) {
  const [platillos, setPlatillos] = useState<Platillo[]>([])
  const [califs, setCalifs] = useState<CalificacionPlatillo[]>([])
  const [loading, setLoading] = useState(true)
  const [aviso, setAviso] = useState('')
  const [filtroPlatillo, setFiltroPlatillo] = useState('all')
  const [filtroEstrellas, setFiltroEstrellas] = useState<FiltroEstrellas>('todas')
  const [soloComentarios, setSoloComentarios] = useState(false)
  const [visibles, setVisibles] = useState(PAGE_SIZE)

  useEffect(() => { load() }, [hotelId])

  async function load() {
    const [{ data: pl, error: e1 }, { data: cs, error: e2 }] = await Promise.all([
      supabase.from('platillos').select('*').eq('hotel_id', hotelId).order('orden').order('nombre'),
      supabase.from('calificaciones_platillo').select('id, resena_id, platillo_id, estrellas, comentario, created_at')
        .eq('hotel_id', hotelId).order('created_at', { ascending: false }).limit(1000),
    ])
    if (e1 || e2) setAviso('No pudimos cargar las reseñas de platillos. Recarga la página para intentar de nuevo.')
    setPlatillos((pl as Platillo[]) ?? [])
    setCalifs((cs as CalificacionPlatillo[]) ?? [])
    setLoading(false)
  }

  if (loading) return <Spinner />

  const platillo = (id: string) => platillos.find(p => p.id === id)
  const delPlatillo = filtroPlatillo === 'all' ? califs : califs.filter(c => c.platillo_id === filtroPlatillo)
  const conComentario = delPlatillo.filter(c => c.comentario?.trim())
  const filtradas = delPlatillo.filter(c => {
    if (soloComentarios && !c.comentario?.trim()) return false
    if (filtroEstrellas === 'altas') return c.estrellas >= 4
    if (filtroEstrellas === 'bajas') return c.estrellas <= 3
    return true
  })
  const porPlatillo = platillos.map(p => {
    const cs = califs.filter(c => c.platillo_id === p.id)
    return { p, n: cs.length, promedio: promedio(cs) }
  }).filter(x => x.n > 0).sort((a, b) => b.promedio - a.promedio || b.n - a.n)

  const resetPagina = () => setVisibles(PAGE_SIZE)

  return (
    <>
      {aviso && <Alert>{aviso}</Alert>}
      <KpiRow>
        <KpiCard featured label="Promedio de platillos" value={delPlatillo.length ? promedio(delPlatillo).toFixed(1) : '—'} sub="de 5 estrellas" icon="star" />
        <KpiCard label="Calificaciones" value={String(delPlatillo.length)} sub="de platillos" icon="history" />
        <KpiCard label="Comentarios" value={String(conComentario.length)} sub="con texto" icon="message" />
      </KpiRow>

      {califs.length === 0 ? (
        <div style={{ marginTop: 32 }}>
          <Card>
            <EmptyState inline icon="camera" title="Aún no hay reseñas de platillos" text="Cuando un cliente califique lo que comió desde un dock o una pulsera, aparecerá aquí." />
          </Card>
        </div>
      ) : (
        <>
          <div style={{ marginTop: 32 }}>
            <Card title="Por platillo" meta={`${porPlatillo.length} ${porPlatillo.length === 1 ? 'platillo calificado' : 'platillos calificados'}`}>
              <Table headers={['Platillo', 'Promedio', 'Calificaciones']} numCols={[1, 2]}>
                {porPlatillo.map(({ p, n, promedio: prom }) => {
                  const foto = fotoPlatilloUrl(p.foto_path)
                  return (
                    <Tr key={p.id} onClick={() => { setFiltroPlatillo(p.id); resetPagina() }} label={`Ver reseñas de ${p.nombre}`}>
                      <Td bold>
                        <span className="tk-dish-cell">
                          <span className="tk-dish-rate__thumb">{foto ? <img src={foto} alt="" loading="lazy" /> : <span aria-hidden="true">{p.nombre.charAt(0)}</span>}</span>
                          <span>{p.nombre}</span>
                        </span>
                      </Td>
                      <Td right bold>{prom.toFixed(1)}</Td>
                      <Td right muted>{n}</Td>
                    </Tr>
                  )
                })}
              </Table>
            </Card>
          </div>

          <div style={{ marginTop: 32 }}>
            <Card title="Reseñas recientes" meta={`${filtradas.length} ${filtradas.length === 1 ? 'reseña' : 'reseñas'}`}>
              <div className="tk-toolbar">
                <select className="tk-select" aria-label="Filtrar por platillo" value={filtroPlatillo} onChange={e => { setFiltroPlatillo(e.target.value); resetPagina() }}>
                  <option value="all">Todos los platillos</option>
                  {platillos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
                <select className="tk-select" aria-label="Filtrar por estrellas" value={filtroEstrellas} onChange={e => { setFiltroEstrellas(e.target.value as FiltroEstrellas); resetPagina() }}>
                  <option value="todas">Todas las estrellas</option>
                  <option value="altas">4 estrellas o más</option>
                  <option value="bajas">3 estrellas o menos</option>
                </select>
                <select className="tk-select" aria-label="Filtrar por comentario" value={soloComentarios ? 'texto' : 'todas'} onChange={e => { setSoloComentarios(e.target.value === 'texto'); resetPagina() }}>
                  <option value="todas">Con y sin comentario</option>
                  <option value="texto">Solo con comentario</option>
                </select>
              </div>
              {filtradas.length === 0 ? (
                <EmptyState inline icon="star" title="Ninguna reseña coincide con el filtro" />
              ) : (
                <>
                  <Table headers={['Platillo', 'Estrellas', 'Comentario', 'Fecha']}>
                    {filtradas.slice(0, visibles).map(c => (
                      <Tr key={c.id}>
                        <Td bold>{platillo(c.platillo_id)?.nombre ?? '—'}</Td>
                        <Td><Stars value={c.estrellas} /></Td>
                        <Td wrap>{c.comentario?.trim() || <span className="tk-muted">Sin comentario</span>}</Td>
                        <Td muted nowrap>{formatDate(c.created_at)}</Td>
                      </Tr>
                    ))}
                  </Table>
                  {visibles < filtradas.length && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
                      <Btn variant="secondary" onClick={() => setVisibles(v => v + PAGE_SIZE)}>
                        Cargar más ({filtradas.length - visibles} restantes)
                      </Btn>
                    </div>
                  )}
                </>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  )
}
