import { useEffect, useRef, useState } from 'react'
import { useStickyState } from '@/lib/sticky'
import { supabase } from '@/integrations/supabase/client'
import { getInitials, formatMXN } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import { AccesosPanel } from '@/components/AccesosPanel'
import { TakTarjetasPanel } from '@/components/TakTarjetasPanel'
import { ExpedienteModal, ColaboradorAvatar, type ColaboradorCompleto } from '@/components/ExpedienteModal'
import { EstablecimientoDashboard } from '@/routes/EstablecimientoDashboard'
import { exportCSV, formatDateFull } from '@/lib/export'
import { googleReviewUrl, limpiarPlaceId } from '@/lib/googlePlace'
import { etiquetasNegocio, TIPOS_NEGOCIO, type TipoNegocio, type Modulos, modulosDe, modulosPorDefecto, nombrePlan, MODULOS_INFO, migracionModulosPendiente } from '@/lib/negocio'
import { TIP_BASE_URL, insertarColaborador, linkColaborador } from '@/lib/slug'
import { subirFotoColaborador, subirLogoNegocio } from '@/lib/fotos'
import { GuestBar } from '@/components/GuestBar'
import { FotoPicker } from '@/components/FotoPicker'
import {
  AppLayout, PageContent, PageHeader, SectionHeader, Card, KpiRow, KpiCard,
  Table, Tr, Td, Badge, StatusBadge, ActiveBadge, Btn, IconBtn, Modal, ModalActions, FormField, Input, Select, Spinner,
  Avatar, Alert, EmptyState, Tabs, Switch, type Tone,
} from '@/components/UI'
import { Icon } from '@/components/Icon'
import { TrendBars, KpiSpark } from '@/components/Stats'

// ─── Types ───────────────────────────────────────────────────────────────────

type Hotel = { id: string; nombre: string; tipo: string | null; stripe_api_key: string | null; google_place_id: string | null; created_at: string; modulos: Partial<Modulos> | null; precio_mensual: number | null; logo_url?: string | null; color_fondo?: string | null; color_acento?: string | null }
type Dock = { id: string; hotel_id: string }
type Colaborador = { id: string; nombre: string; puesto: string | null; hotel_id: string; activo: boolean; link_unico: string; created_at: string; foto_url: string | null; telefono: string | null; fecha_ingreso: string | null; notas: string | null }
type Propina = { id: string; monto_total: number; estado: string; hotel_id: string; colaborador_id: string; created_at: string }
type Lead = { id: string; nombre: string; negocio: string; tipo: string; correo: string; mensaje: string; estado: string; notas: string | null; created_at: string }
type Espera = { id: string; correo: string; nombre: string | null; perfil: string; idioma: string; interes: string | null; avisado_at: string | null; created_at: string }
type Tab = 'resumen' | 'interesados' | 'hoteles' | 'colaboradores' | 'propinas' | 'accesos' | 'tak'

const ESTADOS_LEAD: Record<string, { label: string; tone: Tone }> = {
  nuevo: { label: 'Nuevo', tone: 'brand' },
  contactado: { label: 'Contactado', tone: 'info' },
  en_conversacion: { label: 'En conversación', tone: 'warning' },
  cliente: { label: 'Cliente', tone: 'success' },
  descartado: { label: 'Descartado', tone: 'neutral' },
}

const PERFILES_ESPERA: Record<string, string> = {
  negocio: 'Negocio',
  equipo: 'Trabaja en servicio',
  cliente: 'Cliente',
  otro: 'Otro',
}
const IDIOMAS: Record<string, string> = { es: 'Español', en: 'Inglés' }
const VISTAS_INTERESADOS = [
  { id: 'solicitudes', label: 'Solicitudes de contacto', icon: 'message' },
  { id: 'espera', label: 'Lista de espera', icon: 'userPlus' },
]

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
}
function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `hace ${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs}h`
  return `hace ${Math.floor(hrs / 24)}d`
}

const NAV = [
  { id: 'resumen', label: 'Resumen', icon: 'resumen' },
  { id: 'interesados', label: 'Interesados', icon: 'bell' },
  { id: 'hoteles', label: 'Negocios', icon: 'hotel' },
  { id: 'colaboradores', label: 'Colaboradores', icon: 'users' },
  { id: 'propinas', label: 'Propinas', icon: 'tip' },
  { id: 'accesos', label: 'Accesos', icon: 'key' },
  { id: 'tak', label: 'Mi tak!', icon: 'heart' },
]

// ─── Main ─────────────────────────────────────────────────────────────────────

export function AtlasAdmin() {
  const [tab, setTab] = useStickyState<Tab>('tak:admin:tab', 'resumen')
  const [hotels, setHotels] = useState<Hotel[]>([])
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([])
  const [propinas, setPropinas] = useState<Propina[]>([])
  const [docks, setDocks] = useState<Dock[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [leadDetalle, setLeadDetalle] = useState<Lead | null>(null)
  const [espera, setEspera] = useState<Espera[]>([])
  const [esperaDetalle, setEsperaDetalle] = useState<Espera | null>(null)
  const [vistaInteresados, setVistaInteresados] = useStickyState<'solicitudes' | 'espera'>('tak:admin:interesados', 'solicitudes')
  const [perfilFilter, setPerfilFilter] = useState('all')
  const [idiomaFilter, setIdiomaFilter] = useState('all')
  const [estadoFilter, setEstadoFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [hotelFilter, setHotelFilter] = useState('all')
  const [hotelModal, setHotelModal] = useState<Hotel | 'new' | null>(null)
  const [hotelDetalle, setHotelDetalle] = useStickyState<string | null>('tak:admin:negocio', null)
  const [colModal, setColModal] = useState<Colaborador | 'new' | null>(null)
  const [expediente, setExpediente] = useState<Colaborador | null>(null)

  useEffect(() => { loadAll() }, [])

  // Drill-down: ver hotel en detalle
  if (hotelDetalle) {
    return <EstablecimientoDashboard hotelId={hotelDetalle} onBack={() => setHotelDetalle(null)} />
  }

  function exportarPropinas() {
    exportCSV(
      'propinas-atlas',
      ['Colaborador', 'Negocio', 'Monto', 'Estado', 'Fecha'],
      propinas.map(p => {
        const col = colaboradores.find(c => c.id === p.colaborador_id)
        const hot = hotels.find(h => h.id === p.hotel_id)
        return [col?.nombre ?? '—', hot?.nombre ?? '—', p.monto_total, p.estado, formatDateFull(p.created_at)]
      })
    )
  }

  function exportarLeads() {
    exportCSV(
      'interesados-tak',
      ['Nombre', 'Negocio', 'Tipo', 'Correo', 'Mensaje', 'Estado', 'Notas', 'Fecha'],
      leads.map(l => [l.nombre, l.negocio, l.tipo, l.correo, l.mensaje, ESTADOS_LEAD[l.estado]?.label ?? l.estado, l.notas ?? '', formatDateFull(l.created_at)])
    )
  }

  function exportarEspera() {
    exportCSV(
      'lista-de-espera-tak',
      ['Correo', 'Nombre', 'Perfil', 'Idioma', 'Interés', 'Avisado', 'Fecha'],
      filteredEspera.map(e => [e.correo, e.nombre ?? '', PERFILES_ESPERA[e.perfil] ?? e.perfil, e.idioma, e.interes ?? '', e.avisado_at ? formatDateFull(e.avisado_at) : '', formatDateFull(e.created_at)])
    )
  }

  function exportarColaboradores() {
    exportCSV(
      'colaboradores-atlas',
      ['Nombre', 'Puesto', 'Negocio', 'Link NFC', 'Estado'],
      colaboradores.map(c => {
        const hot = hotels.find(h => h.id === c.hotel_id)
        return [c.nombre, c.puesto ?? '—', hot?.nombre ?? '—', c.link_unico, c.activo ? 'Activo' : 'Inactivo']
      })
    )
  }

  // loading arranca en true: solo la primera carga muestra esqueleto, las recargas en vivo son silenciosas
  async function loadAll() {
    const [{ data: h }, { data: c }, { data: p }, { data: l }, { data: dk }, { data: le }] = await Promise.all([
      supabase.from('hotels').select('*').order('created_at', { ascending: false }),
      supabase.from('colaboradores').select('*').order('created_at', { ascending: false }),
      supabase.from('propinas').select('*').order('created_at', { ascending: false }),
      supabase.from('leads').select('*').order('created_at', { ascending: false }),
      supabase.from('puntos_resena').select('id, hotel_id'),
      // Si aún no se corre db/migrations/2026-11-27_lista_espera.sql, llega vacío y no rompe nada.
      supabase.from('lista_espera').select('*').order('created_at', { ascending: false }),
    ])
    setEspera((le as Espera[]) ?? [])
    setDocks((dk as Dock[]) ?? [])
    setHotels((h as Hotel[]) ?? [])
    setColaboradores((c as Colaborador[]) ?? [])
    setPropinas((p as Propina[]) ?? [])
    setLeads((l as Lead[]) ?? [])
    setLoading(false)
  }

  const totalPropinas = propinas.reduce((s, p) => s + p.monto_total, 0)
  const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const propinasMes = propinas.filter(p => new Date(p.created_at) >= inicioMes)
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i))
    const key = d.toISOString().split('T')[0]
    const label = d.toLocaleDateString('es-MX', { weekday: 'short' })
    return { label, total: propinas.filter(p => p.created_at.startsWith(key)).reduce((s, p) => s + p.monto_total, 0) }
  })
  const totalMes = propinasMes.reduce((s, p) => s + p.monto_total, 0)

  const filteredCols = colaboradores.filter(c => {
    const matchH = hotelFilter === 'all' || c.hotel_id === hotelFilter
    const matchS = !search || c.nombre.toLowerCase().includes(search.toLowerCase()) || c.puesto?.toLowerCase().includes(search.toLowerCase())
    return matchH && matchS
  })

  const filteredLeads = leads.filter(l => estadoFilter === 'all' || l.estado === estadoFilter)
  const filteredEspera = espera.filter(e => (perfilFilter === 'all' || e.perfil === perfilFilter) && (idiomaFilter === 'all' || e.idioma === idiomaFilter)
    && (!search || e.correo.includes(search.toLowerCase()) || e.nombre?.toLowerCase().includes(search.toLowerCase())))
  const haceUnaSemana = Date.now() - 7 * 86400000
  const filteredProps = propinas.filter(p => hotelFilter === 'all' || p.hotel_id === hotelFilter)

  return (
    <AppLayout navItems={NAV} activeTab={tab} onTabChange={id => { setTab(id as Tab); setSearch(''); setHotelFilter('all'); setEstadoFilter('all'); setPerfilFilter('all'); setIdiomaFilter('all') }} title="Administración" subtitle="Operación tak!">

      <PageContent>
        {loading ? <Spinner /> : (
          <>
            {/* ══ RESUMEN ══ */}
            {tab === 'resumen' && (
              <>
                <PageHeader title="Resumen general" subtitle="Toda la plataforma, en un vistazo" />
                <KpiRow>
                  <KpiCard featured label="Propinas este mes" value={formatMXN(totalMes)} sub={`${propinasMes.length} transacciones`} icon="tip"><KpiSpark values={last7.map(d => d.total)} /></KpiCard>
                  <KpiCard label="Total histórico" value={formatMXN(totalPropinas)} sub={`${propinas.length} pagos`} icon="trend" />
                  <KpiCard label="Negocios activos" value={String(hotels.length)} icon="hotel" />
                  <KpiCard label="Colaboradores" value={String(colaboradores.filter(c => c.activo).length)} sub="activos" icon="users" />
                </KpiRow>

                <Card title="Propinas de los últimos 7 días" meta="Toda la plataforma, por día" className="tk-mb">
                  <TrendBars data={last7} label="Propinas de la plataforma en los últimos 7 días" format={n => formatMXN(n).replace('MX$', '$')} />
                </Card>

                <div className="tk-grid-2">
                  <section>
                    <SectionHeader title="Negocios" subtitle="Toca un negocio para ver su panel" />
                    {hotels.length === 0 ? (
                      <EmptyState icon="hotel" title="Aún no hay negocios" text="Registra el primer negocio desde la sección Negocios." />
                    ) : (
                      <Table headers={['Negocio', 'Colaboradores', 'Total']} numCols={[1, 2]}>
                        {hotels.slice(0, 6).map(h => {
                          const cols = colaboradores.filter(c => c.hotel_id === h.id).length
                          const total = propinas.filter(p => p.hotel_id === h.id).reduce((s, p) => s + p.monto_total, 0)
                          return (
                            <Tr key={h.id} onClick={() => setHotelDetalle(h.id)} label={`Ver panel de ${h.nombre}`}>
                              <Td bold>
                                <span className="tk-cell-person"><Avatar name={h.nombre} size={32} /><span>{h.nombre}</span></span>
                              </Td>
                              <Td right muted>{cols}</Td>
                              <Td right bold>{formatMXN(total)}</Td>
                            </Tr>
                          )
                        })}
                      </Table>
                    )}
                  </section>

                  {/* Actividad reciente */}
                  <section>
                    <SectionHeader title="Actividad reciente" subtitle="Últimas propinas registradas" />
                    {propinas.length === 0 ? (
                      <EmptyState icon="tip" title="Sin propinas todavía" text="Las propinas aparecerán aquí en cuanto se registren." />
                    ) : (
                      <Table headers={['Colaborador', 'Negocio', 'Monto', 'Estado']} numCols={[2]}>
                        {propinas.slice(0, 8).map(p => {
                          const col = colaboradores.find(c => c.id === p.colaborador_id)
                          const hot = hotels.find(h => h.id === p.hotel_id)
                          return (
                            <Tr key={p.id}>
                              <Td bold>{col?.nombre ?? '—'}</Td>
                              <Td muted>{hot?.nombre ?? '—'}</Td>
                              <Td right bold>{formatMXN(p.monto_total)}</Td>
                              <Td><StatusBadge estado={p.estado} /></Td>
                            </Tr>
                          )
                        })}
                      </Table>
                    )}
                  </section>
                </div>
              </>
            )}

            {/* ══ HOTELES ══ */}
            {tab === 'hoteles' && (
              <>
                <PageHeader
                  title="Negocios"
                  subtitle={`${hotels.length} negocios · cobro mensual ${formatMXN(hotels.reduce((s, h) => s + (h.precio_mensual ?? 0), 0))}`}
                  action={<Btn icon="plus" onClick={() => setHotelModal('new')}>Nuevo negocio</Btn>}
                />
                {hotels.length === 0 ? (
                  <EmptyState icon="hotel" title="Aún no hay negocios registrados" text="Crea el primer negocio para empezar a sumar colaboradores." action={<Btn icon="plus" onClick={() => setHotelModal('new')}>Nuevo negocio</Btn>} />
                ) : (
                  <Table headers={['Negocio', 'Tipo', 'Plan', 'Docks', 'Colaboradores', 'Mensual', 'Desde', '']} numCols={[3, 4, 5]}>
                    {hotels.map(h => {
                      const cols = colaboradores.filter(c => c.hotel_id === h.id)
                      const et = etiquetasNegocio(h.tipo)
                      const m = modulosDe(h)
                      return (
                        <Tr key={h.id}>
                          <Td bold>
                            <span className="tk-cell-person"><Avatar name={h.nombre} size={36} /><span>{h.nombre}</span></span>
                          </Td>
                          <Td><Badge text={et.singularCap} tone={et.tipo === 'hotel' ? 'info' : et.tipo === 'restaurante' ? 'warning' : 'success'} /></Td>
                          <Td><Badge text={nombrePlan(m)} tone={m.colaboradores ? 'info' : 'neutral'} /></Td>
                          <Td right muted>{docks.filter(d => d.hotel_id === h.id).length}</Td>
                          <Td right muted>{m.colaboradores ? cols.length : '—'}</Td>
                          <Td right bold>{h.precio_mensual != null ? formatMXN(h.precio_mensual) : 'Sin precio'}</Td>
                          <Td muted nowrap>{formatDate(h.created_at)}</Td>
                          <Td>
                            <div className="tk-row-actions">
                              <Btn small variant="secondary" onClick={() => setHotelDetalle(h.id)}>Ver panel</Btn>
                              <IconBtn small icon="edit" label={`Editar ${h.nombre}`} onClick={() => setHotelModal(h)} />
                            </div>
                          </Td>
                        </Tr>
                      )
                    })}
                  </Table>
                )}
              </>
            )}

            {/* ══ COLABORADORES ══ */}
            {tab === 'colaboradores' && (
              <>
                <PageHeader
                  title="Colaboradores"
                  subtitle={`${colaboradores.length} colaboradores en la plataforma`}
                  action={
                    <>
                      <Btn variant="secondary" icon="download" onClick={exportarColaboradores}>Exportar CSV</Btn>
                      <Btn variant="secondary" icon="key" onClick={() => setTab('accesos')}>Accesos</Btn>
                      <Btn icon="plus" onClick={() => setColModal('new')}>Nuevo colaborador</Btn>
                    </>
                  }
                />
                {/* Filtros */}
                <div className="tk-toolbar" role="search">
                  <span className="tk-input-wrap tk-input-wrap--icon">
                    <Icon name="search" className="tk-input-wrap__icon" />
                    <input
                      className="tk-input"
                      aria-label="Buscar colaborador"
                      placeholder="Buscar por nombre o puesto"
                      value={search} onChange={e => setSearch(e.target.value)}
                    />
                  </span>
                  <select className="tk-select" aria-label="Filtrar por negocio" value={hotelFilter} onChange={e => setHotelFilter(e.target.value)}>
                    <option value="all">Todos los negocios</option>
                    {hotels.map(h => <option key={h.id} value={h.id}>{h.nombre}</option>)}
                  </select>
                </div>
                {filteredCols.length === 0 ? (
                  <EmptyState icon="users" title="No se encontraron colaboradores" text={search || hotelFilter !== 'all' ? 'Prueba con otro nombre o cambia el filtro de negocio.' : 'Agrega el primer colaborador para generar su enlace NFC.'} />
                ) : (
                  <Table headers={['Colaborador', 'Puesto', 'Negocio', 'Enlace NFC', 'Propinas', 'Total', 'Estado', '']} numCols={[4, 5]}>
                    {filteredCols.map(c => {
                      const hotel = hotels.find(h => h.id === c.hotel_id)
                      const props = propinas.filter(p => p.colaborador_id === c.id)
                      const total = props.reduce((s, p) => s + p.monto_total, 0)
                      return (
                        <Tr key={c.id}>
                          <Td bold>
                            <span className="tk-cell-person"><ColaboradorAvatar col={c} size={36} /><span>{c.nombre}</span></span>
                          </Td>
                          <Td muted>{c.puesto ?? '—'}</Td>
                          <Td muted>{hotel?.nombre ?? '—'}</Td>
                          <Td>
                            <CopyLink linkUnico={c.link_unico} />
                          </Td>
                          <Td right muted>{props.length}</Td>
                          <Td right bold>{formatMXN(total)}</Td>
                          <Td><ActiveBadge activo={c.activo} /></Td>
                          <Td>
                            <div className="tk-row-actions">
                              <Btn small variant="secondary" onClick={() => setExpediente(c)}>Expediente</Btn>
                              <IconBtn small icon="edit" label={`Editar ${c.nombre}`} onClick={() => setColModal(c)} />
                            </div>
                          </Td>
                        </Tr>
                      )
                    })}
                  </Table>
                )}
              </>
            )}

            {/* ══ INTERESADOS ══ */}
            {tab === 'interesados' && (
              <div className="tk-mb">
                <Tabs items={VISTAS_INTERESADOS.map(v => v.id === 'espera' ? { ...v, label: `${v.label} (${espera.length})` } : { ...v, label: `${v.label} (${leads.length})` })} active={vistaInteresados} onChange={id => { setVistaInteresados(id as 'solicitudes' | 'espera'); setSearch('') }} />
              </div>
            )}

            {tab === 'interesados' && vistaInteresados === 'espera' && (
              <>
                <PageHeader title="Lista de espera" subtitle="Personas que quieren enterarse del lanzamiento oficial" action={<Btn variant="secondary" icon="download" onClick={exportarEspera} disabled={filteredEspera.length === 0}>Exportar CSV</Btn>} />
                <KpiRow>
                  <KpiCard featured label="En la lista" value={String(espera.length)} sub="personas" icon="userPlus" />
                  <KpiCard label="Esta semana" value={String(espera.filter(e => new Date(e.created_at).getTime() >= haceUnaSemana).length)} sub="nuevos registros" icon="trend" />
                  <KpiCard label="Negocios" value={String(espera.filter(e => e.perfil === 'negocio').length)} sub="tienen o administran uno" icon="hotel" />
                  <KpiCard label="Idioma" value={`${espera.filter(e => e.idioma === 'es').length} ES · ${espera.filter(e => e.idioma === 'en').length} EN`} sub="para el aviso de lanzamiento" icon="message" />
                </KpiRow>
                <div className="tk-toolbar">
                  <input className="tk-input" type="search" aria-label="Buscar por correo o nombre" placeholder="Buscar correo o nombre" value={search} onChange={e => setSearch(e.target.value)} />
                  <select className="tk-select" aria-label="Filtrar por perfil" value={perfilFilter} onChange={e => setPerfilFilter(e.target.value)}>
                    <option value="all">Todos los perfiles</option>
                    {Object.entries(PERFILES_ESPERA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <select className="tk-select" aria-label="Filtrar por idioma" value={idiomaFilter} onChange={e => setIdiomaFilter(e.target.value)}>
                    <option value="all">Todos los idiomas</option>
                    {Object.entries(IDIOMAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                {filteredEspera.length === 0 ? (
                  <EmptyState icon="userPlus" title={espera.length ? 'Nadie coincide con estos filtros' : 'Aún no hay nadie en la lista de espera'} text={espera.length ? undefined : 'Quienes se unan desde la página (botón “Únete a la lista de espera”) aparecerán aquí.'} />
                ) : (
                  <Table headers={['Correo', 'Nombre', 'Perfil', 'Idioma', 'Fecha']}>
                    {filteredEspera.map(e => (
                      <Tr key={e.id} onClick={() => setEsperaDetalle(e)} label={`Ver registro de ${e.correo}`}>
                        <Td bold>{e.correo}</Td>
                        <Td muted>{e.nombre ?? '—'}</Td>
                        <Td muted>{PERFILES_ESPERA[e.perfil] ?? e.perfil}{e.interes ? ` · ${e.interes}` : ''}</Td>
                        <Td><Badge text={e.idioma.toUpperCase()} tone={e.idioma === 'en' ? 'info' : 'neutral'} />{e.avisado_at && <> <Badge text="Avisado" tone="success" /></>}</Td>
                        <Td muted nowrap>{timeAgo(e.created_at)}</Td>
                      </Tr>
                    ))}
                  </Table>
                )}
              </>
            )}

            {tab === 'interesados' && vistaInteresados === 'solicitudes' && (
              <>
                <PageHeader title="Interesados" subtitle="Solicitudes del formulario de contacto" action={<Btn variant="secondary" icon="download" onClick={exportarLeads} disabled={leads.length === 0}>Exportar CSV</Btn>} />
                <KpiRow>
                  <KpiCard featured label="Nuevos" value={String(leads.filter(l => l.estado === 'nuevo').length)} sub="sin contactar" icon="bell" />
                  <KpiCard label="En seguimiento" value={String(leads.filter(l => l.estado === 'contactado' || l.estado === 'en_conversacion').length)} icon="message" />
                  <KpiCard label="Clientes" value={String(leads.filter(l => l.estado === 'cliente').length)} icon="success" />
                  <KpiCard label="Total" value={String(leads.length)} sub="solicitudes" icon="history" />
                </KpiRow>
                <div className="tk-toolbar">
                  <select className="tk-select" aria-label="Filtrar por estado" value={estadoFilter} onChange={e => setEstadoFilter(e.target.value)}>
                    <option value="all">Todos los estados</option>
                    {Object.entries(ESTADOS_LEAD).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                {filteredLeads.length === 0 ? (
                  <EmptyState icon="bell" title={leads.length ? 'Ningún interesado con este estado' : 'Aún no hay interesados'} text={leads.length ? undefined : 'Las solicitudes del formulario de contacto de la página aparecerán aquí.'} />
                ) : (
                  <Table headers={['Nombre', 'Negocio', 'Correo', 'Estado', 'Fecha']}>
                    {filteredLeads.map(l => (
                      <Tr key={l.id} onClick={() => setLeadDetalle(l)} label={`Ver solicitud de ${l.nombre}`}>
                        <Td bold>{l.nombre}</Td>
                        <Td muted>{l.negocio} · {l.tipo}</Td>
                        <Td muted>{l.correo}</Td>
                        <Td><Badge text={ESTADOS_LEAD[l.estado]?.label ?? l.estado} tone={ESTADOS_LEAD[l.estado]?.tone ?? 'neutral'} /></Td>
                        <Td muted nowrap>{timeAgo(l.created_at)}</Td>
                      </Tr>
                    ))}
                  </Table>
                )}
              </>
            )}

            {/* ══ PROPINAS ══ */}
            {tab === 'accesos' && (
              <AccesosPanel miRol="atlas_admin" hotels={hotels} colaboradores={colaboradores} />
            )}

            {tab === 'tak' && <TakTarjetasPanel onAbrirNegocio={setHotelDetalle} />}

            {tab === 'propinas' && (
              <>
                <PageHeader title="Propinas" subtitle="Historial completo de transacciones" action={<Btn variant="secondary" icon="download" onClick={exportarPropinas}>Exportar CSV</Btn>} />
                <div className="tk-toolbar">
                  <select className="tk-select" aria-label="Filtrar por negocio" value={hotelFilter} onChange={e => setHotelFilter(e.target.value)}>
                    <option value="all">Todos los negocios</option>
                    {hotels.map(h => <option key={h.id} value={h.id}>{h.nombre}</option>)}
                  </select>
                </div>
                <KpiRow>
                  <KpiCard label="Total filtrado" value={formatMXN(filteredProps.reduce((s, p) => s + p.monto_total, 0))} icon="coins" />
                  <KpiCard label="Transacciones" value={String(filteredProps.length)} icon="history" />
                  <KpiCard label="Promedio" value={filteredProps.length ? formatMXN(filteredProps.reduce((s, p) => s + p.monto_total, 0) / filteredProps.length) : '—'} icon="chart" />
                </KpiRow>
                {filteredProps.length === 0 ? (
                  <EmptyState icon="tip" title="No hay propinas registradas" text="Cuando un huésped deje una propina aparecerá aquí." />
                ) : (
                  <Table headers={['Colaborador', 'Negocio', 'Monto', 'Estado', 'Fecha']} numCols={[2]}>
                    {filteredProps.slice(0, 100).map(p => {
                      const col = colaboradores.find(c => c.id === p.colaborador_id)
                      const hot = hotels.find(h => h.id === p.hotel_id)
                      return (
                        <Tr key={p.id}>
                          <Td bold>{col?.nombre ?? '—'}</Td>
                          <Td muted>{hot?.nombre ?? '—'}</Td>
                          <Td right bold>{formatMXN(p.monto_total)}</Td>
                          <Td><StatusBadge estado={p.estado} /></Td>
                          <Td muted nowrap>{timeAgo(p.created_at)}</Td>
                        </Tr>
                      )
                    })}
                  </Table>
                )}
              </>
            )}
          </>
        )}
      </PageContent>

      {/* ── Modals ── */}
      {hotelModal !== null && (
        <HotelModal
          hotel={hotelModal === 'new' ? null : hotelModal}
          onClose={() => setHotelModal(null)}
          onSave={() => { setHotelModal(null); loadAll() }}
        />
      )}
      {colModal !== null && (
        <ColaboradorModal
          colaborador={colModal === 'new' ? null : colModal}
          hotels={hotels}
          onClose={() => setColModal(null)}
          onSave={() => { setColModal(null); loadAll() }}
        />
      )}

      {esperaDetalle && <EsperaModal registro={esperaDetalle} onClose={() => setEsperaDetalle(null)} onSave={() => { setEsperaDetalle(null); loadAll() }} />}
      {leadDetalle && <LeadModal lead={leadDetalle} onClose={() => setLeadDetalle(null)} onSave={() => { setLeadDetalle(null); loadAll() }} />}
      {expediente && <ExpedienteModal colaborador={expediente as ColaboradorCompleto} onClose={() => setExpediente(null)} onSave={() => { setExpediente(null); loadAll() }} />}
    </AppLayout>
  )
}

// ─── Lista de espera: detalle ───────────────────────────────────────────────

function EsperaModal({ registro, onClose, onSave }: { registro: Espera; onClose: () => void; onSave: () => void }) {
  const [saving, setSaving] = useState(false)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const [error, setError] = useState('')

  async function marcarAvisado() {
    setSaving(true); setError('')
    const { error: e } = await supabase.from('lista_espera').update({ avisado_at: registro.avisado_at ? null : new Date().toISOString() }).eq('id', registro.id)
    setSaving(false)
    if (e) { setError(e.message); return }
    onSave()
  }

  async function borrar() {
    setSaving(true); setError('')
    const { error: e } = await supabase.from('lista_espera').delete().eq('id', registro.id)
    setSaving(false)
    if (e) { setError(e.message); return }
    onSave()
  }

  const asunto = 'tak! — thanks are kind!'
  return (
    <Modal title={registro.nombre || registro.correo} onClose={onClose}>
      <p className="tk-muted" style={{ marginBottom: 16 }}>
        {PERFILES_ESPERA[registro.perfil] ?? registro.perfil} · {IDIOMAS[registro.idioma] ?? registro.idioma} · se unió el {formatDate(registro.created_at)}
      </p>
      <FormField label="Correo">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>{registro.correo}</span>
          <Btn small variant="secondary" icon="external" onClick={() => window.open(`mailto:${registro.correo}?subject=${encodeURIComponent(asunto)}`)}>Escribir</Btn>
        </div>
      </FormField>
      {registro.interes && <FormField label="Interés"><p>{registro.interes}</p></FormField>}
      <FormField label="Aviso de lanzamiento" hint={`Escríbele en ${registro.idioma === 'en' ? 'inglés' : 'español'}: es el idioma en que vio la página.`}>
        <p>{registro.avisado_at ? `Avisado el ${formatDate(registro.avisado_at)}` : 'Aún no se le avisa.'}</p>
      </FormField>
      {error && <Alert>{error}</Alert>}
      {confirmarBorrar && <Alert tone="warning">¿Quitar a {registro.correo} de la lista de espera? Esto no se puede deshacer.</Alert>}
      <ModalActions>
        {confirmarBorrar ? (
          <>
            <Btn variant="secondary" onClick={() => setConfirmarBorrar(false)}>Cancelar</Btn>
            <Btn variant="danger" icon="trash" onClick={borrar} disabled={saving} loading={saving}>Quitar de la lista</Btn>
          </>
        ) : (
          <>
            <Btn variant="text" icon="trash" onClick={() => setConfirmarBorrar(true)}>Quitar</Btn>
            <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
            <Btn icon={registro.avisado_at ? undefined : 'check'} onClick={marcarAvisado} disabled={saving} loading={saving}>{registro.avisado_at ? 'Desmarcar avisado' : 'Marcar como avisado'}</Btn>
          </>
        )}
      </ModalActions>
    </Modal>
  )
}

// ─── Lead Modal ───────────────────────────────────────────────────────────────

function LeadModal({ lead, onClose, onSave }: { lead: Lead; onClose: () => void; onSave: () => void }) {
  const [estado, setEstado] = useState(lead.estado)
  const [notas, setNotas] = useState(lead.notas ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    setSaving(true)
    setError('')
    const { error: errorUpdate } = await supabase.from('leads').update({ estado, notas: notas.trim() || null }).eq('id', lead.id)
    setSaving(false)
    if (errorUpdate) { setError(errorUpdate.message); return }
    onSave()
  }

  return (
    <Modal title={lead.nombre} onClose={onClose}>
      <p className="tk-muted" style={{ marginBottom: 16 }}>{lead.negocio} · {lead.tipo} · {formatDate(lead.created_at)}</p>
      <FormField label="Correo">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>{lead.correo}</span>
          <Btn small variant="secondary" icon="external" onClick={() => window.open(`mailto:${lead.correo}?subject=${encodeURIComponent('tak! para ' + lead.negocio)}`)}>Escribir</Btn>
        </div>
      </FormField>
      <FormField label="Mensaje">
        <p style={{ whiteSpace: 'pre-wrap' }}>{lead.mensaje}</p>
      </FormField>
      <FormField label="Estado">
        <Select value={estado} onChange={setEstado}>
          {Object.entries(ESTADOS_LEAD).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </FormField>
      <FormField label="Notas internas" hint="Solo las ve el equipo de tak!.">
        <textarea className="tk-textarea" rows={3} value={notas} onChange={e => setNotas(e.target.value)} placeholder="Ej. Llamada agendada el martes." />
      </FormField>
      {error && <Alert>{error}</Alert>}
      <ModalActions>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={handleSave} disabled={saving} loading={saving}>{saving ? 'Guardando…' : 'Guardar'}</Btn>
      </ModalActions>
    </Modal>
  )
}

// ─── Hotel Modal ──────────────────────────────────────────────────────────────

// Color de la liga con marca: null = el de tak!
function ColorMarca({ label, value, onChange, opciones }: { label: string; value: string | null; onChange: (v: string | null) => void; opciones: [string, string][] }) {
  const chip = (activo: boolean, onClick: () => void, color: string | null, texto: string) => (
    <Btn small variant={activo ? 'primary' : 'secondary'} onClick={onClick}>
      <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 999, marginRight: 6, verticalAlign: -2, background: color ?? 'var(--brand-500)', boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 15%)' }} />
      {texto}
    </Btn>
  )
  const propio = !!value && !opciones.some(([c]) => c === value)
  return (
    <div style={{ marginTop: 12 }}>
      <span className="tk-field__label">{label}</span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
        {chip(!value, () => onChange(null), null, 'tak!')}
        {opciones.map(([c, n]) => <span key={c}>{chip(value === c, () => onChange(c), c, n)}</span>)}
        <label className={`tk-btn tk-btn--sm tk-btn--${propio ? 'primary' : 'secondary'}`} style={{ cursor: 'pointer' }}>
          <input type="color" value={value ?? '#f57c73'} onChange={e => onChange(e.target.value)}
            style={{ width: 18, height: 18, padding: 0, border: 0, background: 'none', marginRight: 6, cursor: 'pointer' }} />
          {propio ? value : 'Otro'}
        </label>
      </div>
    </div>
  )
}

function HotelModal({ hotel, onClose, onSave }: { hotel: Hotel | null; onClose: () => void; onSave: () => void }) {
  const [nombre, setNombre] = useState(hotel?.nombre ?? '')
  const [stripe, setStripe] = useState(hotel?.stripe_api_key ?? '')
  const [placeId, setPlaceId] = useState(hotel?.google_place_id ?? '')
  const [tipo, setTipo] = useState<TipoNegocio>(etiquetasNegocio(hotel?.tipo).tipo)
  const [modulos, setModulos] = useState<Modulos>(hotel ? modulosDe(hotel) : modulosPorDefecto(tipo))
  const [precio, setPrecio] = useState(hotel?.precio_mensual != null ? String(hotel.precio_mensual) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [migracionPendiente, setMigracionPendiente] = useState(false)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoQuitado, setLogoQuitado] = useState(false)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [colorFondo, setColorFondo] = useState<string | null>(hotel?.color_fondo ?? null)
  const [colorAcento, setColorAcento] = useState<string | null>(hotel?.color_acento ?? null)
  const logoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!logoFile) { setLogoPreview(null); return }
    const url = URL.createObjectURL(logoFile)
    setLogoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [logoFile])
  const logoActual = logoPreview ?? (logoQuitado ? null : hotel?.logo_url ?? null)

  useEffect(() => { migracionModulosPendiente().then(setMigracionPendiente) }, [])

  const preview = limpiarPlaceId(placeId)

  // Al elegir tipo en un negocio nuevo, se aplican los módulos típicos de ese giro
  function cambiarTipo(v: TipoNegocio) {
    setTipo(v)
    if (!hotel) setModulos(modulosPorDefecto(v))
  }

  async function handleSave() {
    if (!nombre.trim()) { setError('El nombre es requerido'); return }
    if (!modulos.docks && !modulos.colaboradores) { setError('Activa docks o colaboradores con pulsera'); return }
    if (precio.trim() && (isNaN(Number(precio)) || Number(precio) < 0)) { setError('El precio debe ser un número válido'); return }
    if (hotel && preview.error) { setError(preview.error); return }
    const guardados: Modulos = { ...modulos, propinas: modulos.propinas && modulos.colaboradores, platillos_pulsera: modulos.platillos_pulsera && modulos.colaboradores }
    const extra = { modulos: guardados, precio_mensual: precio.trim() ? Number(precio) : null }
    setSaving(true)
    setError('')
    try {
      let hotelId = hotel?.id
      if (hotel) {
        const { error: errorUpdate } = await supabase.from('hotels').update({ nombre: nombre.trim(), tipo, stripe_api_key: stripe.trim() || null, ...extra }).eq('id', hotel.id)
        if (errorUpdate) { setError(errorUpdate.message); return }
        if (preview.valor !== (hotel.google_place_id ?? '')) {
          const { error: errorPlace } = await supabase.rpc('set_hotel_google_place_id', { p_hotel_id: hotel.id, p_place_id: preview.valor })
          if (errorPlace) { setError('No se pudo guardar el Google Place ID: ' + errorPlace.message); return }
        }
      } else {
        const { data: nuevo, error: errorInsert } = await supabase.from('hotels').insert({ nombre: nombre.trim(), tipo, stripe_api_key: stripe.trim() || null, ...extra }).select('id').single()
        if (errorInsert) { setError(errorInsert.message); return }
        hotelId = nuevo.id
      }
      if (hotelId && (logoFile || (logoQuitado && hotel?.logo_url))) {
        try {
          const logo_url = logoFile ? await subirLogoNegocio(hotelId, logoFile) : null
          const { error: errorLogo } = await supabase.from('hotels').update({ logo_url }).eq('id', hotelId)
          if (errorLogo) throw new Error(errorLogo.message)
        } catch (e: any) { setError('El negocio se guardó, pero el logo no: ' + e.message); return }
      }
      if (hotelId && (colorFondo !== (hotel?.color_fondo ?? null) || colorAcento !== (hotel?.color_acento ?? null))) {
        const { error: errorColores } = await supabase.from('hotels').update({ color_fondo: colorFondo, color_acento: colorAcento }).eq('id', hotelId)
        if (errorColores) { setError('El negocio se guardó, pero los colores no (¿falta la migración 2026-12-17_colores_liga.sql?): ' + errorColores.message); return }
      }
      onSave()
    } catch (e: any) { setError(e.message) } finally { setSaving(false) }
  }

  return (
    <Modal title={hotel ? 'Editar negocio' : 'Nuevo negocio'} onClose={onClose}>
      <FormField label="Nombre del negocio">
        <Input value={nombre} onChange={setNombre} placeholder="Ej. Hotel Camino Real" />
      </FormField>
      <FormField label="Tipo de negocio" hint="Define la bienvenida y los módulos típicos de su giro">
        <Select value={tipo} onChange={v => cambiarTipo(v as TipoNegocio)}>
          {TIPOS_NEGOCIO.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
      </FormField>
      {/* div y no FormField: dentro de un <label> cualquier clic activaría el primer switch */}
      <div className="tk-field">
        <span className="tk-field__label">Funciones activas</span>
        {migracionPendiente && (
          <Alert tone="warning">Falta correr la migración de funciones en la base de datos. Lo que guardes aquí se queda registrado, pero las ligas no lo toman en cuenta: se ven sin propinas y sin platillos en la pulsera.</Alert>
        )}
        <div className="tk-switches">
          {MODULOS_INFO.filter(i => !i.soloRestaurante || tipo === 'restaurante').map(i => {
            const dependeDePulsera = i.key === 'propinas' || i.key === 'platillos_pulsera'
            return (
              <Switch key={i.key} label={i.label} desc={i.desc}
                checked={modulos[i.key] && (!dependeDePulsera || modulos.colaboradores)}
                disabled={dependeDePulsera && !modulos.colaboradores}
                onChange={v => setModulos({ ...modulos, [i.key]: v })} />
            )
          })}
        </div>
        {modulos.marca && (
          <div style={{ marginTop: 12 }}>
            <div className="tk-guest tk-guest--preview" style={{ minHeight: 0, borderRadius: 16, marginBottom: 8, paddingBottom: 12 }}>
              <GuestBar logo={logoActual} fondo={colorFondo} acento={colorAcento} nombre={nombre} tag="Así se ve la liga" />
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Btn small variant="secondary" icon="camera" onClick={() => logoRef.current?.click()}>{logoActual ? 'Cambiar logo' : 'Subir logo'}</Btn>
              {logoActual && <Btn small variant="text" icon="trash" onClick={() => { setLogoFile(null); setLogoQuitado(true); if (logoRef.current) logoRef.current.value = '' }}>Quitar</Btn>}
            </div>
            <span className="tk-field__hint">PNG con fondo transparente, horizontal de preferencia. Sin logo, la liga se ve con el de tak!.</span>
            <ColorMarca label="Fondo de la liga" value={colorFondo} onChange={setColorFondo}
              opciones={[['#ffffff', 'Blanco'], ['#f7f1e8', 'Crema'], ['#141414', 'Negro']]} />
            <ColorMarca label="Botones y estrellas" value={colorAcento} onChange={setColorAcento} opciones={[]} />
            <input ref={logoRef} type="file" accept="image/png,image/webp" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) { setLogoFile(f); setLogoQuitado(false) } }} />
          </div>
        )}
        <span className="tk-field__hint">
          Plan: {nombrePlan(modulos)}.{modulos.propinas && modulos.colaboradores ? ' El cobro real de propinas requiere Conekta; mientras tanto solo funciona en negocios demo.' : ''}
        </span>
      </div>
      <FormField label="Precio mensual (MXN)" hint="Lo que se le cobra al negocio cada mes. Opcional.">
        <Input value={precio} onChange={setPrecio} placeholder="0.00" inputMode="decimal" />
      </FormField>
      <FormField label="Clave API de Stripe" hint="Opcional. Necesaria para procesar pagos reales.">
        <Input value={stripe} onChange={setStripe} placeholder="sk_live_..." />
      </FormField>
      {hotel && (
        <FormField label="Google Place ID" hint="Lo configura el equipo de tak! por cliente. Pega el Place ID (ChIJ…) o el enlace completo de Google. Vacío = sin Google.">
          <Input value={placeId} onChange={setPlaceId} placeholder="ChIJ…" />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
            <Badge text={hotel.google_place_id ? 'Google conectado' : 'Sin configurar'} tone={hotel.google_place_id ? 'success' : 'neutral'} />
            <Btn
              small
              variant="secondary"
              icon="external"
              disabled={!preview.valor || !!preview.error}
              onClick={() => window.open(googleReviewUrl(preview.valor), '_blank', 'noopener')}
            >
              Probar enlace
            </Btn>
          </div>
          {preview.error && <p className="tk-muted" style={{ marginTop: 6 }}>{preview.error}</p>}
          {!preview.error && preview.advertencia && <p className="tk-muted" style={{ marginTop: 6 }}>{preview.advertencia}</p>}
        </FormField>
      )}
      {error && <Alert>{error}</Alert>}
      <ModalActions>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={handleSave} disabled={saving} loading={saving}>{saving ? 'Guardando…' : 'Guardar'}</Btn>
      </ModalActions>
    </Modal>
  )
}

// ─── Colaborador Modal ────────────────────────────────────────────────────────

function ColaboradorModal({ colaborador, hotels, onClose, onSave }: { colaborador: Colaborador | null; hotels: Hotel[]; onClose: () => void; onSave: () => void }) {
  const [nombre, setNombre] = useState(colaborador?.nombre ?? '')
  const [puesto, setPuesto] = useState(colaborador?.puesto ?? '')
  const [hotelId, setHotelId] = useState(colaborador?.hotel_id ?? hotels[0]?.id ?? '')
  const [link, setLink] = useState(colaborador?.link_unico ?? '')
  const [linkManual, setLinkManual] = useState(false)
  const [activo, setActivo] = useState(colaborador?.activo ?? true)
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [fotoQuitada, setFotoQuitada] = useState(false)
  // Si el alta salió bien pero la foto falló, el siguiente "Guardar" ya no vuelve a crear
  const [creadoId, setCreadoId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const nombreDeNegocio = (id: string) => hotels.find(h => h.id === id)?.nombre ?? ''

  // Mientras el enlace no se edite a mano, se genera con nombre + negocio
  function handleNombre(v: string) {
    setNombre(v)
    if (!colaborador && !linkManual) setLink(linkColaborador(v, nombreDeNegocio(hotelId)))
  }

  function handleNegocio(id: string) {
    setHotelId(id)
    if (!colaborador && !linkManual) setLink(linkColaborador(nombre, nombreDeNegocio(id)))
  }

  async function handleSave() {
    if (!nombre.trim() || !hotelId || (!colaborador && !creadoId && !link.trim())) { setError('Completa todos los campos requeridos'); return }
    setSaving(true); setError('')
    try {
      let id = colaborador?.id ?? creadoId
      if (id) {
        // El enlace de un colaborador existente no cambia: la pulsera NFC ya programada depende de él
        const { error: err } = await supabase.from('colaboradores').update({ nombre: nombre.trim(), puesto: puesto.trim() || null, hotel_id: hotelId, activo, ...(fotoQuitada && !fotoFile ? { foto_url: null } : {}) }).eq('id', id)
        if (err) { setError(err.message); return }
      } else {
        const res = await insertarColaborador({ nombre: nombre.trim(), puesto: puesto.trim() || null, hotel_id: hotelId, activo: true }, link.trim(), linkManual)
        if (res.error) { setError(res.error); return }
        id = res.id ?? null
        if (id) setCreadoId(id)
      }
      if (fotoFile && id) {
        try {
          const url = await subirFotoColaborador(id, fotoFile)
          const { error: errFoto } = await supabase.from('colaboradores').update({ foto_url: url }).eq('id', id)
          if (errFoto) throw errFoto
        } catch (e: any) {
          setError(`Los datos se guardaron, pero la foto no se subió: ${e.message}. Intenta de nuevo.`)
          return
        }
      }
      onSave()
    } catch (e: any) { setError(e.message) } finally { setSaving(false) }
  }

  return (
    <Modal title={colaborador ? 'Editar colaborador' : 'Nuevo colaborador'} onClose={onClose}>
      <FotoPicker nombre={nombre} value={colaborador?.foto_url ?? null} file={fotoFile} quitada={fotoQuitada}
        onChange={(f, quitar) => { setFotoFile(f); setFotoQuitada(!!quitar) }} />
      <FormField label="Nombre completo">
        <Input value={nombre} onChange={handleNombre} placeholder="Jorge Martínez" />
      </FormField>
      <FormField label="Puesto">
        <Input value={puesto} onChange={setPuesto} placeholder="Botones, Spa, Recepción..." />
      </FormField>
      <FormField label="Negocio">
        <Select value={hotelId} onChange={handleNegocio}>
          {hotels.map(h => <option key={h.id} value={h.id}>{h.nombre}</option>)}
        </Select>
      </FormField>
      {colaborador ? (
        <FormField label="Enlace único NFC" hint="Cambiar este enlace deja de funcionar la pulsera NFC ya programada">
          <span className="tk-link"><span className="tk-link__path">{`${TIP_BASE_URL}/${colaborador.link_unico}`}</span></span>
        </FormField>
      ) : (
        <FormField label="Enlace único NFC" hint={`Se genera con nombre y negocio; puedes editarlo. Dirección de propina: ${TIP_BASE_URL}/${link || '…'}`}>
          <Input value={link} onChange={v => { setLink(v); setLinkManual(true) }} placeholder="jorge-martinez-nombre-negocio" />
        </FormField>
      )}
      {colaborador && (
        <FormField label="Estado">
          <Select value={activo ? 'activo' : 'inactivo'} onChange={v => setActivo(v === 'activo')}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </Select>
        </FormField>
      )}
      {error && <Alert>{error}</Alert>}
      <ModalActions>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={handleSave} disabled={saving} loading={saving}>{saving ? 'Guardando…' : 'Guardar'}</Btn>
      </ModalActions>
    </Modal>
  )
}

// ─── CopyLink ─────────────────────────────────────────────────────────────────

function CopyLink({ linkUnico }: { linkUnico: string }) {
  const [copied, setCopied] = useState(false)
  const url = `${TIP_BASE_URL}/${linkUnico}`

  function handleCopy() {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <span className="tk-link">
      <span className="tk-link__path" title={url}>/tip/{linkUnico}</span>
      <IconBtn small icon={copied ? 'check' : 'copy'} label={copied ? 'Enlace copiado' : 'Copiar enlace de propina'} onClick={handleCopy} className={copied ? 'is-done' : undefined} />
      <span className="tk-sr" aria-live="polite">{copied ? 'Enlace copiado' : ''}</span>
    </span>
  )
}
