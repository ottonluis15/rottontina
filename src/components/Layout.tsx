import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  Home,
  Hourglass,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingCart,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/appInfo';
import { ROUTES } from '../config/routes';
import { useApp } from '../store/AppContext';
import { FocusTopbarButton } from './focus/FocusWidget';
import type { RouteKey } from '../types';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ICONS: Record<RouteKey, React.ReactNode> = {
  home: <Home size={16} />,
  weekly: <CalendarDays size={16} />,
  habits: <Clock size={16} />,
  diary: <BookOpen size={16} />,
  goals: <Target size={16} />,
  reflection: <Sparkles size={16} />,
  bucket: <CheckSquare size={16} />,
  capsules: <Hourglass size={16} />,
  'life-summary': <Compass size={16} />,
  shopping: <ShoppingCart size={16} />,
  calculator: <Calculator size={16} />,
  hobbies: <Palette size={16} />,
  settings: <Settings size={16} />,
};

const SIDEBAR_GROUPS: Array<{ label: string; keys: RouteKey[] }> = [
  { label: 'Dia a Dia', keys: ['weekly', 'habits', 'diary'] },
  { label: 'Vida', keys: ['goals', 'reflection', 'bucket', 'capsules', 'life-summary'] },
  { label: 'Finanças', keys: ['shopping', 'calculator'] },
  { label: 'Pessoal', keys: ['hobbies'] },
];

/** Shell responsivo: sidebar retrátil no PC e menu drawer + barra inferior no celular */
export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { route, setRoute } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [route]);

  const navigate = (next: RouteKey) => {
    setRoute(next);
    setMobileMenuOpen(false);
  };

  const currentRouteDef = ROUTES[route];

  return (
    <div className="app-shell">
      {/* Sobreposição para fechar o menu retrátil no celular */}
      <div
        className={`mobile-drawer-overlay ${mobileMenuOpen ? 'visible' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Sidebar (Desktop retrátil / Mobile drawer) */}
      <aside
        className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          mobileMenuOpen ? 'mobile-open' : ''
        }`}
      >
        <div className="sidebar-header">
          <button type="button" className="brand-btn" onClick={() => navigate('home')}>
            <span className="brand-badge">RT</span>
            <span>{APP_NAME}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Recolher menu"
            title="Recolher menu"
            onClick={() => {
              if (mobileMenuOpen) setMobileMenuOpen(false);
              else setSidebarCollapsed(true);
            }}
          >
            {mobileMenuOpen ? <X size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="sidebar-scroll" aria-label="Navegação principal">
          <button
            type="button"
            className={`nav-item ${route === 'home' ? 'active' : ''}`}
            onClick={() => navigate('home')}
          >
            {NAV_ICONS.home}
            <span className="nav-truncate">{ROUTES.home.title}</span>
          </button>

          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              {group.keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`nav-item ${route === key ? 'active' : ''}`}
                  onClick={() => navigate(key)}
                >
                  {NAV_ICONS[key]}
                  <span className="nav-truncate">{ROUTES[key].title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`nav-item ${route === 'settings' ? 'active' : ''}`}
            onClick={() => navigate('settings')}
          >
            {NAV_ICONS.settings}
            <span className="nav-truncate">{ROUTES.settings.title}</span>
            <span className="version-pill">v{APP_VERSION}</span>
          </button>
        </div>
      </aside>

      {/* Área principal */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Alternar menu lateral"
              onClick={() => {
                if (window.innerWidth <= 768) {
                  setMobileMenuOpen((v) => !v);
                } else {
                  setSidebarCollapsed((v) => !v);
                }
              }}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <Menu size={18} />}
            </button>
            <span className="topbar-title">{currentRouteDef.title}</span>
          </div>

          <div className="topbar-actions">
            <FocusTopbarButton />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('settings')}
              title="Abrir Configurações"
            >
              <Settings size={15} />
              <span className="hide-xs">Configurações</span>
            </button>
          </div>
        </header>

        <main ref={mainRef} className="main-content">
          {children}
        </main>
      </div>

      {/* Navegação inferior responsiva para celular/Android */}
      <nav className="mobile-bottom-nav" aria-label="Navegação rápida mobile">
        <button
          type="button"
          className={`mobile-nav-btn ${route === 'home' ? 'active' : ''}`}
          onClick={() => navigate('home')}
        >
          <Home size={19} />
          <span>Início</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${
            route === 'weekly' || route === 'habits' || route === 'diary' ? 'active' : ''
          }`}
          onClick={() => navigate('weekly')}
        >
          <CalendarDays size={19} />
          <span>Dia a Dia</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${
            route === 'goals' ||
            route === 'reflection' ||
            route === 'bucket' ||
            route === 'capsules' ||
            route === 'life-summary'
              ? 'active'
              : ''
          }`}
          onClick={() => navigate('goals')}
        >
          <Target size={19} />
          <span>Vida</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${
            route === 'shopping' || route === 'calculator' ? 'active' : ''
          }`}
          onClick={() => navigate('calculator')}
        >
          <Calculator size={19} />
          <span>Finanças</span>
        </button>
        <button
          type="button"
          className="mobile-nav-btn"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu size={19} />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
};
