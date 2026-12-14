import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Home,
  Hourglass,
  Landmark,
  Lock,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingCart,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/appInfo';
import { ROUTES } from '../config/routes';
import { listHobbies } from '../services/hobbiesService';
import { listActiveTrashItems } from '../services/trashService';
import { useApp } from '../store/AppContext';
import { ReleaseNotice } from './ReleaseNotice';
import { GlobalSearch } from './GlobalSearch';
import { FocusTopbarButton } from './focus/FocusWidget';
import type { HobbyEntity, RouteKey } from '../types';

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
  retrospective: <Compass size={16} />,
  'life-summary': <Compass size={16} />,
  shopping: <ShoppingCart size={16} />,
  calculator: <Calculator size={16} />,
  gestor: <Landmark size={16} />,
  hobbies: <Palette size={16} />,
  trash: <Trash2 size={16} />,
  settings: <Settings size={16} />,
};

const SIDEBAR_GROUPS: Array<{ label: string; keys: RouteKey[] }> = [
  { label: 'Dia a Dia', keys: ['weekly', 'habits', 'diary'] },
  { label: 'Vida', keys: ['goals', 'reflection', 'bucket', 'capsules', 'life-summary', 'retrospective'] },
  { label: 'Finanças', keys: ['shopping', 'calculator', 'gestor'] },
  { label: 'Pessoal', keys: ['hobbies'] },
];

/** Shell responsivo: sidebar retrátil no PC e menu drawer + barra inferior no celular */
export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    route,
    setRoute,
    activeHobbyId,
    openHobby,
    hobbiesRevision,
    trashRevision,
    isDiaryLocked,
    securityConfig,
    lockNow,
    hideValues,
    toggleHideValues,
    quickNotesOpen,
    toggleQuickNotes,
  } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarHobbies, setSidebarHobbies] = useState<HobbyEntity[]>([]);
  const [trashCount, setTrashCount] = useState(0);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    listHobbies()
      .then((list) => {
        if (active) setSidebarHobbies(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hobbiesRevision]);

  useEffect(() => {
    let active = true;
    listActiveTrashItems()
      .then(({ items }) => {
        if (active) setTrashCount(items.length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [trashRevision]);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [route, activeHobbyId]);

  const navigate = (next: RouteKey) => {
    if (next === 'hobbies') openHobby(null);
    setRoute(next);
    setMobileMenuOpen(false);
  };

  const activeHobbyObj = activeHobbyId
    ? sidebarHobbies.find((h) => h.id === activeHobbyId)
    : null;
  const currentTitle =
    route === 'hobbies' && activeHobbyObj
      ? `${activeHobbyObj.icon} ${activeHobbyObj.name}`
      : ROUTES[route].title;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo principal
      </a>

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
                  className={`nav-item ${
                    route === key && (key !== 'hobbies' || !activeHobbyId) ? 'active' : ''
                  }`}
                  onClick={() => navigate(key)}
                >
                  {NAV_ICONS[key]}
                  <span className="nav-truncate">{ROUTES[key].title}</span>
                </button>
              ))}
              {group.label === 'Pessoal' &&
                sidebarHobbies.map((hobby) => (
                  <button
                    key={hobby.id}
                    type="button"
                    className={`nav-item ${
                      route === 'hobbies' && activeHobbyId === hobby.id ? 'active' : ''
                    }`}
                    style={{ paddingLeft: 24 }}
                    onClick={() => {
                      openHobby(hobby.id);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <span style={{ fontSize: '0.92rem' }}>{hobby.icon || '✨'}</span>
                    <span className="nav-truncate">{hobby.name}</span>
                  </button>
                ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`nav-item ${route === 'trash' ? 'active' : ''}`}
            onClick={() => navigate('trash')}
          >
            {NAV_ICONS.trash}
            <span className="nav-truncate">{ROUTES.trash.title}</span>
            {trashCount > 0 && <span className="version-pill">{trashCount}</span>}
          </button>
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
            <span className="topbar-title">{currentTitle}</span>
          </div>

          <div className="topbar-actions">
            <GlobalSearch key={String(isDiaryLocked)} diaryLocked={isDiaryLocked} />
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${quickNotesOpen ? 'is-active-tool' : ''}`}
              onClick={toggleQuickNotes}
              title="Inbox / Notas rápidas (Ctrl+N)"
              aria-label="Abrir notas rápidas"
            >
              <StickyNote size={15} />
              <span className="hide-xs">Inbox</span>
            </button>
            <button
              type="button"
              className={`btn btn-ghost btn-icon ${hideValues ? 'is-active-tool' : ''}`}
              onClick={toggleHideValues}
              title={
                hideValues
                  ? 'Mostrar valores financeiros (Modo Privacidade ativo)'
                  : 'Esconder valores financeiros (Modo Privacidade)'
              }
              aria-label={hideValues ? 'Mostrar valores financeiros' : 'Esconder valores financeiros'}
              aria-pressed={hideValues}
            >
              {hideValues ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <FocusTopbarButton />
            {securityConfig.scope !== 'off' && securityConfig.pinHash && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={lockNow}
                title={
                  securityConfig.scope === 'app'
                    ? 'Bloquear aplicativo agora'
                    : 'Bloquear Diário agora'
                }
              >
                <Lock size={15} />
                <span className="hide-xs">Bloquear</span>
              </button>
            )}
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
        <ReleaseNotice />

        <main id="main-content" ref={mainRef} className="main-content" tabIndex={-1}>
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
            route === 'retrospective' || route === 'life-summary'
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
            route === 'shopping' || route === 'calculator' || route === 'gestor' ? 'active' : ''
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
