# Rottontina

**Versão atual:** `v1.22.0`

Aplicativo pessoal **offline-first** e multiplataforma (**Windows, Linux, macOS, Android e PWA**) para gestão de rotina diária, planejamento semanal, hábitos, diário, objetivos de vida, hobbies e finanças — **100% em português do Brasil**, sem conta obrigatória e sem servidor próprio.

---

## Instalação

Baixe o instalador em [GitHub Releases do Rottontina](https://github.com/ottonluis15/rottontina/releases/latest). Abra **Assets** e escolha o arquivo da sua plataforma. Os links **Source code** contêm o projeto para desenvolvimento. O app é gratuito e distribuído pelo GitHub, sem loja ou certificado comercial.

| Sistema | Arquivo | Como instalar |
| --- | --- | --- |
| Windows x64 | `Rottontina-Setup-1.19.0-x64.exe` | Abra o instalador e escolha a pasta. |
| Linux x64 | `Rottontina-1.19.0-x86_64.AppImage` | Dê permissão com `chmod +x Rottontina-1.19.0-x86_64.AppImage` e execute `./Rottontina-1.19.0-x86_64.AppImage`. |
| Debian e Ubuntu x64 | `Rottontina-1.19.0-amd64.deb` | Na pasta do arquivo, execute `sudo apt install ./Rottontina-1.19.0-amd64.deb`. |
| macOS Intel | `Rottontina-1.19.0-x64.dmg` | Abra a imagem e arraste o app para Aplicativos. |
| macOS Apple Silicon | `Rottontina-1.19.0-arm64.dmg` | Use esta versão para chips da série M. Arraste o app para Aplicativos. |
| Android | `Rottontina-1.19.0.apk` | Abra o arquivo no celular e confirme a instalação. |

### Conferir o arquivo e os avisos do sistema

Confira se o endereço é `github.com/ottonluis15/rottontina`. Compare o resultado de um dos comandos abaixo com a linha do arquivo em `SHA256SUMS.txt` da mesma release. Substitua o nome se necessário. Essa comparação detecta divergências no arquivo baixado. Se o valor diferir ou houver detecção de malware, interrompa a instalação.

- **Windows** — `Get-FileHash .\Rottontina-Setup-1.19.0-x64.exe -Algorithm SHA256` no PowerShell.
- **Linux** — `sha256sum Rottontina-1.19.0-x86_64.AppImage`.
- **macOS** — `shasum -a 256 Rottontina-1.19.0-arm64.dmg`.

**Windows SmartScreen.** O instalador sem assinatura pode exibir “O Windows protegeu o computador” e “Fornecedor desconhecido”. Se a origem e o hash estiverem corretos e o aviso for apenas de reputação, escolha **Mais informações → Executar assim mesmo**, quando disponível. Mantenha o SmartScreen ativo. [Orientação da Microsoft](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation).

**macOS.** Não há Developer ID nem notarização. O Mac pode informar que o desenvolvedor não foi identificado. Depois de tentar abrir o app verificado, vá a **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim** e confirme. A exceção é individual. Se o sistema detectar software nocivo ou arquivo danificado, pare. No Apple Silicon, a montagem usa o selo técnico local ad hoc para ARM64, sem certificado, conta Apple ou identidade de desenvolvedor. [Orientação da Apple](https://support.apple.com/pt-br/102445).

### Android e fontes desconhecidas

1. Baixe o APK da release no navegador e toque no arquivo baixado.
2. Se solicitado, abra **Configurações → Apps → Acesso especial → Instalar apps desconhecidos** e selecione o navegador ou gerenciador que abriu o arquivo. Ative **Permitir desta fonte** apenas para ele. Em versões antigas, a opção pode aparecer como **Fontes desconhecidas** em Segurança.
3. Volte ao arquivo, toque em **Instalar** e depois revogue a permissão dessa fonte. Mantenha o Play Protect ativo. A nomenclatura varia por fabricante.
4. Em dispositivos certificados no Brasil, o Android também pode exigir a verificação do desenvolvedor. A assinatura local do APK e a verificação de identidade são processos distintos. Siga os avisos e as opções oficiais disponíveis no aparelho. A autorização da fonte por si só pode ser insuficiente. [Informações do Android](https://developer.android.com/developer-verification/guides?hl=pt-br).

**Se já usava uma versão de teste**, exporte e confira um backup ZIP antes da migração. Se a chave de debug for diferente, o sistema recusará a atualização por cima. Nesse caso, depois de garantir o backup fora do app, desinstale a versão antiga, instale a nova e importe o ZIP. Desinstalar apaga os dados locais. Nas próximas releases, mantenha o mesmo identificador, a mesma chave e um `versionCode` crescente.

### Avisos de versão e privacidade

Em **Configurações → Atualizações**, a opção **Avisar quando houver uma nova versão** começa ligada e pode ser desligada por aparelho. A consulta ocorre ao abrir com conexão, ao reconectar ou enquanto o app estiver aberto, respeitando 24 horas após uma consulta bem-sucedida. Falhas não bloqueiam o uso e permitem nova tentativa em uma hora. Fechar a faixa dispensa só aquela versão. O link continua nas Configurações.

O app faz um GET público a [releases/latest](https://api.github.com/repos/ottonluis15/rottontina/releases/latest) sem credenciais, cookies, corpo, referenciador ou versão instalada na consulta. Compara as versões localmente. O GitHub recebe dados técnicos da conexão, como IP e cabeçalhos normais do navegador. Nenhum registro pessoal do Rottontina é enviado. Só você inicia o download e a instalação.

## Stack e Arquitetura

- **Interface / PWA:** React 19 + TypeScript + Vite 6 (com code-splitting por rota e `manualChunks`) + Lucide React + Service Worker (`public/sw.js`) e `manifest.webmanifest`.
- **Banco local:** IndexedDB (`idb`) com versionamento (`schemaVersion`), repositórios genéricos tipados (`createRepository<T>`), store de Lixeira (`trash`) e store binária para imagens/GIFs (`media`) com carregamento sob demanda (`LazyMediaImage` via `IntersectionObserver`).
- **Desktop (Windows / Linux / macOS):** Electron 35 + `electron-builder` (instaladores `.exe` NSIS, `.AppImage`, `.deb` e `.dmg`, notificações nativas, geração de PDF via `printToPDF` e abertura direta do Chaos Control).
- **Android (`.apk`):** Capacitor 7 (`br.com.rottontina.app`) com `@capacitor/app-launcher` e `@capacitor/local-notifications`, ícones adaptativos, splash screen escura `#191919` e workflow pronto em `.github/workflows/android-apk.yml`.
- **Backup `.zip`:** `fflate` (empacotamento offline de `backup.json` versionado + arquivos separados de imagens/GIFs em `media/`).

---

## Tudo o que existe no aplicativo (`v1.22.0`)

### Hobbies, Finanças & Interoperabilidade (Etapa 22)

- **Campos `Avaliação (⭐)` e `Progresso (X/Y)` nas tabelas:** avalie livros, filmes, jogos ou estudos com 1 a 5 estrelas e acompanhe progresso (`páginas`, `episódios`, `aulas`) com barra percentual em Tabela, Galeria e Kanban.
- **Importar e Exportar CSV:** exporte qualquer tabela (*O que vem por aí* ou *Hobbies*) em `.csv` compatível com Excel e importe planilhas mapeando automaticamente as colunas existentes.
- **Lista de compras com preço estimado:** informe o valor estimado de cada item, acompanhe o total do carrinho e lance todos os itens comprados como **Despesa** do mês atual na Calculadora em 1 clique.
- **Múltiplas metas no Cofrinho:** crie e acompanhe várias metas simultaneamente (ex.: Reserva, Viagem, PC novo), escolhendo qual fica como **Principal** para o painel de **VIDA EM RESUMO**, **Retrospectiva** e **Chaos Control**.
- **Templates de Planejamento semanal:** salve semanas-modelo reutilizáveis e aplique em qualquer semana sem duplicar tarefas existentes.
- **Exportação `.ics` (RFC 5545):** em **Configurações → Exportar dados**, gere arquivos `.ics` da **Rotina diária** (recorrente semanalmente) e de **"O que vem por aí"** (com alarmes de lembrete) para Google Calendar, Apple Calendar ou Outlook.

### Diário & Autoconhecimento (Etapa 21)

- **Tags e filtros por humor/energia:** marque páginas do Diário com `#tags`, filtre por Humor (1–5), Energia (1–5) ou tag e encontre rapidamente qualquer registro.
- **"Neste dia há X ano(s)":** exibe automaticamente no topo do Diário memórias escritas nessa mesma data em anos anteriores.
- **Modo Leitura / Livro:** alterne entre Editor e Modo Livro para reler um mês, um ano ou todas as páginas filtradas em leitura contínua sem caixas de edição.
- **Check-in opcional de Sono e Água:** registre horas dormidas e litros de água no topo do dia e acompanhe as médias e a curva de Sono nos gráficos da Reflexão mensal, VIDA EM RESUMO, Retrospectiva anual e exportações MD/PDF.

### Meu Dia, Inbox, Estatísticas do Pomodoro, Desfazer e Modo Privacidade

- **Meu Dia (Página Inicial):** painel unificado no topo da Home com a atividade atual e a próxima da Rotina (com atalho **Focar**), tarefas de hoje do Planejamento semanal (com checkbox e adição rápida), marcação de hábitos em 1 clique, compromissos de hoje em *"O que vem por aí"*, minutos focados hoje, contador da Inbox e status do Diário.
- **Inbox / Notas Rápidas (`Ctrl+N` / `⌘N`):** captura instantânea pela barra superior ou atalho de teclado, com fixação e conversão em 1 clique para **Tarefa de hoje**, **O que vem por aí**, **Lista de compras** ou **Diário de hoje**.
- **Estatísticas do Pomodoro:** cada ciclo de foco concluído é salvo localmente (`focus_sessions`), alimentando a aba **Estatísticas** do card flutuante com meta diária configurável, barras dos últimos 7 dias e distribuição por vínculo (Rotina, Semanal e Livre).
- **Desfazer imediato (`Ctrl+Z` / `⌘Z`):** ao excluir qualquer item (movendo para a Lixeira via `deleteItem`), o toast exibe o botão **Desfazer** por 7 segundos (também acionável via `Ctrl+Z` fora de campos de texto).
- **Modo Privacidade (👁️):** botão persistido na barra superior que mascara todos os valores monetários (`R$ •••••`) na Home, Finanças, Gestor, VIDA EM RESUMO e Retrospectiva anual.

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
  O comando gera `release/Rottontina-Setup-1.19.0-x64.exe`.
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

## Publicar uma versão no GitHub Releases

### Configuração única do APK

A chave **debug** é a mais simples para testar. Em runners temporários, cada execução pode criar uma chave diferente e impedir a instalação da próxima versão sobre a anterior. A **keystore própria gratuita** é a opção mais simples de manter para distribuição contínua. Gere uma vez, guarde uma cópia de segurança protegida e reutilize-a em todas as tags. O Android exige uma assinatura do APK. A chave gera seu próprio certificado local, sem compra ou cadastro em loja. [Documentação de assinatura Android](https://developer.android.com/studio/publish/app-signing).

Com JDK 21, execute no PowerShell do seu computador. Use uma senha forte e exclusiva quando o `keytool` solicitar. Mantenha a mesma senha da chave e do arquivo PKCS12. Guarde-a em um gerenciador de senhas. Se já possui esta chave, reutilize o arquivo em vez de gerar outro.

```powershell
$pasta = Join-Path $HOME ".rottontina-assinatura"
New-Item -ItemType Directory -Path $pasta -Force | Out-Null
$arquivo = Join-Path $pasta "rottontina.p12"
keytool -genkeypair -storetype PKCS12 -keystore $arquivo -alias rottontina -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Rottontina"
```

Se o terminal não reconhecer `keytool`, use `& "$env:JAVA_HOME\bin\keytool.exe"` no lugar de `keytool` com o JDK configurado. Guarde o arquivo fora do repositório. Perder a chave pode impedir atualizações compatíveis com instalações existentes.

Em **GitHub → Settings → Secrets and variables → Actions → New repository secret**, crie os dois segredos abaixo. [Abrir configurações do repositório](https://github.com/ottonluis15/rottontina/settings/secrets/actions).

| Nome | Valor |
| --- | --- |
| `ANDROID_KEYSTORE_PASSWORD` | Senha digitada no keytool. |
| `ANDROID_KEYSTORE_BASE64` | Conteúdo do arquivo em Base64, sem quebras de linha. |

Para preencher o segundo segredo, execute na mesma sessão do PowerShell, cole no campo de valor do GitHub e limpe a área de transferência depois. Base64 é reversível. Trate o texto como a própria chave e evite histórico ou sincronização da área de transferência.

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes($arquivo)) | Set-Clipboard
```

Depois de salvar o segredo, execute `Set-Clipboard -Value " "`. Nunca coloque esses valores no código, nos logs ou em issues. Se preferir usar o GitHub CLI autenticado, envie o Base64 diretamente com `[Convert]::ToBase64String([IO.File]::ReadAllBytes($arquivo)) | gh secret set ANDROID_KEYSTORE_BASE64 --repo ottonluis15/rottontina`.

### A cada release

1. Atualize a versão no projeto, incremente o `versionCode` do Android e crie uma única seção `## [1.19.0] - 2026-12-11` no CHANGELOG, usando a versão e data da entrega. Confira as notas com `npm run release:check -- v1.19.0`.
2. Revise o diff, os testes e os arquivos staged. Restrinja a criação das tags de release a mantenedores de confiança. O código da tag executa no Actions com acesso aos segredos na etapa de assinatura.
3. Com as alterações commitadas, envie a branch e uma tag nova. Neste exemplo, use a linha de criação da tag apenas se ela ainda não existir localmente.

```bash
git push origin main
git tag v1.19.0
git push origin v1.19.0
```

4. Acompanhe **Actions → Publicar Rottontina**. O [workflow](.github/workflows/release.yml) só inicia com o envio de uma tag nova no formato `vX.Y.0`. A validação confere as versões, extrai as notas até o próximo título de segundo nível e roda o Vitest. Windows, Linux, macOS e Android compilam em paralelo. O Android usa JDK 21, SDK 35, `zipalign` e `apksigner`. Somente a etapa de assinatura recebe a chave e a senha. O arquivo temporário da chave é removido ao terminar.
5. O último job confere nomes, quantidade e tamanho dos seis pacotes e calcula `SHA256SUMS.txt`. Só ele tem permissão de escrita. O GitHub CLI cria a release com os anexos e as notas usando o token temporário do Actions. Não é necessário token pessoal. Os artefatos internos do build expiram em três dias. A distribuição pública usa os anexos da release.
6. Se um segredo faltar ou a assinatura falhar, o workflow para sem substituir a chave por uma de debug. Corrija os secrets e use **Re-run failed jobs**. Se uma publicação for interrompida durante o envio dos anexos, confira os rascunhos existentes antes de tentar novamente. Para corrigir código já distribuído, publique uma nova versão.

Os workflows manuais de debug servem para desenvolvimento. O comando local `npm run android:apk:release` gera o APK de produção ainda sem assinatura. A assinatura automática ocorre no workflow de release.

## Licença e contribuições

Mantemos a [MIT](LICENSE), já adotada pelo projeto. Ela permite uso, modificação e redistribuição, inclusive comercial, preservando os avisos de autoria e licença. A [GPLv3](https://choosealicense.com/licenses/gpl-3.0/) também permite uso comercial e exige, na distribuição de versões derivadas cobertas, disponibilizar o código correspondente sob a mesma licença. A MIT simplifica a reutilização por outros projetos. O Rottontina é gratuito e sem fins lucrativos por escolha dos mantenedores.

Leia o [guia de contribuição](CONTRIBUTING.md) ou [abra uma issue](https://github.com/ottonluis15/rottontina/issues/new/choose).

## Documentação viva

- Histórico detalhado de versões: [CHANGELOG.md](CHANGELOG.md)
- Mapa de etapas concluídas e melhorias futuras: [docs/ROADMAP.md](docs/ROADMAP.md)
