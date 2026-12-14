# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto segue o versionamento incremental a partir de `1.0.0` (`+0.1.0` a cada etapa).

## [1.22.0] - 2026-12-14

### Adicionado

- **Campos `Avaliação (⭐)` e `Progresso (X/Y)` nas tabelas genéricas (`DataTableWorkspace`):** disponíveis em *"O que vem por aí"* e em todos os **Hobbies**, com estrelas clicáveis de 1 a 5, entrada `atual / total` com barra percentual automática, exibição nos cards de **Galeria** e **Kanban**, ordenação e indexação na busca global.
- **Importar e Exportar CSV nas tabelas genéricas (`tableCsv.ts`):** exportação compatível com Excel (UTF-8 com BOM) e importação inteligente com mapeamento automático de colunas (incluindo `rating`, `progress`, `tags`, `select`, `checkbox` e `date`).
- **Preço estimado e lançamento como Despesa na Lista de compras (`ShoppingListPage`):** campo opcional de preço unitário estimado por item (criação e edição inline), resumo financeiro da lista (total estimado, falta comprar e no carrinho) e botão em 1 clique **"Lançar como Despesa"** somando os itens comprados diretamente na Calculadora mensal.
- **Múltiplas metas no Cofrinho (`MonthlyCalculatorPage` + `financeService`):** criação, edição, exclusão e definição de meta principal entre vários objetivos (ex.: Reserva, Viagem, PC novo), com barra de progresso individual e retrocompatibilidade automática da meta principal com **VIDA EM RESUMO**, **Retrospectiva anual** e integração com o Chaos Control.
- **Templates de Planejamento semanal (`WeeklyTemplatesModal` + `weekly_templates`):** salve a semana atual como modelo reutilizável (ex.: *Semana normal*, *Semana de provas*, *Férias*), aplique em qualquer semana sem duplicar tarefas idênticas no mesmo dia e exclua modelos com segurança via `deleteItem`.
- **Exportação de calendário `.ics` (`icsExport.ts` + Configurações):** exporte **Rotina diária** (eventos recorrentes `RRULE:FREQ=WEEKLY` no formato RFC 5545) e **"O que vem por aí"** (eventos com data e alarme `VALARM` quando há lembrete) para abrir no Google Calendar, Apple Calendar ou Outlook.
- **Testes unitários da Etapa 22** (`tests/unit/stage22.test.ts`) cobrindo `rating`/`progress`, CSV round-trip, múltiplas metas do Cofrinho, templates semanais e geração de arquivos `.ics`.

### Alterado

- Versão atualizada para `1.22.0` em `package.json`, `package-lock.json`, `android/app/build.gradle` (`versionCode 22`), `public/sw.js` e `src/config/appInfo.ts`.
- `src/search/index.worker.ts` atualizado para indexar valores de campos `rating` e `progress` em texto legível na busca global.
- `trashService.ts` atualizado com rótulo legível para `weekly_templates` (`Template semanal`).

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.21.0] - 2026-12-14

### Adicionado

- **Tags livres e filtros avançados no Diário (`DiaryPage` + `diaryUtils.ts`):** adição/remoção de tags por página (com sugestões das tags já usadas), busca por texto ou `#tag` e filtros combináveis por **Humor (1–5)**, **Energia (1–5)** e **Tag** na barra lateral.
- **Memórias "Neste dia há X ano(s)":** cartão discreto no topo do Diário exibindo páginas registradas na mesma data em anos anteriores, com prévia do texto, humor e atalho **Abrir página**.
- **Modo Leitura / Livro do Diário (`DiaryBookView`):** alternância **Editor ↔ Modo Livro** para reler meses, anos ou todas as páginas filtradas em formato contínuo de capítulos, com ordem cronológica configurável, imagens sob demanda e botão rápido para editar qualquer página.
- **Check-in opcional de Sono (h) e Água (L) no Diário:** campos opcionais na barra de vitais do dia (com botão rápido `+0,5L`), integrados automaticamente às médias e à curva opcional de Sono no gráfico `MoodEnergyChart` (**Reflexão mensal** e **VIDA EM RESUMO**), às notas da **Retrospectiva anual** e às exportações em Markdown/PDF.
- **Testes unitários da Etapa 21** (`tests/unit/stage21.test.ts`) validando normalização/agregação de tags, filtros por humor/energia, detecção de memórias *"Neste dia"* e médias de Sono/Água na Retrospectiva.

### Alterado

- Versão atualizada para `1.21.0` em `package.json`, `package-lock.json`, `android/app/build.gradle` (`versionCode 21`), `public/sw.js` e `src/config/appInfo.ts`.
- `DiaryEntryEntity` estendido com campos opcionais `tags`, `sleepHours` e `waterLiters` (retrocompatível com páginas antigas).

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.20.0] - 2026-12-14

### Adicionado

- **Painel "Meu Dia" na Página Inicial (`MyDayCard`):** agenda unificada de hoje reunindo o bloco atual e o próximo da Rotina diária (com atalho **Focar**), tarefas de hoje do Planejamento semanal (com checkbox e adição rápida), marcação de hábitos de hoje em 1 clique, compromissos de hoje em *"O que vem por aí"*, minutos focados hoje, contador da Inbox e status do Diário.
- **Inbox / Notas Rápidas (`Ctrl+N` / `⌘N` + botão Inbox na barra superior):** captura instantânea de ideias em `quick_notes` com fixação no topo, exclusão via Lixeira (`deleteItem`) e conversão em 1 clique para **Tarefa hoje (Planejamento semanal)**, **O que vem por aí**, **Lista de compras** ou **Diário de hoje**.
- **Estatísticas do Modo Foco / Pomodoro (`focus_sessions` + aba Estatísticas no `FocusWidget`):** registro automático de cada ciclo de foco concluído, meta diária configurável em minutos com barra de progresso, gráfico dos últimos 7 dias e distribuição por vínculo (Rotina, Semanal e Livre).
- **Botão "Desfazer" no toast e atalho `Ctrl+Z` / `⌘Z`:** após mover qualquer item para a Lixeira via `deleteItem`, o aviso oferece restauração imediata em 1 clique (ou via `Ctrl+Z` fora de campos de texto).
- **Modo Privacidade ("Esconder valores" 👁️):** botão persistido na barra superior que oculta todos os valores em `R$` (`R$ •••••`) na Página Inicial, Finanças, Gestor, VIDA EM RESUMO e Retrospectiva anual.
- **Testes unitários da Etapa 20** (`tests/unit/stage20.test.ts`) cobrindo Modo Privacidade, estatísticas do Pomodoro, conversões da Inbox e restauração de exclusão.

### Alterado

- Versão atualizada para `1.20.0` em `package.json`, `package-lock.json`, `android/app/build.gradle` (`versionCode 20`), `public/sw.js` e `src/config/appInfo.ts`.
- `deleteItem` passa a retornar também o `trashRecord` criado para habilitar o **Desfazer** imediato no `AppContext`.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.19.0] - 2026-12-11

### Adicionado

- Publicação automática por tag no GitHub Releases com instalador Windows, AppImage e DEB Linux, DMGs Intel e Apple Silicon e APK de produção. Notas extraídas desta seção e lista de hashes SHA-256.
- Assinatura gratuita do APK com keystore própria fornecida pelos secrets do GitHub Actions e verificação antes do envio.
- Aviso dispensável de nova versão, link para a release oficial e opção de desativar as consultas nas Configurações.
- Guia de instalação, instruções de contribuição e modelos para relatar problemas e sugerir melhorias.

### Alterado

- Versão atualizada em todas as plataformas e código interno do Android incrementado para 19.
- Os pacotes de distribuição usam nomes versionados por arquitetura. Os fluxos manuais de debug continuam disponíveis para testes.

### Corrigido

- Preenchidos os metadados de mantenedor e página do projeto necessários para gerar o pacote DEB.
- A publicação falha antes de criar a release se faltar uma plataforma, se a tag divergir da versão ou se as notas estiverem ausentes ou duplicadas.

## [1.18.0] - 2026-12-11

### Adicionado

- Menu na bandeja do Electron com atividade atual, marcação de hábitos, Pomodoro, Diário de hoje e saída. Preferência local de inicialização minimizada.
- Widget Android com atividade atual, próxima atividade, seletor de hábitos, marcações pendentes e controles do Pomodoro.
- Guia do Android Studio e testes da bandeja, das pontes de comunicação e das regras nativas de horário e foco.

### Alterado

- O Pomodoro calcula o tempo restante pelo horário de término. O rastreador reage às marcações feitas fora da janela.
- A bandeja respeita a sincronização de saída e o bloqueio geral oculta os controles rápidos.

### Corrigido

- Evitada a perda de tempo decorrido quando a execução do temporizador é suspensa.
- Inicializações simultâneas compartilham a leitura inicial dos hábitos e da rotina para evitar a duplicação de exemplos. A tabela inicial fica selecionada após a primeira leitura.

## [1.17.0] - 2026-12-11

### Adicionado

- Sincronização opcional por arquivos de alterações autenticados com AES-GCM, seleção de pasta no PC e Android, publicação manual e automática.
- Revisão de conflitos por item, suporte a imagens e exclusões, indicador de estado e data da última sincronização.

### Alterado

- O IndexedDB usa a versão estrutural 2 para guardar chave não exportável e histórico local da sincronização em uma store própria, fora do backup portátil.

### Corrigido

- A aplicação de dados recebidos verifica se ocorreram edições locais durante a leitura e cifragem antes de atualizar os registros.

## [1.16.0] - 2026-12-10

### Adicionado

- Testes Vitest dos serviços, do índice de busca e dos arquivos do contrato financeiro em pasta temporária.
- Testes Playwright de calendário, recorrência, rotina, Diário, calculadora, backup entre perfis e restauração pela Lixeira.

### Alterado

- O workflow de CI instala o Chromium e executa as suítes unitária e E2E junto da verificação de build.

### Corrigido

- A rotina aceitava o prefixo de horários inválidos. O teste reproduziu `07:309` como 07:30. O analisador agora valida o rótulo inteiro.

## [1.15.0] - 2026-12-10

### Adicionado

- Retrospectiva anual em Vida, com gráfico mensal de humor e energia, constância e sequências por hábito, objetivos, dias escritos, galeria de memórias e evolução do cofrinho.
- Exportações locais em PDF e Markdown do ano selecionado e card de acesso em VIDA EM RESUMO.

### Alterado

- A troca do ano de objetivos guarda o estado anterior dos campos para consulta anual.

### Corrigido

- O ano de objetivos padrão passa a ser persistido para preservar sua associação na virada do calendário.

## [1.14.0] - 2026-12-10

### Adicionado

- Contrato v1 com um arquivo por aplicativo, seleção de pasta no desktop e permissão persistente via SAF no Android.
- Publicação automática da meta e dos indicadores pessoais, leitura ao voltar ao app e atualização manual com data de origem.
- Escolha de origem por mês na Calculadora, acumulado das caixinhas nos painéis e deep links de navegação e atualização.

### Alterado

- O Gestor prioriza a integração por pasta e mantém a alternativa de importar um backup financeiro manualmente.

### Corrigido

- Falhas de leitura preservam o último resumo válido da pasta durante a sessão. Um mês sem resumo aparece como indisponível e alternar a origem preserva os lançamentos locais.

## [1.13.0] - 2026-12-10

### Adicionado

- Cadastro de atalhos em Configurações, com emoji ou imagem local, pacote ou deep link Android, aplicativo desktop e endereço web de reserva.
- Criação rápida na célula da rotina, botão no bloco atual e vínculo individual por hábito.
- Lista de executáveis permitidos por instalação e validação de destino no processo principal do Electron.

### Alterado

- O backup completo inclui a coleção de atalhos, suas mídias e os vínculos. A restauração em outro computador exige autorização local para executáveis.
- A visibilidade de pacotes Android inclui aplicativos com atividade inicial.

### Corrigido

- Pintar a categoria de uma célula preserva seu atalho.

## [1.12.0] - 2026-12-10

### Adicionado

- Busca global offline com atalho Ctrl+K ou ⌘K, lupa no celular, resultados agrupados e navegação por teclado. A seleção abre a semana, a página, o cartão ou a linha de tabela correspondente.
- Indexação local em um Web Worker para tarefas ativas e arquivadas, Diário, objetivos, compromissos, hobbies e seus itens, experiências, títulos de cápsulas e Lixeira.
- Cinco temas prontos, dois níveis de densidade e ajuste da fonte entre 12 e 22 px.
- Teste de integração com dados fictícios para a busca, o bloqueio do Diário e as preferências visuais.

### Alterado

- As Configurações preservam as cores personalizadas de versões anteriores. Restaurar o padrão também redefine a fonte e a densidade.
- O cache da PWA inclui as telas carregadas sob demanda para permitir a primeira abertura de um resultado offline.

### Corrigido

- O ajuste de fonte agora alcança os componentes dimensionados em `rem`. O contraste do texto sobre a cor de destaque acompanha a escolha do tema.

## [1.11.0] - 2026-12-05

### Adicionado

- **Gerador offline de identidade visual** (`scripts/generate-brand-assets.mjs` + `npm run assets:brand`): gera ícones `public/icon-192.png`, `public/icon-512.png`, `build/icon.png`, `build/icon.ico` (multi-resolução para Windows NSIS), mipmaps Android adaptativos (`mdpi`..`xxxhdpi`) e splash screens escuras `#191919`.
- **Empacotamento Android e Desktop finalizado e testado:**
  - Script multiplataforma `scripts/build-android-apk.mjs` (`npm run android:apk` e `npm run android:apk:release`) + workflow `.github/workflows/android-apk.yml` para gerar `app-debug.apk` no GitHub Actions.
  - Instalador Windows NSIS testado e validado via `electron-builder` (`release/Rottontina-Setup-1.11.0-x64.exe`), além dos alvos `dist:linux` (`AppImage`/`deb`) e `dist:mac` (`dmg`).
- **Carregamento sob demanda de imagens e dados:**
  - Novo componente `LazyMediaImage` com `IntersectionObserver` (`rootMargin: 220px`) + `loading="lazy" decoding="async"`, aplicado em `GalleryView`, `KanbanView` e `BucketListPage`, reduzindo uso de memória com grandes coleções de imagens/GIFs.
  - Paginação incremental ("Mostrar mais" / "Carregar mais linhas") em `TableView` (50 linhas/lote) e `GalleryView` (36 cards/lote).
- **Acessibilidade aprimorada:** link **"Pular para o conteúdo principal"** (`skip-link`), foco visível consistente (`:focus-visible`), suporte a `prefers-reduced-motion` e fechamento via tecla `Escape` em `ChaosWebViewModal`.

### Alterado

- **Code-splitting por rota e chunks de vendor** (`React.lazy` + `Suspense` em `App.tsx` e `manualChunks` em `vite.config.ts`): bundle inicial reduzido de `613 kB` para `358 kB` (`109 kB` gzip), eliminando avisos de tamanho de chunk.
- **Android tema escuro, splash e permissões:** `AndroidManifest.xml` atualizado com `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE` e `USE_BIOMETRIC`; `styles.xml` e `ic_launcher_background.xml` padronizados no tema escuro `#191919`.
- Service Worker (`public/sw.js`) atualizado para `rottontina-v1.11.0` com pré-cache completo dos ícones PNG e SVG.
- Versão atualizada para `1.11.0` em `package.json`, `package-lock.json`, `android/app/build.gradle` (`versionCode 11`), `src/config/appInfo.ts` e exibida nas Configurações.
- Revisão final completa de `README.md`, `CHANGELOG.md` e `docs/ROADMAP.md` (incluindo guia testado de empacotamento e lista de melhorias futuras sugeridas).

### Corrigido

- **Cache de mídias após restaurar backup `.zip`:** adicionada `revokeAllMediaUrls()` em `mediaService.ts` e chamada automática em `applyBackupZip()`, garantindo que imagens/GIFs restaurados em modo *Substituir* nunca exibam Object URLs antigas em memória.
- Removido bloco duplicado `"nsis"` em `package.json` e substituído o fundo padrão verde-água (`#26A69A`) do ícone adaptativo Android pelo fundo escuro `#191919`.

## [1.10.0] - 2026-12-05

### Adicionado

- **Bloqueio local por PIN ou biometria** (`securityService.ts` + `LockScreen.tsx`):
  - Permite proteger o **app inteiro** ou **apenas o Diário** (escolha nas Configurações) com botão **Bloquear** rápido na barra superior.
  - PIN numérico (4 a 8 dígitos) armazenado exclusivamente com **hash PBKDF2-HMAC-SHA256 + salt aleatório** (nunca em texto puro).
  - Suporte opcional à **biometria local do dispositivo** via WebAuthn (*Windows Hello*, *Touch ID* ou *Biometria Android*) com fallback sempre disponível para o PIN.
- **Notificações locais offline** (`notificationService.ts` + `@capacitor/local-notifications` + IPC Electron `system:notify`):
  - Disparos locais no Android, Desktop e Web para: itens de **"O que vem por aí"** na data/hora marcada (`reminderAt`), **lembrete noturno do Diário** em horário configurável, **fim de ciclos do Pomodoro** (`FocusContext.tsx`) e **desbloqueio de Cápsulas do tempo**.
  - Agendamento nativo no Android (`LocalNotifications.schedule`) e permissão `POST_NOTIFICATIONS` adicionada em `AndroidManifest.xml`.
- **Backup completo `.zip` (Exportar e Importar)** (`backupService.ts` com `fflate`):
  - Gera `.zip` contendo `backup.json` versionado (`schemaVersion`, `appVersion`, `entities`, `kv`, `trash`) e todas as imagens/GIFs em arquivos separados na pasta `media/`.
  - Importação com prévia do conteúdo, escolha entre **Mesclar** ou **Substituir tudo** e confirmação prévia obrigatória.
  - **Lembrete discreto** na Página Inicial após **15 ou 30 dias** sem backup (configurável nas Configurações, podendo ser desativado).
- **Exportar em Markdown (`.md`) ou PDF** (`exportService.ts` + IPC Electron `export:html-to-pdf`):
  - Exportação de **Rotina diária**, **Objetivos para o ano** e **Diário** (escolhendo **um dia**, **um mês** ou **o ano**), com geração nativa de `.pdf` no Electron (`printToPDF`) e impressão limpa para PDF no navegador/Android.
- **Lixeira local ativa** (`trashService.ts` + `TrashPage.tsx` + `TRASH_ENABLED = true` em `deleteService.ts`):
  - Serviço central `deleteItem` agora move itens excluídos para a Lixeira com retenção configurável de **7 a 30 dias** e limpeza automática de itens expirados.
  - Tela **Lixeira** na Sidebar (com contador ao vivo) permitindo buscar, filtrar por seção, **Restaurar**, excluir permanentemente ou **Esvaziar lixeira**.

### Alterado

- Versão atualizada para `1.10.0` em `package.json`, `package-lock.json`, `android/app/build.gradle` (`versionCode 10`), `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- `SettingsPage.tsx` expandida com as seções modulares da Etapa 10 (`Stage10SettingsSections.tsx`).

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.9.0] - 2026-12-05

### Adicionado

- **Botão "Gestor" em Finanças** (Sidebar, card Finanças na Página Inicial, Calculadora mensal e tela dedicada [ChaosManagerPage.tsx](src/pages/ChaosManagerPage.tsx)) para abrir o **Chaos Control**:
  - **PC (Desktop Electron):** IPC segura (`chaos-control:open` e `chaos-control:pick-target`) em `electron/main.cjs` e `electron/preload.cjs` suportando autodetecção do executável NSIS no Windows (`Chaos Control.exe`), caminho de executável local, pasta do projeto local (`npm run desktop` / `www/index.html`) ou URL externa.
  - **Android (Capacitor):** abertura via `@capacitor/app-launcher` usando o package name real do Chaos Control (`br.com.chaoscontrol.financeiro`), deep link ou URL/PWA.
  - **Fallback automático:** `ChaosWebViewModal` com **WebView interna** (`<iframe>` + barra de endereço) e botão para **abrir link externo** quando não for possível abrir nativamente.
- **Configurações — Integração Chaos Control:** campo editável **"Caminho/URL/pacote do Chaos Control"**, seletor nativo de executável/pasta no Electron, atalhos rápidos (`br.com.chaoscontrol.financeiro` e `http://localhost:4173`), campo de URL de fallback, preferência de WebView interna e botão **Testar abertura**.
- **Importação somente leitura de backup JSON do Chaos Control** (`chaosControlParser.ts` + coleção local `chaos_snapshots`):
  - Parser fiel ao formato real do Chaos Control 2.0.0 (`ChaosControl-AAAA-MM-DD.json`, `Version: 1`, valores em centavos `Cents`, `Movements`, `Pockets`, `Transfers`, `Cards`, `Bank`), calculando exatamente **Saldo total**, **Reservado em Caixinhas**, **Disponível livre**, **Resultado do mês** e **Contas pendentes**, sem nunca modificar os dados do Chaos Control.
  - **Mapeamento de campos configurável** como fallback para JSONs fora do formato padrão, salvo localmente.
  - Exibição do resumo importado na **Página Inicial** e no painel de **VIDA EM RESUMO**, com remoção controlada pelo serviço central `deleteItem`.

### Alterado

- Versão atualizada para `1.9.0` em `package.json`, `package-lock.json`, `android/app/build.gradle` (`versionCode 9`), `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- `android/app/src/main/AndroidManifest.xml` atualizado com permissão de consulta `<queries>` também para URLs `http` (além de `https` e `br.com.chaoscontrol.financeiro`).

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.8.0] - 2026-12-05

### Adicionado

- **Seção Finanças** com persistência local em IndexedDB (`shopping_items`, `finance_entries` e `finance_piggy_goal_v1`) e formatação monetária em reais (`R$` pt-BR em `src/utils/currency.ts`).
- **Lista de compras** (`ShoppingListPage`): adição rápida de itens com checkbox, quantidade opcional e categoria opcional (com sugestões automáticas), filtros por status (*Todos*, *Pendentes*, *Comprados*) e categoria, edição inline, limpeza de itens comprados e exclusões passando pelo serviço central `deleteItem`.
- **Calculadora mensal** (`MonthlyCalculatorPage`): lançamentos simplificados apenas em **Renda**, **Despesa** e **Cofrinho**, navegação entre meses (*Anterior*, *Próximo* e *Mês atual*), edição/exclusão via `deleteItem`, cálculo automático do **saldo do mês** (`Renda − Despesa − Cofrinho`) e **acumulado total do Cofrinho** somando todos os meses.
- **Meta do Cofrinho**: objetivo editável com nome e valor em `R$` (ex.: *"Reserva pessoal — R$ 5.000,00"*), barra de progresso automática baseada no acumulado e aviso de meta atingida.
- **Gráfico de evolução financeira** (`FinanceEvolutionChart`): gráfico de barras agrupadas em SVG leve e offline comparando **Renda × Despesa × Cofrinho** dos últimos **6 ou 12 meses**, com totais do período, tooltips em `R$` e clique no mês para navegar diretamente.

### Alterado

- **VIDA EM RESUMO** (`LifeSummaryPage`): o espaço reservado de **Resumo financeiro** agora exibe ao vivo o saldo do mês atual, o acumulado do Cofrinho e o progresso da Meta do Cofrinho, com atalho direto para Finanças.
- Versão atualizada para `1.8.0` em `package.json`, `package-lock.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.7.0] - 2026-12-05

### Adicionado

- **Seção Hobbies** no final da Página Inicial (`HobbiesGridSection`) e na rota dedicada **Hobbies** (`HobbiesPage` + `HobbyDetailPage`), com listagem direta na sidebar.
- Modal **"+ Adicionar novo hobby"** (`NewHobbyModal`) com **6 templates prontos**: **Livros**, **Filmes e Séries**, **Jogos**, **Treino**, **Estudos** e **Em branco** (com personalização de nome e ícone antes de criar).
- Páginas individuais de hobby com nome e emoji editáveis, capa opcional local (`CoverBanner`), **várias tabelas personalizáveis por hobby** (criar, renomear e excluir via `deleteItem`) e bloco livre de notas/imagens/GIFs (`RichBlockEditor`).
- **Visualizações Galeria e Kanban** adicionadas diretamente aos componentes genéricos da Etapa 2 (`GalleryView`, `KanbanView`, `RowEditModal` com capa de card e `DataTableWorkspace` com `enabledViews`), sem duplicação de código — com busca, filtro por tag/status, ordenação, drag-and-drop e botões rápidos para mover colunas no Kanban.

### Alterado

- Versão atualizada para `1.7.0` em `package.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- `TableRowEntity` estendido com `coverMediaId` opcional para suportar capas de cards na Galeria e no Kanban.
- `AppContext` e `Layout` atualizados para navegação direta entre hobbies e sincronização em tempo real na sidebar.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.6.0] - 2026-12-05

### Adicionado

- **Objetivos para o ano** (`YearGoalsPage` + `goal_fields`): campos padrão editáveis (**Hobbies**, **Viagens**, **Relacionamento**, **Saúde**, **Financeiro**), adição/renomeação/troca de cor/exclusão de campos (via `deleteItem`), lista de objetivos com checkbox, seletor de ano e barras de progresso por área e geral.
- **Reflexão mensal** (`MonthlyReflectionPage` + `monthly_reflections`): uma página por mês com navegação entre meses, perguntas padrão editáveis (*O que foi bom*, *O que aprendi*, *O que melhorar*, *Metas do próximo mês*) e **gráfico automático de Humor e Energia do mês** alimentado pelo Diário.
- **Gráfico reutilizável de Humor e Energia** (`MoodEnergyChart` em SVG leve e offline), exibindo médias mensais/recentes e pontos por dia.
- **Antes de morrer** (`BucketListPage` + `bucket_list`): lista com checkbox, nota e data de conclusão opcional, anexo de **foto ou GIF local** ao concluir e visualização em **Galeria / Linha do tempo de memórias realizadas**.
- **Cápsula do tempo** (`TimeCapsulePage` + `time_capsules`): nova rota no grupo **Vida** (Sidebar e card Vida na Home) para cartas/notas com data de desbloqueio — antes da data fica lacrada (exibindo apenas título, data e contagem regressiva) e pode ser aberta a partir da data escolhida.
- **VIDA EM RESUMO** (`LifeSummaryPage`): capa opcional, editor livre em blocos com imagens/GIFs (`RichBlockEditor`), painel integrado com progresso dos **Objetivos do ano**, gráfico de **Humor e Energia**, resumo de **Hábitos** (hoje, sequência atual e recorde) e espaço reservado para o futuro **Resumo financeiro**.

### Alterado

- Versão atualizada para `1.6.0` em `package.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- Sidebar (`Layout.tsx`) e card **Vida** na Página Inicial (`HomePage.tsx`) atualizados com a nova rota **Cápsula do tempo**.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.5.0] - 2026-12-05

### Adicionado

- **Modo Foco / Pomodoro** (`FocusContext` + `FocusWidget`): pílula discreta na barra superior com cronômetro e play/pause rápido + card flutuante expansível com tempos configuráveis de foco e pausa (salvos localmente), contador de ciclos e persistência contínua ao navegar entre telas.
- Vinculação do Modo Foco a blocos de hoje da **Rotina diária** ou tarefas pendentes do **Planejamento semanal**, tanto pelo seletor interno do card flutuante quanto por botões de atalho direto (`Focar`) na Rotina diária e em cada tarefa semanal.
- Aviso ao fim de cada ciclo com toque suave offline via Web Audio API (`src/utils/sound.ts`, com opção mudo) + modal de alerta visual na tela para iniciar a pausa ou o próximo ciclo de foco.
- Seção **Dia a Dia → Diário** (`DiaryPage` + `diary_entries`): uma página por dia (`YYYY-MM-DD`), lista lateral por data com busca, seletor de data e botão **"Página de hoje"**, com exclusões passando pelo serviço central `deleteItem`.
- Registro de **Humor (1–5)** e **Energia (1–5)** com 1 clique no topo da página do dia (e visualização resumida na lista lateral).
- Botão **"Me dê uma pergunta"** com prompts guiados em português (ex.: *"Pelo que sou grato hoje?"*), inserção direta na página do dia e modal para editar, adicionar, remover ou restaurar perguntas.
- Componentes reutilizáveis **Editor de texto rico em blocos** (`RichBlockEditor`), **Capa de página** (`CoverBanner`) e **Serviço local de mídias** (`mediaService` + `useMediaUrl`), guardando imagens e GIFs animados localmente como `Blob` no IndexedDB.

### Alterado

- Versão atualizada para `1.5.0` em `package.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- Barra superior (`Layout.tsx`) atualizada com o indicador do Modo Foco / Pomodoro.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.4.0] - 2026-12-05

### Adicionado

- Seção **Dia a Dia → Hábitos** (`HabitsPage`) com duas abas integradas: **Rotina diária** e **Rastreador de hábitos**.
- **Rotina diária** (`RoutineWorkspace`) fiel à referência visual escura estilo Notion (horas na vertical, Segunda a Domingo na horizontal, cabeçalhos azul-petróleo nos dias úteis e verde-musgo em Sábado/Domingo, e paleta dark suave por categoria).
- Gerenciamento completo de categorias e cores da rotina (criar, editar nome/cor, pincel rápido e excluir via `deleteItem`), múltiplas tabelas de rotina (adicionar, renomear, duplicar e excluir via `deleteItem`), adicionar/remover linhas de hora, copiar/colar células (`Ctrl+C`/`Ctrl+V`), preenchimento rápido (`Abaixo` / `Seg–Sex`) e arrastar para preencher.
- **Destaque automático da hora atual** na linha e na célula exata de hoje (`Agora`), acompanhado de faixa ao vivo indicando a atividade atual e a próxima atividade agendada do dia.
- **Rastreador de hábitos** (`HabitTrackerView`) com mapa de calor mensal consolidado estilo GitHub (5 níveis de intensidade), criação/edição/exclusão de hábitos (via `deleteItem`), grade mensal clicável por hábito, marcação rápida de hoje, **sequência atual (streak)** e **recorde histórico**.
- Repositórios locais `routine_categories`, `routine_tables` e `habits` integrados ao IndexedDB.

### Alterado

- Aba **"Rotina"** dentro do **Planejamento semanal** conectada diretamente à `RoutineWorkspace` real (substituindo o placeholder da Etapa 3).
- Versão atualizada para `1.4.0` em `package.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.3.0] - 2026-12-05

### Adicionado

- Seção **Dia a Dia → Planejamento semanal** (`WeeklyPlanPage`) com quadro de 7 dias organizado em duas linhas com cards amplos (Segunda a Quinta / Sexta a Domingo), datas por dia, destaque automático de **Hoje** e barra de progresso da semana.
- CRUD completo de tarefas por dia (adicionar, editar inline, concluir via checkbox e remover passando pelo serviço central `deleteItem`).
- Navegação entre semanas (**anterior**, **atual** e **próxima**) com exibição do intervalo completo (`dd/mm/aaaa – dd/mm/aaaa`).
- Botão **"Arquivar semana"** com um clique, salvando snapshot na coleção `weekly_archives`, acompanhado da aba/tela **Histórico** (`WeeklyHistoryView`) para consultar e gerenciar semanas arquivadas.
- **Tarefas recorrentes** (`RecurringTasksModal` + `weekly_recurring`): opção "repetir toda semana" com seleção livre dos dias (atalhos Seg–Sex e Todos), gerando automaticamente as tarefas na semana atual e nas semanas seguintes sem duplicar nem recriar ocorrências já removidas.
- Aba **"Rotina"** dentro do Planejamento semanal com link direto para a seção **Hábitos** (onde a Rotina diária entrará na próxima etapa).

### Alterado

- Versão atualizada para `1.3.0` em `package.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- Roteamento principal (`App.tsx`) conectado ao componente real `WeeklyPlanPage`.

### Corrigido

- Nenhuma correção pendente nesta etapa.

## [1.2.0] - 2026-12-05

### Adicionado

- Arquitetura reutilizável de tabelas dinâmicas (`DataTableWorkspace`, `TableView`, `CalendarView`, `CellEditor` e `RowEditModal`) pronta para ser reutilizada nos Hobbies.
- Tabela **"O que vem por aí"** na Página Inicial (abaixo dos cards) com alternância sincronizada entre **Tabela** e **Calendário mensal**.
- Campos padrão `Name`, `Date` e `Tags` (múltiplas opções coloridas com gerenciador de cores e nomes).
- Criação de novos campos personalizáveis dos tipos `Texto`, `Número`, `Data`, `Seleção`, `Tags coloridas`, `Checkbox` e `Link`, com renomeação inline e exclusão com confirmação.
- Busca instantânea em todos os campos, filtro rápido por tag colorida e ordenação (crescente/decrescente) por data, nome, número ou checkbox.
- Criação de item diretamente ao clicar em qualquer dia do Calendário mensal, além de faixa para itens sem data definida.
- Campo opcional de data e hora de lembrete (`reminderAt`) salvo localmente por item (preparado para notificações futuras).
- Camada de persistência `tableService` usando os repositórios genéricos (`tables` e `table_rows`), com toda exclusão de item passando pelo serviço central `deleteItem`.

### Alterado

- Versão atualizada para `1.2.0` em `package.json`, `android/app/build.gradle`, `src/config/appInfo.ts` e exibida automaticamente nas Configurações.
- Página Inicial (`HomePage.tsx`) atualizada para exibir **"O que vem por aí"** abaixo dos cards de acesso.

### Corrigido

- Nenhuma correção pendente nesta etapa.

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
