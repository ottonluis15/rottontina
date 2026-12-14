# Roadmap — Rottontina

Acompanhamento de etapas e entregas incrementais a partir de `1.0.0` (`+0.1.0` por etapa).

## Etapa 1 (`v1.1.0`) — Fundação, Arquitetura e Navegação ✅
- [x] Definição da stack multiplataforma (React + TypeScript + Vite + PWA + Electron + Capacitor)
- [x] Camada de banco local IndexedDB com `schemaVersion` e repositórios genéricos
- [x] Serviço central de exclusão (`deleteItem`) com confirmação e suporte preparado para Lixeira
- [x] Sistema de tema via CSS variables (`#191919` / `#f0efed` + cor de destaque)
- [x] Navegação responsiva (sidebar no PC, menu retrátil + barra inferior no celular) e rotas de todas as seções
- [x] Página inicial com cards de acesso (**Dia a Dia**, **Vida**, **Finanças**)
- [x] Tela de Configurações exibindo versão do app (`v1.1.0`)
- [x] Configuração PWA básica (`manifest.webmanifest` + `sw.js`)
- [x] Criação dos documentos vivos (`README.md`, `CHANGELOG.md`, `docs/ROADMAP.md`)

## Etapa 2 (`v1.2.0`) — Tabela Reutilizável e "O que vem por aí" ✅
- [x] Modelos genéricos (`src/types/table.ts`) e serviço de repositórios (`tables` e `table_rows`)
- [x] Componentes reutilizáveis: `DataTableWorkspace`, `TableView`, `CalendarView`, `CellEditor` e `RowEditModal`
- [x] Tabela **"O que vem por aí"** abaixo dos cards na Página Inicial com alternância Tabela / Calendário mensal
- [x] Campos padrão (`Name`, `Date`, `Tags` múltiplas e coloridas) + criação/renomeação/exclusão de novos campos (`texto`, `número`, `data`, `seleção`, `tags`, `checkbox`, `link`)
- [x] Filtro por tag, ordenação (data, nome, número, checkbox) e busca instantânea
- [x] Criação de item ao clicar em qualquer dia do calendário com sincronização imediata
- [x] Campo opcional de data/hora de lembrete salvo localmente por item
- [x] Exclusões de itens passando pelo serviço central `deleteItem`

## Etapa 3 (`v1.3.0`) — Dia a Dia: Planejamento Semanal ✅
- [x] Quadro dos 7 dias em duas linhas com cards amplos, datas e destaque do dia atual
- [x] Adicionar, editar inline, concluir (checkbox) e excluir tarefas via `deleteItem`
- [x] Navegação entre semanas (anterior / atual / próxima) com progresso semanal
- [x] Botão **"Arquivar semana"** em 1 clique e tela de **Histórico** das semanas arquivadas
- [x] **Tarefas recorrentes** ("repetir toda semana" com seleção de dias e geração automática nas próximas semanas)
- [x] Aba **"Rotina"** integrada com link/placeholder para a próxima etapa

## Etapa 4 (`v1.4.0`) — Dia a Dia: Hábitos (Rotina Diária + Rastreador) ✅
- [x] Tabela **Rotina diária** fiel à referência escura (horas na vertical, Segunda a Domingo na horizontal, cores suaves por categoria)
- [x] Gerenciamento de categorias/cores, múltiplas tabelas de rotina, linhas de hora editáveis, copiar/colar, pincel e arrastar para preencher
- [x] Destaque automático da hora atual (linha + célula) e indicação da próxima atividade do dia
- [x] Conexão direta da aba **"Rotina"** no Planejamento semanal à Rotina diária
- [x] **Rastreador de hábitos** com mapa de calor mensal estilo GitHub, sequência atual (*streak*) e recorde por hábito
- [x] Exclusões de rotinas, categorias e hábitos passando pelo serviço central `deleteItem`

## Etapa 5 (`v1.5.0`) — Modo Foco / Pomodoro e Dia a Dia: Diário ✅
- [x] **Modo Foco / Pomodoro** global na barra superior + card flutuante com foco/pausa configuráveis, som offline e alerta visual ao fim de cada ciclo
- [x] Vinculação do Pomodoro a blocos da **Rotina diária** ou tarefas do **Planejamento semanal** (com atalhos diretos nas telas)
- [x] **Diário** (página por data, lista lateral com busca, botão "Página de hoje", exclusão via `deleteItem`)
- [x] Registro de **Humor (1–5)** e **Energia (1–5)** com 1 clique no topo do dia
- [x] Botão **"Me dê uma pergunta"** com prompts guiados editáveis em português
- [x] Componentes reutilizáveis `RichBlockEditor`, `CoverBanner` e `mediaService` (imagens e GIFs locais no IndexedDB)

## Etapa 6 (`v1.6.0`) — Seção Vida Completa ✅
- [x] **Objetivos para o ano** (campos padrão Hobbies, Viagens, Relacionamento, Saúde, Financeiro; CRUD de campos e lista com checkbox)
- [x] **Reflexão mensal** (página por mês, perguntas editáveis + gráfico automático de Humor e Energia do Diário)
- [x] **Antes de morrer** (checkbox, data opcional, anexo de foto/GIF local ao concluir + Galeria / Linha do tempo de memórias)
- [x] **Cápsula do tempo** (lacrada até a data de desbloqueio; leitura após a data)
- [x] **VIDA EM RESUMO** (blocos livres com imagens + painel com Objetivos, Humor/Energia, Hábitos e espaço reservado para Finanças)
- [x] Exclusões de campos, reflexões, itens e cápsulas passando por `deleteItem`

## Etapa 7 (`v1.7.0`) — Seção Hobbies com Templates, Galeria e Kanban ✅
- [x] Seção **Hobbies** no final da Página Inicial, na rota dedicada e listada na sidebar
- [x] Botão **"+ Adicionar novo hobby"** com 6 templates prontos (Livros, Filmes/Séries, Jogos, Treino, Estudos e Em branco)
- [x] Páginas de hobby com nome/ícone editáveis, capa opcional (`CoverBanner`), notas (`RichBlockEditor`) e múltiplas tabelas personalizáveis
- [x] Reaproveitamento integral de `DataTableWorkspace` estendido com **Galeria** (cards com capa) e **Kanban** (colunas por status com drag-and-drop e controles mobile), mantendo busca, filtros e ordenação
- [x] Exclusões de hobbies, tabelas e itens passando pelo serviço central `deleteItem`

## Etapa 8 (`v1.8.0`) — Seção Finanças ✅
- [x] **Lista de compras** com checkbox, quantidade e categoria opcionais, filtros e limpeza de itens comprados
- [x] **Calculadora mensal** simplificada (apenas Renda, Despesa e Cofrinho em `R$` pt-BR), saldo do mês, acumulado do Cofrinho e navegação entre meses
- [x] **Meta do Cofrinho** editável (nome e valor) com barra de progresso automática
- [x] **Gráfico de evolução** em barras comparando Renda × Despesa × Cofrinho dos últimos 6 a 12 meses
- [x] Preenchimento ao vivo do card **Resumo financeiro** em **VIDA EM RESUMO**
- [x] Exclusões de itens de compra e lançamentos financeiros passando pelo serviço central `deleteItem`

## Etapa 9 (`v1.9.0`) — Integração com Chaos Control (Gestor + Backup Somente Leitura) ✅
- [x] Análise técnica completa do `chaosControl.rar` (Chaos Control `2.0.0`, Electron 39 + Capacitor 7 `br.com.chaoscontrol.financeiro`, backup JSON `Version: 1` em centavos)
- [x] Botão **"Gestor"** em Finanças abrindo o Chaos Control no PC (executável/projeto/URL), Android (pacote/deep link/PWA) ou fallback em **WebView interna** / link externo
- [x] Campo editável **"Caminho/URL/pacote do Chaos Control"** nas Configurações (+ seletor de arquivo/pasta no Electron e URL de fallback)
- [x] Importação **somente leitura** do JSON de backup do Chaos Control (parser nativo + mapeamento de campos configurável) exibindo saldo/resumo na **Página Inicial** e em **VIDA EM RESUMO**, sem jamais alterar os dados do Chaos Control

## Etapa 10 (`v1.10.0`) — Segurança, Notificações Offline, Backup `.zip`, Exportações e Lixeira ✅
- [x] **Bloqueio local por PIN (hash PBKDF2-SHA256 com salt) ou biometria (WebAuthn)** protegendo o app inteiro ou só o Diário
- [x] **Notificações locais offline** (Android `@capacitor/local-notifications`, Desktop Electron e Web): "O que vem por aí", lembrete noturno do Diário, fim de ciclos do Pomodoro e Cápsulas do tempo
- [x] **Backup completo `.zip`** (`backup.json` versionado + `media/` com imagens/GIFs separados), importação com **Mesclar** ou **Substituir** + confirmação prévia e lembrete discreto após 15 ou 30 dias
- [x] **Exportação em Markdown (`.md`) ou PDF** da Rotina diária, Objetivos do ano e Diário (dia, mês ou ano)
- [x] **Lixeira local ativa** ligada ao serviço central `deleteItem` (retenção de 7 a 30 dias configurável, restaurar e esvaziar)

## Etapa 11 (`v1.11.0`) — Empacotamento Multiplataforma, Desempenho, Acessibilidade e Revisão Final ✅
- [x] Empacotamento **Desktop** via Electron + `electron-builder` (instalador Windows NSIS testado `Rottontina-Setup-1.11.0-x64.exe`, Linux `AppImage`/`deb` e macOS `dmg`) com ícones `build/icon.ico` e `build/icon.png`
- [x] Empacotamento **Android** via Capacitor 7 (`cap sync android` testado com `@capacitor/app-launcher` e `@capacitor/local-notifications`), permissões completas, ícones adaptativos, splash screen `#191919`, script `build-android-apk.mjs` e workflow `.github/workflows/android-apk.yml`
- [x] Desempenho com muitos dados e imagens: code-splitting por rota (`React.lazy` + `manualChunks`), `LazyMediaImage` sob demanda (`IntersectionObserver`), paginação incremental em `TableView`/`GalleryView` e revogação de cache de mídias ao restaurar backup `.zip`
- [x] Acessibilidade e polimento visual: `skip-link`, `:focus-visible`, `prefers-reduced-motion`, fechamento por `Escape` nos modais e padronização da barra/ícone escuro no Android
- [x] Revisão final completa de `README.md`, `CHANGELOG.md` e `docs/ROADMAP.md`

---

## Etapa 12 (`v1.12.0`) — Busca global e aparência ✅

- [x] Índice local em segundo plano com atualização após edição, exclusão, restauração e importação de backup.
- [x] Paleta com nove grupos de resultados, navegação por teclado e abertura direta do item.
- [x] Busca por título de cápsulas e respeito ao bloqueio do Diário.
- [x] Cinco temas, densidade compacta ou confortável, tamanho da fonte e restauração do padrão.
- [x] Teste de integração em sessão isolada com dados fictícios.

## Etapa 13 (`v1.13.0`) — Atalhos de aplicativos

- [x] Cadastro com imagem ou emoji e destinos por plataforma.
- [x] Vínculos em blocos e hábitos, criação rápida, abertura nativa e reserva web.
- [x] Autorização local de executáveis e portabilidade dos atalhos por backup.
- [ ] Validar abertura com apps instalados em Android físico, Linux e macOS.

## Etapa 14 (`v1.14.0`) — Integração com Chaos Control

- [x] Documentar o formato real do backup e definir a posse, os cálculos e a publicação atômica dos dois resumos.
- [x] Seleção de pasta no PC e via SAF no Android, publicação automática, leitura no foco e atualização manual.
- [x] Escolha de origem por mês, meta local, progresso pelas caixinhas e painéis na Inicial e em VIDA EM RESUMO.
- [x] Protocolos para abrir o Gestor, solicitar atualização e abrir telas do Rottontina.
- [ ] Implementar o lado do Chaos Control no respectivo projeto.
- [ ] Homologar os dois aplicativos instalados em Android físico, Windows, Linux e macOS.

## Etapa 15 (`v1.15.0`) — Retrospectiva do Ano

- [x] Indicadores anuais, gráfico mensal, objetivos por campo, hábitos e memórias.
- [x] Evolução do cofrinho com origem manual ou Chaos Control, progresso frente à meta atual.
- [x] Card em VIDA EM RESUMO e exportações em PDF e Markdown.
- [ ] Homologar impressão e gravação de arquivos em dispositivo Android físico.

## Etapa 16 (`v1.16.0`) — Testes automatizados

- [x] Vitest para os serviços, recorrência, sequências, busca e contrato.
- [x] Playwright para os fluxos principais com perfis de navegador isolados.
- [x] Scripts npm e execução das duas suítes no workflow de CI.
- [ ] Acompanhar a primeira execução no GitHub após o push.

## Etapa 17 (`v1.17.0`) — Sincronização opcional

- [x] Pasta própria, criptografia, identificação do dispositivo e arquivos incrementais.
- [x] Resolução por item, revisão, datas, status e sincronização manual e por ciclo de vida.
- [x] Testes de autenticação, concorrência e fluxo entre dois perfis.
- [ ] Validar com Android físico e serviço de pastas real.

## Etapa 18 (`v1.18.0`) — Bandeja e widget

- [x] Menu rápido do Electron, preferência de abertura e integração com o Diário, hábitos e Pomodoro.
- [x] Widget Android, ponte Capacitor, rotina atual e seguinte, marcações offline e relógio compartilhado.
- [x] Guia do Android Studio e testes automatizados das pontes, menu e regras Java.
- [ ] Validar APK e widget em aparelho físico, incluindo economia de bateria e diferentes launchers.
- [ ] Conferir o menu no Linux e no macOS.

## Etapa 19 (`v1.19.0`) — Distribuição pelo GitHub Releases

- [x] Workflow por tag, notas do CHANGELOG, seis pacotes e hashes SHA-256.
- [x] Assinatura gratuita do APK com chave permanente e distribuição desktop sem certificado de desenvolvedor.
- [x] Aviso opcional de versão sem instalação automática e testes de rede e versões.
- [x] Guia de instalação e publicação, licença MIT, contribuições e formulários de issues.
- [ ] Configurar os dois secrets no GitHub e validar a primeira publicação nos quatro sistemas.

## Etapa 20 (`v1.20.0`) — Produtividade & UX Rápida ✅

- [x] **Modo "Meu Dia"** na Página Inicial reunindo Rotina atual/próxima, tarefas de hoje, hábitos de hoje, compromissos de hoje, foco, Inbox e Diário.
- [x] **Inbox / Notas Rápidas (`Ctrl+N`)** com captura instantânea, fixação e conversão em 1 clique (Semanal, O que vem por aí, Compras e Diário).
- [x] **Estatísticas do Modo Foco / Pomodoro** (sessões salvas, meta diária configurável, gráfico dos últimos 7 dias e distribuição por vínculo).
- [x] **Desfazer no toast (`Ctrl+Z`)** integrado à Lixeira (`deleteItem`) para restauração imediata.
- [x] **Modo Privacidade (👁️)** na barra superior ocultando valores em `R$` em todo o app.
- [x] Testes unitários em `tests/unit/stage20.test.ts`.

## Etapa 21 (`v1.21.0`) — Diário & Autoconhecimento ✅

- [x] **Tags livres e filtros por Humor (1–5), Energia (1–5) e Tag** na barra lateral do Diário.
- [x] **Memórias "Neste dia há X ano(s)"** no topo do Diário com prévia e abertura direta da página.
- [x] **Modo Leitura / Livro (`DiaryBookView`)** por mês, ano ou filtro ativo, com ordem cronológica configurável.
- [x] **Check-in opcional de Sono (h) e Água (L)** integrado ao `MoodEnergyChart` (Reflexão mensal e VIDA EM RESUMO), à Retrospectiva anual e às exportações em Markdown/PDF.
- [x] Testes unitários em `tests/unit/stage21.test.ts`.

## Etapa 22 (`v1.22.0`) — Hobbies, Finanças & Interoperabilidade ✅

- [x] **Campos `Avaliação (⭐)` e `Progresso (X/Y)`** nas tabelas genéricas (`TableView`, `GalleryView`, `KanbanView`, ordenação e busca global).
- [x] **Importar e Exportar CSV** em `DataTableWorkspace` (reutilizado em *"O que vem por aí"* e todos os Hobbies).
- [x] **Preço estimado + resumo de carrinho + "Lançar como Despesa"** em 1 clique na **Lista de compras**.
- [x] **Múltiplas metas no Cofrinho** na Calculadora mensal com meta principal sincronizada para **VIDA EM RESUMO**, **Retrospectiva** e **Chaos Control**.
- [x] **Templates de Planejamento semanal** (`weekly_templates`) com salvar, aplicar sem duplicatas e excluir via `deleteItem`.
- [x] **Exportação `.ics` (RFC 5545)** para **Rotina diária** e **"O que vem por aí"** nas Configurações.
- [x] Testes unitários em `tests/unit/stage22.test.ts`.

## Melhorias futuras sugeridas (pós-`v1.22.0`)

- [x] **Sincronização criptografada opcional (P2P / pasta na nuvem):** sincronizar o backup `.zip` ou diffs criptografados ponta a ponta via pasta local (Syncthing, Google Drive, OneDrive) mantendo a filosofia offline-first e sem conta proprietária.
- [ ] Escolha de família tipográfica nas Configurações.
- [x] **Widgets para tela inicial do Android e ícone na bandeja (Tray) no Desktop:** visualizar rapidamente a atividade atual da Rotina, marcar hábitos do dia e controlar o Pomodoro sem abrir a janela principal.
- [x] **Estatísticas anuais ("Retrospectiva do Ano"):** consolidado automático combinando média de Humor/Energia do Diário, taxa de conclusão de Hábitos, progresso dos Objetivos do ano e evolução do Cofrinho.
- [x] **Testes automatizados (unitários + E2E):** cobertura com Vitest para os serviços críticos (`chaosControlParser`, `backupService`, `securityService`, `trashService`, `habitUtils`) e Playwright para fluxos principais.
- [ ] Validar a atualização de um APK de produção para o seguinte preservando os dados locais.
