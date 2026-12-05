# Rottontina

**Versão atual:** `v1.10.0`

Aplicativo pessoal **offline-first** e multiplataforma (**Windows, Linux, macOS, Android e PWA**) para gestão de rotina diária, vida, diário, hobbies e finanças — 100% em português do Brasil, sem conta e sem servidor.

---

## Stack escolhida

- **Interface / PWA:** React 19 + TypeScript + Vite 6 + Lucide React + Service Worker (`public/sw.js`) e `manifest.webmanifest`.
- **Banco local:** IndexedDB (`idb`) com versionamento (`schemaVersion`), repositórios genéricos por coleção (`createRepository<T>`) e store dedicada para Lixeira (`trash`) e mídias binárias (`media`).
- **Desktop (Windows/Linux/macOS):** Electron + `electron-builder` (dispensa toolchain Rust/MSVC no Windows e compartilha o mesmo ecossistema Node/JS já usado no Chaos Control).
- **Android (`.apk`):** Capacitor 7 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app-launcher`).

---

## Funcionalidades prontas (`v1.10.0`)

- Arquitetura multiplataforma base (PWA + Electron + Capacitor Android).
- Banco local IndexedDB com `schemaVersion`, repositórios genéricos tipados e armazenamento binário local (`media`) para imagens e GIFs.
- **Serviço central `deleteItem` conectado à Lixeira local** (retenção configurável de **7 a 30 dias**, restauração, exclusão definitiva, limpeza automática e botão **Esvaziar lixeira**).
- **Segurança local:** bloqueio por **PIN com hash PBKDF2-SHA256 + salt** (nunca em texto puro) e **biometria** (WebAuthn), protegendo o **app inteiro** ou **só o Diário**.
- **Notificações locais offline** (Android Capacitor, Desktop Electron e Web): lembretes de *"O que vem por aí"*, lembrete noturno do Diário em horário configurável, fim de ciclos do Pomodoro e desbloqueio de Cápsulas do tempo.
- **Backup `.zip` completo e Exportações:** exportação/importação `.zip` (JSON versionado + imagens/GIFs em `media/`) com opção **Mesclar** ou **Substituir**, confirmação prévia e lembrete discreto após 15 ou 30 dias; exportação em **Markdown (`.md`) ou PDF** da Rotina diária, Objetivos do ano e Diário (dia, mês ou ano).
- Sistema de tema via CSS variables (padrão escuro `#191919` / `#f0efed` + cor de destaque personalizável e botão restaurar padrão).
- Navegação responsiva com **Modo Foco / Pomodoro** discreto na barra superior e em card flutuante (tempos configuráveis, vínculo à Rotina diária ou Planejamento semanal, aviso sonoro offline e alerta visual).
- Página inicial com os cards de acesso (**Dia a Dia**, **Vida**, **Finanças**), tabela **"O que vem por aí"** (Tabela + Calendário mensal, campos personalizáveis, busca, filtro por tag, ordenação e lembrete opcional) e seção **Hobbies**.
- **Hobbies:** 6 templates prontos (**Livros**, **Filmes/Séries**, **Jogos**, **Treino**, **Estudos** e **Em branco**), capa local, notas com imagens/GIFs e múltiplas tabelas personalizáveis reutilizando a engine genérica com 3 visualizações (**Tabela**, **Galeria** com capa e **Kanban** por status com drag-and-drop).
- **Dia a Dia:** **Planejamento semanal** (7 dias em 2 linhas, navegação entre semanas, arquivamento em 1 clique + Histórico, tarefas recorrentes e aba Rotina), **Hábitos** (Rotina diária colorida + Rastreador com mapa de calor estilo GitHub, *streak* e recorde) e **Diário** (página por dia, Humor/Energia 1–5, prompts guiados editáveis e editor rico com imagens/GIFs).
- **Vida:** **Objetivos para o ano** (campos personalizáveis com checkbox e progresso), **Reflexão mensal** (perguntas editáveis + gráfico automático de Humor e Energia), **Antes de morrer** (memórias com foto/GIF e Galeria/Linha do tempo), **Cápsula do tempo** (lacrada até a data de desbloqueio) e **VIDA EM RESUMO** (painel integrado com resumo financeiro ao vivo + blocos livres).
- **Finanças:** **Lista de compras** (checkbox, quantidade e categoria opcionais, filtros e limpeza de comprados), **Calculadora mensal** (apenas Renda, Despesa e Cofrinho em `R$` pt-BR, saldo mensal, acumulado do Cofrinho e navegação entre meses), **Meta do Cofrinho** com barra de progresso automática, **Gráfico de evolução** (6 ou 12 meses) e **Gestor (Chaos Control)** com abertura nativa no PC/Android, fallback em WebView interna/link externo, campo configurável nas Configurações e importação **somente leitura** do backup JSON exibida na Página Inicial e em **VIDA EM RESUMO**.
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
