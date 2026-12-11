# Rottontina

**Versão atual:** `v1.18.0`

Aplicativo pessoal **offline-first** e multiplataforma (**Windows, Linux, macOS, Android e PWA**) para gestão de rotina diária, planejamento semanal, hábitos, diário, objetivos de vida, hobbies e finanças — **100% em português do Brasil**, sem conta obrigatória e sem servidor.

---

## Stack e Arquitetura

- **Interface / PWA:** React 19 + TypeScript + Vite 6 (com code-splitting por rota e `manualChunks`) + Lucide React + Service Worker (`public/sw.js`) e `manifest.webmanifest`.
- **Banco local:** IndexedDB (`idb`) com versionamento (`schemaVersion`), repositórios genéricos tipados (`createRepository<T>`), store de Lixeira (`trash`) e store binária para imagens/GIFs (`media`) com carregamento sob demanda (`LazyMediaImage` via `IntersectionObserver`).
- **Desktop (Windows / Linux / macOS):** Electron 35 + `electron-builder` (instaladores `.exe` NSIS, `.AppImage`, `.deb` e `.dmg`, notificações nativas, geração de PDF via `printToPDF` e abertura direta do Chaos Control).
- **Android (`.apk`):** Capacitor 7 (`br.com.rottontina.app`) com `@capacitor/app-launcher` e `@capacitor/local-notifications`, ícones adaptativos, splash screen escura `#191919` e workflow pronto em `.github/workflows/android-apk.yml`.
- **Backup `.zip`:** `fflate` (empacotamento offline de `backup.json` versionado + arquivos separados de imagens/GIFs em `media/`).

---

## Tudo o que existe no aplicativo (`v1.18.0`)

### Bandeja no desktop e widget Android

No Electron, abra o menu do ícone para ver a atividade atual, marcar hábitos, controlar o Pomodoro, abrir o Diário de hoje ou sair. Em Configurações, ative **Iniciar minimizado na bandeja** se quiser manter o app em segundo plano ao fechar a janela.

No Android, abra o aplicativo uma vez e adicione **Rottontina · Rotina diária** pelo menu de widgets da tela inicial. Veja a atividade atual e a próxima, percorra e marque hábitos e controle o Pomodoro. O widget é nativo e usa uma cópia local da rotina. [Guia de instalação, Android Studio, dados e testes](docs/BANDEJA-WIDGET.md).

### Sincronização opcional entre PC e celular

Em Configurações, escolha a pasta superior nos dois aparelhos e use a mesma senha. O Rottontina publica alterações cifradas na subpasta `Rottontina-Sync`, mostra a data da última sincronização e permite revisar edições concorrentes. **Guarde a senha: perder a senha impede a recuperação dos arquivos sincronizados em uma nova instalação.** [Configurar Syncthing, Drive ou OneDrive](docs/SINCRONIZACAO.md)

### Testes automatizados

Com Node.js 24, execute `npm ci` e `npm test` para rodar os testes dos serviços e do contrato local com Vitest. O IndexedDB usado nos testes fica em memória. Para testar a interface, instale o navegador com `npx playwright install chromium` e execute `npm run test:e2e`. No Linux da CI, a instalação usa `--with-deps`. O Playwright inicia o Vite na porta 4176 e cria perfis isolados. A variável opcional `PLAYWRIGHT_CHROMIUM_EXECUTABLE` aponta para um Chrome local. O workflow CI executa ambas as suítes e o build nos pushes e pull requests para main.

### Retrospectiva do Ano

Abra **Vida → Retrospectiva do Ano** ou o card em **VIDA EM RESUMO**. O seletor muda o ano dos indicadores e das exportações em PDF e Markdown, com as memórias locais disponíveis. As médias usam as avaliações preenchidas. Dias escritos contam páginas com título, conteúdo ou imagem, e o total de páginas inclui também registros apenas avaliados. O bloqueio do Diário oculta seus indicadores na tela e nos arquivos.

A constância divide os dias marcados pelos dias elegíveis dos hábitos cadastrados, dentro do ano e até hoje. As sequências são limitadas ao ano escolhido. Os objetivos usam o ano configurado na tela de objetivos. Ao mudar esse ano, o Rottontina guarda um retrato dos campos anteriores. Anos sem registro histórico aparecem como indisponíveis.

Com a pasta compartilhada conectada, a evolução usa os fluxos das caixinhas do Chaos Control e reconstrói saldos a partir do total publicado enquanto houver meses consecutivos conhecidos. Fora da integração, usa os lançamentos manuais, incluindo o saldo anterior ao ano. A comparação usa a **meta atual**. No Android, o PDF usa a impressão do sistema e o Markdown abre o seletor para salvar o arquivo.

Para testar no PC, execute `npm ci`, `npm run test:etapa15` e `npm run desktop`.

### Integração financeira por pasta compartilhada

No PC ou Android, abra **Configurações → Chaos Control · pasta compartilhada** e escolha a pasta que os dois apps usarão. No Android, a raiz **Integração Rottontina** suporta a substituição atômica dos arquivos. A opção **Desconectar pasta** volta ao modo local.

O Rottontina publica a meta do cofrinho e os indicadores de hábitos, Diário e objetivos. A Calculadora permite escolher a origem dos valores por mês. A Página Inicial e VIDA EM RESUMO exibem os valores publicados e a data de atualização. O botão do Gestor envia `chaoscontrol://sync`. O Chaos Control do RAR (2.0.0) precisa receber o exportador correspondente. Enquanto isso, use o backup JSON no Gestor ou teste a pasta com o exemplo do contrato.

Execute `npm run test:etapa14` para verificar a integração em um perfil isolado. [Contrato, formatos e exemplo financeiro](docs/CONTRATO-INTEGRACAO.md)

### Atalhos de aplicativos

Em **Configurações → Atalhos**, cadastre um aplicativo com nome, emoji ou imagem local. Informe os destinos disponíveis. No Android, use o nome do pacote (por exemplo, `com.duolingo`) ou um deep link do aplicativo. No PC, escolha um executável ou a raiz de um protocolo de aplicativo, como `spotify:` ou `steam://`. O endereço web de reserva aceita HTTP ou HTTPS.

Em **Hábitos → Rotina diária**, selecione uma célula e escolha o atalho. **Novo atalho** cria e vincula o aplicativo à célula em uma ação. O painel **Agora** mostra o botão no horário correspondente. No **Rastreador**, cada hábito tem seu próprio seletor e botão para abrir o aplicativo. A PWA usa o destino web. Se a abertura nativa falhar, o Rottontina tenta o endereço de reserva e exibe uma mensagem discreta.

**Permissões no desktop.** Um programa iniciado recebe as permissões do usuário e pode ler ou alterar arquivos. Selecione apenas aplicativos instalados de origem conhecida. Use **Selecionar e permitir aplicativo neste PC** para autorizar o caminho exato no seletor do sistema. O Electron verifica essa lista no processo principal a cada abertura. Executáveis são iniciados sem argumentos ou interpretador de comandos. Spotify e Steam têm protocolos pré-permitidos. Para outros protocolos registrados, a primeira abertura pede autorização no PC. Somente o protocolo sem parâmetros é aceito. Substituir o binário no caminho autorizado também muda o programa aberto. [Orientações de segurança do Electron](https://www.electronjs.org/docs/latest/tutorial/security)

O backup ZIP inclui os atalhos, as imagens e os vínculos da rotina e dos hábitos. A lista de executáveis autorizados pertence à instalação local. Depois de restaurar em outro PC, edite o atalho e selecione novamente o aplicativo instalado.

### Busca global e aparência

Abra a lupa na barra superior ou pressione **Ctrl+K** no PC (**⌘K** no Mac). Pesquise com ou sem acentos. Use **↑** e **↓** para navegar, **Enter** para abrir o item e **Esc** para fechar. Em buscas amplas, **Mostrar mais resultados** expande a lista.

A busca agrupa tarefas semanais (inclusive as arquivadas), páginas do Diário, objetivos, compromissos de **O que vem por aí**, hobbies, itens de hobbies, experiências de **Antes de morrer**, cápsulas e itens da Lixeira. Uma tarefa leva à semana correta e uma linha de tabela abre seu editor. Cápsulas entram pelo título. Bloquear o Diário também oculta suas páginas na busca. O índice é reconstruído no dispositivo em segundo plano e acompanha as alterações locais.

Em **Configurações → Tema e Cores**, escolha **Escuro padrão**, **Claro**, **Sépia**, **AMOLED** ou **Nord**. A densidade e a fonte (12 a 22 px) são independentes das cores. **Restaurar padrão** recupera o fundo `#191919`, o texto `#f0efed`, o destaque original, a densidade confortável e a fonte de 15 px.

### Página Inicial
- Cards de acesso rápido às 3 grandes áreas (**Dia a Dia**, **Vida** e **Finanças**).
- Resumo somente leitura do **Chaos Control** (pasta compartilhada ou backup JSON importado).
- Lembrete discreto periódico de backup `.zip` (após 15 ou 30 dias sem backup, configurável).
- Tabela **"O que vem por aí"** reutilizável com alternância **Tabela** ↔ **Calendário mensal**, campos padrão (`Name`, `Date`, `Tags` coloridas), criação/renomeação/exclusão de campos (`texto`, `número`, `data`, `seleção`, `tags`, `checkbox`, `link`), busca, filtro por tag, ordenação e lembrete opcional com data/hora.
- Seção **Hobbies** no final da Página Inicial com acesso rápido e criação por templates.

### Dia a Dia
- **Planejamento semanal:** quadro dos 7 dias em duas linhas, navegação entre semanas (anterior / atual / próxima), **Arquivar semana** em 1 clique + **Histórico**, **tarefas recorrentes** ("repetir toda semana" com seleção dos dias) e aba **Rotina** conectada à Rotina diária.
- **Hábitos — Rotina diária:** tabela de horas × Segunda a Domingo estilo dark Notion, categorias e cores personalizáveis, múltiplas tabelas de rotina, adicionar/remover linhas de hora, copiar/colar e arrastar para preencher, destaque automático da hora atual e próxima atividade do dia.
- **Hábitos — Rastreador de hábitos:** mapa de calor mensal estilo GitHub, marcação diária, **sequência atual (*streak*)** e **recorde histórico**.
- **Modo Foco / Pomodoro:** pílula discreta na barra superior + card flutuante com foco/pausa configuráveis, vínculo a blocos da Rotina diária ou tarefas semanais, toque sonoro offline (Web Audio), alerta visual e notificação local ao fim de cada ciclo.
- **Diário:** uma página por dia, busca por data, botão **"Página de hoje"**, registro de **Humor (1–5)** e **Energia (1–5)** com 1 clique, botão **"Me dê uma pergunta"** com prompts guiados editáveis e editor em blocos com imagens e GIFs locais.

### Vida
- **Objetivos para o ano:** áreas padrão editáveis (**Hobbies**, **Viagens**, **Relacionamento**, **Saúde**, **Financeiro**), CRUD completo de áreas, lista com checkbox e barras de progresso por área e geral.
- **Reflexão mensal:** uma página por mês com perguntas editáveis e **gráfico automático de Humor e Energia** alimentado pelo Diário.
- **Antes de morrer:** lista com checkbox, data opcional, anexo de foto/GIF local ao concluir e **Galeria / Linha do tempo** de memórias realizadas.
- **Cápsula do tempo:** cartas/notas lacradas até a data de desbloqueio escolhida (com notificação local ao desbloquear).
- **VIDA EM RESUMO:** capa opcional, blocos livres com texto/imagens/GIFs e painel consolidado com Objetivos do ano, gráfico de Humor/Energia, resumo de Hábitos, Calculadora mensal + Meta do Cofrinho e resumo somente leitura do Chaos Control.

### Hobbies
- Botão **"+ Adicionar novo hobby"** com **6 templates prontos** (**Livros**, **Filmes/Séries**, **Jogos**, **Treino**, **Estudos** e **Em branco**).
- Cada hobby possui nome/emoji editáveis, capa local, notas ricas e múltiplas tabelas reutilizando o motor genérico com **3 visualizações**: **Tabela**, **Galeria** (cards com capa sob demanda) e **Kanban** (colunas por status com drag-and-drop e controles mobile).

### Finanças
- **Lista de compras:** itens com checkbox, quantidade e categoria opcionais, filtros por status/categoria, edição inline e limpeza rápida de comprados.
- **Calculadora mensal:** controle simples de **Renda**, **Despesa** e **Cofrinho** em `R$` (`pt-BR`), navegação entre meses, saldo do mês e acumulado do Cofrinho.
- **Meta do Cofrinho:** objetivo editável (nome e valor) com barra de progresso automática baseada no acumulado.
- **Gráfico de evolução:** gráfico SVG comparando **Renda × Despesa × Cofrinho** dos últimos 6 ou 12 meses.
- **Gestor (Chaos Control):** botão para abrir o Chaos Control (executável/projeto/URL no PC, pacote `br.com.chaoscontrol.financeiro`/deep link/PWA no Android, ou fallback em **WebView interna** / link externo) + **importação somente leitura** do backup JSON (`Version: 1` ou mapeamento de campos configurável) exibida na Página Inicial e em **VIDA EM RESUMO**, sem jamais modificar os dados do Chaos Control.

### Sistema, Segurança e Portabilidade
- **Tema personalizável:** CSS variables com padrão escuro `#191919` / `#f0efed` + cor de destaque e botão restaurar padrão.
- **Bloqueio local por PIN ou biometria:** protege o **app inteiro** ou **só o Diário**; PIN salvo exclusivamente com **hash PBKDF2-HMAC-SHA256 + salt** e suporte a biometria local (WebAuthn).
- **Notificações locais offline:** Android (`@capacitor/local-notifications`), Desktop (Electron) e Web para *O que vem por aí*, lembrete noturno do Diário, fim de ciclos do Pomodoro e desbloqueio de Cápsulas do tempo.
- **Backup completo `.zip`:** `backup.json` versionado + imagens/GIFs em `media/`, importação com prévia e escolha entre **Mesclar** ou **Substituir tudo**, e lembrete periódico (15/30 dias).
- **Exportar em Markdown (`.md`) ou PDF:** Rotina diária, Objetivos para o ano e Diário (um dia, um mês ou o ano).
- **Lixeira local:** integrada ao serviço central `deleteItem` com retenção configurável de **7 a 30 dias**, restauração, exclusão definitiva e esvaziamento.

---

## Como rodar em desenvolvimento

> No Windows PowerShell com política restrita, use `npm.cmd` e `npx.cmd` no lugar de `npm` e `npx`.

```powershell
# 1. Instalar dependências
npm install

# 2. Rodar em modo Web/PWA (http://localhost:5173)
npm run dev

# 3. Rodar como aplicativo Desktop (Electron)
npm run desktop

# 4. Verificar tipos TypeScript e gerar build de produção (dist/)
npm run build

# 5. Verificar a busca e a aparência em uma sessão de teste isolada
npm run test:etapa12

# 6. Verificar atalhos, vínculos e backup
npm run test:etapa13
```

---

## Passo a passo de empacotamento (Desktop e Android)

### 1. Gerar/atualizar ícones e splash (opcional — já incluídos no repositório)
```powershell
npm run assets:brand
```
Gera automaticamente `public/icon-192.png`, `public/icon-512.png`, `build/icon.png`, `build/icon.ico`, todos os mipmaps Android (`mdpi`..`xxxhdpi`) e as splash screens escuras `#191919`.

### 2. Empacotamento Desktop (Electron — Windows, Linux e macOS)
- **Windows (`.exe` NSIS x64)**
  ```powershell
  npm run dist:win
  ```
  O comando gera `release/Rottontina-Setup-1.18.0-x64.exe`.
- **Linux (`.AppImage` e `.deb`)** — executar em ambiente Linux:
  ```bash
  npm run dist:linux
  ```
  Saída gerada em `release/`.
- **macOS (`.dmg`)** — executar em ambiente macOS:
  ```bash
  npm run dist:mac
  ```
  Saída gerada em `release/`.

### 3. Empacotamento Android (Capacitor — gerar `.apk`)
- **Sincronizar build web + plugins Capacitor** — *testado localmente*:
  ```powershell
  npm run android:sync
  ```
  Copia `dist/` para `android/app/src/main/assets/public` e sincroniza `@capacitor/app-launcher` e `@capacitor/local-notifications`.
- **Compilar APK localmente (requer JDK 21 + Android SDK 35 / Android Studio):**
  ```powershell
  # Opção A: via script multiplataforma
  npm run android:apk

  # Opção B: abrir no Android Studio para Build > Build APK(s) ou assinar release
  npm run android:open
  ```
  APK de debug gerado em `android/app/build/outputs/apk/debug/app-debug.apk`.
- **Compilar APK sem instalar Android Studio (via GitHub Actions):**
  1. Envie o repositório para o GitHub.
  2. Acesse **Actions → Gerar APK Android (Rottontina) → Run workflow** (`.github/workflows/android-apk.yml`).
  3. Ao finalizar, baixe o artefato **`Rottontina-Android-APK`** contendo `app-debug.apk`.

---

## Documentação viva

- Histórico detalhado de versões: [CHANGELOG.md](CHANGELOG.md)
- Mapa de etapas concluídas e melhorias futuras: [docs/ROADMAP.md](docs/ROADMAP.md)
