import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  Home,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { NavRoute } from '../types';
import { useMediaUrl } from '../hooks/useMediaUrl';
import { createId } from '../data/defaults';

interface LayoutProps {
  children: React.ReactNode;
}

function getRouteTitle(route: NavRoute, hobbies: { id: string; name: string }[]): string {
  switch (route.section) {
    case 'home':
      return 'Página Inicial';
    case 'hobby': {
      const h = hobbies.find((item) => item.id === route.hobbyId);
      return h ? `Hobby — ${h.name}` : 'Hobby';
    }
    case 'weekly':
      return 'Planejamento semanal';
    case 'habits':
      return 'Hábitos — Rotina diária';
    case 'diary':
      return 'Diário';
    case 'goals':
      return 'Objetivos para o ano';
    case 'reflection':
      return 'Reflexão mensal';
    case 'bucket':
      return 'Antes de morrer';
    case 'life-summary':
      return 'VIDA EM RESUMO';
    case 'shopping':
      return 'Lista de compras';
    case 'calculator':
      return 'Calculadora mensal';
    case 'settings':
      return 'Configurações';
  }
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { data, route, setRoute, updateData, setQuickSearchOpen, handleOpenChaosControl } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainContentRef = useRef<HTMLElement>(null);
  const wallpaperUrl = useMediaUrl(data.theme.backgroundImageId);

  // Volta o scroll para o topo ao trocar de página
  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTop = 0;
    }
  }, [route]);

  const navigate = (next: NavRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
  };

  const handleQuickAddHobby = () => {
    const id = createId('hobby');
    const now = new Date().toISOString();
    updateData((prev) => ({
      ...prev,
      hobbies: [
        ...prev.hobbies,
        {
          id,
          name: 'Novo Hobby',
          icon: '✨',
          coverImageId: null,
          blocks: [{ id: createId('blk'), type: 'paragraph', html: '' }],
          tables: [
            {
              id: createId('tbl'),
              name: 'Tabela principal',
              columns: [
                { id: createId('col'), name: 'Item', type: 'text' },
                { id: createId('col'), name: 'Status', type: 'text' },
              ],
              rows: [],
            },
          ],
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
    navigate({ section: 'hobby', hobbyId: id });
  };

  const pageTitle = getRouteTitle(route, data.hobbies);

  return (
    <div className="app-shell">
      {wallpaperUrl && (
        <div
          className="app-bg-wallpaper"
          style={{ backgroundImage: `url("${wallpaperUrl}")` }}
        />
      )}

      {/* Overlay do drawer mobile */}
      <div
        className={`mobile-drawer-overlay ${mobileMenuOpen ? 'visible' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Sidebar (desktop retrátil / mobile drawer) */}
      <aside
        className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          mobileMenuOpen ? 'mobile-open' : ''
        }`}
      >
        <div className="sidebar-header">
          <button
            type="button"
            className="brand-btn"
            onClick={() => navigate({ section: 'home' })}
          >
            <span className="brand-badge">RT</span>
            <span>Rottontina</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="Recolher menu"
            onClick={() => {
              if (mobileMenuOpen) setMobileMenuOpen(false);
              else setSidebarCollapsed(true);
            }}
          >
            {mobileMenuOpen ? <X size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <button
          type="button"
          className="sidebar-search-btn"
          onClick={() => {
            setMobileMenuOpen(false);
            setQuickSearchOpen(true);
          }}
        >
          <span className="flex-row" style={{ gap: 6 }}>
            <Search size={14} /> Busca rápida
          </span>
          <span className="kbd-hint">Ctrl+K</span>
        </button>

        <nav className="sidebar-scroll" aria-label="Navegação principal">
          <button
            type="button"
            className={`nav-item ${route.section === 'home' ? 'active' : ''}`}
            onClick={() => navigate({ section: 'home' })}
          >
            <Home size={16} />
            <span className="nav-truncate">Página Inicial</span>
          </button>

          <div className="nav-group">
            <div className="nav-group-label">Dia a Dia</div>
            <button
              type="button"
              className={`nav-item ${route.section === 'weekly' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'weekly', tab: 'planejamento' })}
            >
              <CalendarDays size={16} />
              <span className="nav-truncate">Planejamento semanal</span>
            </button>
            <button
              type="button"
              className={`nav-item ${route.section === 'habits' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'habits' })}
            >
              <Clock size={16} />
              <span className="nav-truncate">Hábitos (Rotina)</span>
            </button>
            <button
              type="button"
              className={`nav-item ${route.section === 'diary' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'diary' })}
            >
              <BookOpen size={16} />
              <span className="nav-truncate">Diário</span>
            </button>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">Vida</div>
            <button
              type="button"
              className={`nav-item ${route.section === 'goals' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'goals' })}
            >
              <Target size={16} />
              <span className="nav-truncate">Objetivos para o ano</span>
            </button>
            <button
              type="button"
              className={`nav-item ${route.section === 'reflection' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'reflection' })}
            >
              <Sparkles size={16} />
              <span className="nav-truncate">Reflexão mensal</span>
            </button>
            <button
              type="button"
              className={`nav-item ${route.section === 'bucket' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'bucket' })}
            >
              <CheckSquare size={16} />
              <span className="nav-truncate">Antes de morrer</span>
            </button>
            <button
              type="button"
              className={`nav-item ${route.section === 'life-summary' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'life-summary' })}
            >
              <Compass size={16} />
              <span className="nav-truncate">VIDA EM RESUMO</span>
            </button>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">Finanças</div>
            <button
              type="button"
              className={`nav-item ${route.section === 'shopping' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'shopping' })}
            >
              <ShoppingCart size={16} />
              <span className="nav-truncate">Lista de compras</span>
            </button>
            <button
              type="button"
              className={`nav-item ${route.section === 'calculator' ? 'active' : ''}`}
              onClick={() => navigate({ section: 'calculator' })}
            >
              <Calculator size={16} />
              <span className="nav-truncate">Calculadora mensal</span>
            </button>
            <button
              type="button"
              className="nav-item"
              onClick={() => {
                setMobileMenuOpen(false);
                handleOpenChaosControl();
              }}
            >
              <Wallet size={16} style={{ color: 'var(--accent)' }} />
              <span className="nav-truncate">Gestor (Chaos Control)</span>
            </button>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">
              <span>Hobbies</span>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ width: 22, height: 22, padding: 2 }}
                title="Adicionar hobby"
                onClick={handleQuickAddHobby}
              >
                <Plus size={13} />
              </button>
            </div>
            {data.hobbies.map((hobby) => (
              <button
                key={hobby.id}
                type="button"
                className={`nav-item ${
                  route.section === 'hobby' && route.hobbyId === hobby.id ? 'active' : ''
                }`}
                onClick={() => navigate({ section: 'hobby', hobbyId: hobby.id })}
              >
                <span style={{ fontSize: '0.95rem' }}>{hobby.icon || '✨'}</span>
                <span className="nav-truncate">{hobby.name}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`nav-item ${route.section === 'settings' ? 'active' : ''}`}
            onClick={() => navigate({ section: 'settings' })}
          >
            <Settings size={16} />
            <span className="nav-truncate">Configurações</span>
          </button>
        </div>
      </aside>

      {/* Conteúdo principal */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Abrir menu"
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
            <span className="topbar-title">{pageTitle}</span>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setQuickSearchOpen(true)}
              title="Busca rápida (Ctrl+K)"
            >
              <Search size={15} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleOpenChaosControl()}
              title="Abrir Chaos Control"
            >
              <Wallet size={15} /> Gestor
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              title="Configurações"
              onClick={() => navigate({ section: 'settings' })}
            >
              <Settings size={17} />
            </button>
          </div>
        </header>

        <main ref={mainContentRef} className="main-content">{children}</main>
      </div>

      {/* Navegação inferior responsiva (Mobile / Android) */}
      <nav className="mobile-bottom-nav" aria-label="Navegação rápida mobile">
        <button
          type="button"
          className={`mobile-nav-btn ${route.section === 'home' ? 'active' : ''}`}
          onClick={() => navigate({ section: 'home' })}
        >
          <Home size={19} />
          <span>Início</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${
            route.section === 'weekly' || route.section === 'habits' || route.section === 'diary'
              ? 'active'
              : ''
          }`}
          onClick={() => navigate({ section: 'habits' })}
        >
          <Clock size={19} />
          <span>Rotina</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${
            route.section === 'goals' ||
            route.section === 'reflection' ||
            route.section === 'bucket' ||
            route.section === 'life-summary'
              ? 'active'
              : ''
          }`}
          onClick={() => navigate({ section: 'goals' })}
        >
          <Target size={19} />
          <span>Vida</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${
            route.section === 'calculator' || route.section === 'shopping' ? 'active' : ''
          }`}
          onClick={() => navigate({ section: 'calculator' })}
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
