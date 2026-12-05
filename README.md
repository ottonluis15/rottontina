# Rottontina

**Versão atual:** `v1.4.0`

Aplicativo pessoal **offline-first** e multiplataforma (**Windows, Linux, macOS, Android e PWA**) para gestão de rotina diária, vida, diário, hobbies e finanças — 100% em português do Brasil, sem conta e sem servidor.

---

## Stack escolhida

- **Interface / PWA:** React 19 + TypeScript + Vite 6 + Lucide React + Service Worker (`public/sw.js`) e `manifest.webmanifest`.
- **Banco local:** IndexedDB (`idb`) com versionamento (`schemaVersion`), repositórios genéricos por coleção (`createRepository<T>`) e store dedicada para Lixeira (`trash`) e mídias binárias (`media`).
- **Desktop (Windows/Linux/macOS):** Electron + `electron-builder` (dispensa toolchain Rust/MSVC no Windows e compartilha o mesmo ecossistema Node/JS já usado no Chaos Control).
- **Android (`.apk`):** Capacitor 7 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app-launcher`).

---

## Funcionalidades prontas (`v1.4.0`)

- Arquitetura multiplataforma base (PWA + Electron + Capacitor Android).
- Banco local IndexedDB com `schemaVersion` e repositórios genéricos tipados.
- Serviço central `deleteItem` com diálogo de confirmação global (pronto para Lixeira futura).
- Sistema de tema via CSS variables (padrão escuro `#191919` / `#f0efed` + cor de destaque personalizável e botão restaurar padrão).
- Navegação responsiva (sidebar retrátil no PC; menu lateral retrátil + navegação inferior no celular) com rotas de todas as seções.
- Página inicial com os cards de acesso (**Dia a Dia**, **Vida**, **Finanças**) e a tabela **"O que vem por aí"** (alternância **Tabela** / **Calendário mensal**, campos padrão `Name`, `Date`, `Tags`, criação/renomeação/exclusão de campos, busca, filtro por tag, ordenação e data/hora de lembrete opcional).
- **Dia a Dia → Planejamento semanal** com 7 dias em duas linhas, navegação entre semanas (anterior/atual/próxima), arquivamento em 1 clique com tela de **Histórico**, **tarefas recorrentes** por dias da semana (geração automática nas semanas seguintes) e aba **Rotina** conectada à Rotina diária.
- **Dia a Dia → Hábitos:** **Rotina diária** em tema escuro (horas × Segunda a Domingo, cores por categoria editáveis, múltiplas tabelas, copiar/arrastar para preencher, destaque automático da hora atual e indicação da próxima atividade) + **Rastreador de hábitos** com mapa de calor mensal estilo GitHub, sequência atual (*streak*) e recorde.
- Componentes genéricos de tabela e calendário reutilizáveis prontos para a seção **Hobbies**.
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
