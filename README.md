# Rottontina

**Versão atual:** `v1.5.0`

Aplicativo pessoal **offline-first** e multiplataforma (**Windows, Linux, macOS, Android e PWA**) para gestão de rotina diária, vida, diário, hobbies e finanças — 100% em português do Brasil, sem conta e sem servidor.

---

## Stack escolhida

- **Interface / PWA:** React 19 + TypeScript + Vite 6 + Lucide React + Service Worker (`public/sw.js`) e `manifest.webmanifest`.
- **Banco local:** IndexedDB (`idb`) com versionamento (`schemaVersion`), repositórios genéricos por coleção (`createRepository<T>`) e store dedicada para Lixeira (`trash`) e mídias binárias (`media`).
- **Desktop (Windows/Linux/macOS):** Electron + `electron-builder` (dispensa toolchain Rust/MSVC no Windows e compartilha o mesmo ecossistema Node/JS já usado no Chaos Control).
- **Android (`.apk`):** Capacitor 7 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app-launcher`).

---

## Funcionalidades prontas (`v1.5.0`)

- Arquitetura multiplataforma base (PWA + Electron + Capacitor Android).
- Banco local IndexedDB com `schemaVersion`, repositórios genéricos tipados e armazenamento binário local (`media`) para imagens e GIFs.
- Serviço central `deleteItem` com diálogo de confirmação global (pronto para Lixeira futura).
- Sistema de tema via CSS variables (padrão escuro `#191919` / `#f0efed` + cor de destaque personalizável e botão restaurar padrão).
- Navegação responsiva (sidebar retrátil no PC; menu lateral retrátil + navegação inferior no celular) com **Modo Foco / Pomodoro** discreto na barra superior e em card flutuante (tempos configuráveis, vínculo à Rotina diária ou Planejamento semanal, aviso sonoro offline e alerta visual ao fim do ciclo).
- Página inicial com os cards de acesso (**Dia a Dia**, **Vida**, **Finanças**) e a tabela **"O que vem por aí"** (Tabela + Calendário mensal, campos personalizáveis, busca, filtro por tag, ordenação e lembrete opcional).
- **Dia a Dia → Planejamento semanal** com 7 dias em duas linhas, navegação entre semanas, arquivamento em 1 clique + **Histórico**, **tarefas recorrentes** e aba **Rotina** conectada à Rotina diária.
- **Dia a Dia → Hábitos:** **Rotina diária** em tema escuro (cores por categoria editáveis, múltiplas tabelas, copiar/arrastar para preencher, destaque automático da hora atual e próxima atividade) + **Rastreador de hábitos** (mapa de calor mensal estilo GitHub, *streak* e recorde).
- **Dia a Dia → Diário:** uma página por dia, busca, botão "Página de hoje", registro rápido de **Humor (1–5)** e **Energia (1–5)**, prompts guiados editáveis (**"Me dê uma pergunta"**) e editor de texto rico em blocos com capa, imagens e GIFs locais.
- Tela de Configurações exibindo a versão atual do aplicativo e o estado do banco local.

Acompanhe o plano completo de entregas em [docs/ROADMAP.md](docs/ROADMAP.md) e o histórico de versões em [CHANGELOG.md](CHANGELOG.md).

---

## Como rodar

> No Windows PowerShell com política restrita, use `npm.cmd` no lugar de `npm`.

```powershell
# Instalar dependências
npm install

# Rodar em modo desenvolvimento (http://localhost:5173)
npm run dev

# Verificar tipos e gerar build de produção
npm run build

# Rodar como aplicativo Desktop (Electron)
npm run desktop
```
