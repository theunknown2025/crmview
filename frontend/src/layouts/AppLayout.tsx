import { useEffect, useState, type FocusEvent, type MouseEvent } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { NavIcon, type NavIconName } from '@/components/NavIcon'
import { useAuth } from '@/context/AuthContext'

const SIDEBAR_KEY = 'beatriz-sidebar-collapsed'

type NavItem = { to: string; label: string; icon: NavIconName }
type NavSection = { title?: string; items: NavItem[] }
type Tip = { label: string; top: number; left: number }

function navForRole(role: string): NavSection[] {
  if (role === 'admin') {
    return [
      {
        items: [{ to: '/admin', label: 'Tableau de bord', icon: 'dashboard' }],
      },
      {
        title: 'Prestataires',
        items: [
          { to: '/admin/prestataires', label: 'Prestataire', icon: 'building' },
          { to: '/admin/prestations', label: 'Planification', icon: 'layers' },
          { to: '/admin/approbations/livrables', label: 'Suivi', icon: 'package' },
        ],
      },
      {
        title: 'Approbations',
        items: [{ to: '/admin/approbations/crm', label: 'CRM', icon: 'check' }],
      },
      {
        title: 'Outils',
        items: [{ to: '/admin/verificateur', label: 'Vérificateur', icon: 'search' }],
      },
    ]
  }

  if (role === 'formateur') {
    return [
      {
        items: [
          { to: '/formateur', label: 'Accueil', icon: 'home' },
          { to: '/formateur/planning', label: 'Planning', icon: 'calendar' },
          { to: '/formateur/presences', label: 'Présences', icon: 'clipboard' },
        ],
      },
    ]
  }

  return [
    { items: [{ to: '/prestataire', label: 'Tableau de bord', icon: 'dashboard' }] },
    {
      title: 'Organisation',
      items: [{ to: '/prestataire/personnel', label: 'Personnel / Formateurs', icon: 'users' }],
    },
    {
      title: 'CRM',
      items: [
        { to: '/prestataire/crm/nouveau', label: 'Nouveau CRM', icon: 'plus' },
        { to: '/prestataire/crm', label: 'Liste CRM', icon: 'list' },
      ],
    },
    {
      title: 'PMO',
      items: [
        { to: '/prestataire/pmo', label: 'Listes TPME', icon: 'store' },
        { to: '/prestataire/pmo/suivi', label: 'Suivi des étapes', icon: 'steps' },
      ],
    },
    {
      title: 'Groupe',
      items: [{ to: '/prestataire/formation/groupes', label: 'Gestion des groupes', icon: 'groups' }],
    },
    {
      title: 'Formation',
      items: [
        { to: '/prestataire/formation/modules', label: 'Modules', icon: 'book' },
        { to: '/prestataire/formation/dispatching', label: 'Dispatching', icon: 'send' },
        { to: '/prestataire/formation/planning', label: 'Planning', icon: 'calendar' },
      ],
    },
    {
      title: 'Reporting',
      items: [{ to: '/prestataire/reporting', label: 'Présences formation', icon: 'clipboard' }],
    },
    {
      title: 'Prestation',
      items: [{ to: '/prestataire/prestation', label: 'Livrables', icon: 'package' }],
    },
  ]
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const sections = navForRole(user?.role ?? '')
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')
  const [tip, setTip] = useState<Tip | null>(null)
  const initials = `${user?.prenom?.[0] ?? ''}${user?.nom?.[0] ?? ''}`.toUpperCase()

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  function showTip(event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>, label: string) {
    if (!collapsed || !window.matchMedia('(min-width: 961px)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    setTip({ label, top: rect.top + rect.height / 2, left: rect.right + 12 })
  }

  return (
    <div className={collapsed ? 'app-shell is-collapsed' : 'app-shell'}>
      <aside className="sidebar">
        <button
          type="button"
          className="sidebar-toggle"
          aria-label={collapsed ? 'Agrandir le menu' : 'Réduire le menu'}
          aria-expanded={!collapsed}
          onClick={() => {
            setTip(null)
            setCollapsed((value) => !value)
          }}
        >
          <span className="sidebar-toggle-icon">
            <NavIcon name="chevron" />
          </span>
        </button>
        <div className="brand">
          <span className="brand-mark">
            <span className="brand-full">Beatriz</span>
            <span className="brand-mini">B</span>
          </span>
          <div className="brand-sub">Suivi prestataires & TPME</div>
        </div>
        <nav className="nav">
          {sections.map((section, idx) => (
            <div key={idx}>
              {section.title ? <div className="nav-section">{section.title}</div> : null}
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/admin' || item.to === '/prestataire' || item.to === '/formateur'}
                  className={({ isActive }) => (isActive ? 'active' : undefined)}
                  title={collapsed ? item.label : undefined}
                  onMouseEnter={(event) => showTip(event, item.label)}
                  onMouseLeave={() => setTip(null)}
                  onFocus={(event) => showTip(event, item.label)}
                  onBlur={() => setTip(null)}
                >
                  <NavIcon name={item.icon} />
                  <span className="nav-label">{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="sidebar-avatar" aria-hidden="true">
              {initials || '·'}
            </span>
            <span className="sidebar-user-text">
              {user?.prenom} {user?.nom}
              <small>
                {user?.role} · {user?.email}
              </small>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost sidebar-logout"
            title={collapsed ? 'Déconnexion' : undefined}
            onMouseEnter={(event) => showTip(event, 'Déconnexion')}
            onMouseLeave={() => setTip(null)}
            onFocus={(event) => showTip(event, 'Déconnexion')}
            onBlur={() => setTip(null)}
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            <NavIcon name="logout" />
            <span className="logout-label">Déconnexion</span>
          </button>
        </div>
      </aside>
      {tip ? (
        <div className="sidebar-tip" style={{ top: tip.top, left: tip.left }} role="tooltip">
          {tip.label}
        </div>
      ) : null}
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
