# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto segue o versionamento incremental a partir de `1.0.0` (`+0.1.0` a cada etapa).

## [1.1.0] - 2026-12-05

### Adicionado

- Estrutura inicial multiplataforma em base única: React 19 + TypeScript + Vite 6 (PWA), Electron (Windows/Linux/macOS) e Capacitor 7 (Android).
- Camada de persistência offline-first em IndexedDB (`src/db/database.ts`) com `schemaVersion` e ponto de migrações futuras, mais repositórios genéricos tipados (`src/db/repository.ts`) com suporte a `softDelete` e restauração da Lixeira.
- Serviço central de exclusão (`deleteItem` em `src/services/deleteService.ts`) integrado ao modal global `ConfirmDialog`, preparado para habilitar a Lixeira futura sem refatoração.
- Sistema de tema baseado em CSS variables (`--bg-base`, `--text-base`, `--accent`, `--font-size-base`) com padrão escuro `#191919` / `#f0efed`, persistido localmente no IndexedDB.
- Layout responsivo (`src/components/Layout.tsx`) com sidebar retrátil no PC, drawer retrátil e barra de navegação inferior no celular.
- Roteamento completo para todas as seções do mapa do app (páginas iniciais com título e descrição como placeholder para as próximas etapas).
- Página inicial (`HomePage`) com os cards de acesso às seções **Dia a Dia**, **Vida** e **Finanças**.
- Tela de Configurações (`SettingsPage`) exibindo a versão sincronizada do app (`v1.1.0`), versão do esquema do banco local e personalização básica de cores do tema com restauração para o padrão.
- Configuração PWA básica (`public/manifest.webmanifest` e `public/sw.js`).
- Documentação viva inicial: `README.md`, `CHANGELOG.md` e `docs/ROADMAP.md`.

### Alterado

- Versão do projeto ajustada para o padrão `1.x` (`1.1.0`) em `package.json` e `android/app/build.gradle`, injetada automaticamente no front-end via Vite (`__APP_VERSION__`).

### Corrigido

- Nenhuma correção aplicável na primeira etapa estrutural.
