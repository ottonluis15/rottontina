# Bandeja e widget do Rottontina 1.18.0

## Usar no computador

Inicie a versão Electron com `npm run desktop`. No Windows ou Linux, procure o ícone do Rottontina na área de notificação. Abra o menu com o botão direito. No macOS, clique no ícone na barra de menus.

- **Agora** acompanha o horário local e a tabela selecionada em Hábitos → Rotina diária.
- **Hábitos de hoje** traz uma caixa por hábito. Clique para marcar ou desmarcar. Um menu antigo não aplica marcações a outro dia.
- **Iniciar ou Pausar Pomodoro** controla a fase atual do mesmo relógio da janela.
- **Diário de hoje** exibe a janela e abre a página da data local. Cria a página só se estiver ausente e respeita o PIN.
- **Sair** encerra o aplicativo e permite que o fluxo de sincronização de fechamento seja executado.

Minimizar esconde a janela na bandeja. Em **Configurações → Bandeja do sistema**, ative **Iniciar minimizado na bandeja** para começar com a janela oculta na próxima abertura. Com essa opção, o X também mantém o aplicativo em execução. A preferência vale apenas para este computador e não configura inicialização automática com o sistema. Abrir o app de novo ou seguir um link reconhecido exibe a janela.

O processo principal cria o ícone e o menu em `electron/tray.cjs`. A ponte isolada em `electron/preload.cjs` envia ações ao React e recebe o resumo. O arquivo local `bandeja.json` no diretório de dados do Electron só contém a preferência de abertura. Se a criação do ícone falhar, a janela continua visível. Em ambientes Linux sem área de indicadores, habilite o suporte a AppIndicator no painel ou abra o aplicativo de novo para recuperar a janela.

## Instalar no Android

1. Use Node.js 22 ou 24. Na raiz do projeto, execute os comandos abaixo. A pasta `android` já está incluída.
2. No Android Studio, abra o SDK Manager e instale **Android SDK Platform 35**, Build-Tools e Platform-Tools. Em **Settings → Build, Execution, Deployment → Build Tools → Gradle**, selecione **JDK 21** como Gradle JDK. Para compilar pelo terminal, aponte `JAVA_HOME` para esse JDK e `ANDROID_HOME` para o SDK.
3. Aguarde a sincronização do Gradle. Escolha o módulo **app**, selecione um celular ou emulador com Android 6 ou superior (API 23+) e clique em **Run**. Para gerar um APK de teste pelo terminal, use `npm run android:apk`. O workflow manual **Gerar APK Android (Rottontina)** também compila a versão de teste.
4. Abra o app, desbloqueie se necessário e escolha a tabela da Rotina. Na tela inicial do Android, mantenha uma área vazia pressionada, toque em **Widgets** e arraste **Rottontina · Rotina diária**. Reserve aproximadamente quatro colunas e três linhas. O tamanho depende do launcher.
5. Toque no nome de um hábito para marcá-lo ou desmarcá-lo. O botão com a contagem passa ao seguinte. O botão inferior controla o Pomodoro. Toque no título ou na atividade para abrir o app.

```bash
npm ci
npm run android:sync
npm run android:open
```

Depois de alterar o React, repita `npm run android:sync` e reinstale pelo Android Studio. Para mudanças só em Java ou XML, compile novamente o módulo. A PWA sozinha não registra controles nativos.

## Como o widget recebe os dados

O código nativo segue os plugins Java já usados pelo projeto. Não é necessário instalar Kotlin nem adicionar outra dependência. Os fontes ficam em `android/app/src/main/java/br/com/rottontina/app/`.

1. O IndexedDB é a fonte do app. `src/services/quickActions.ts` carrega a tabela ativa e os hábitos. `src/services/widget.ts` usa a ponte Capacitor registrada em `MainActivity.java`. O app publica os horários e textos da semana ativa, identificadores e nomes dos hábitos, marcações de hoje e estado de bloqueio. O Pomodoro envia fase, durações, segundos restantes e horário de término a cada comando.
2. `RoutineWidget.java` mantém esse resumo em SharedPreferences privadas, sob `routine-widget-v1`. O widget não abre o banco da WebView. Não recebe conteúdo do Diário, PIN, senha de sincronização ou dados financeiros. O resumo local não é um backup criptografado. Os dados exibidos ficam visíveis na tela inicial. Ao receber o estado de bloqueio geral, o widget oculta os controles e limpa a lista e a grade publicadas.
3. `RoutineProvider.java` é o receptor declarado em `AndroidManifest.xml`. Ele atualiza as RemoteViews de `res/layout/routine_widget.xml` conforme `res/xml/routine_widget.xml`. `WidgetLogic.java` calcula o bloco atual e o próximo bloco preenchido do dia, mesmo sem a WebView aberta. Várias instâncias compartilham a seleção e o relógio.
4. Os botões usam PendingIntents explícitas e imutáveis. Cada marcação guarda o ID, a data local do toque, o estado desejado e um recibo. O app recebe um aviso quando está disponível ou lê a fila ao reabrir. Só confirma os recibos depois de processá-los. Repetir uma marcação mantém uma única data. Hábitos que deixaram de existir não são recriados.
5. O relógio usa o horário de término e concilia mudanças pelo carimbo de tempo. O widget agenda a próxima mudança de atividade, virada de data ou término do ciclo e recebe uma atualização periódica de apoio. O Android pode adiar alarmes inexatos em economia de bateria. A tela inicial pode demorar a mudar e o widget não garante um aviso sonoro com o processo encerrado. Abra o app para atualizar imediatamente. Não é exigida permissão de alarme exato.

## Verificar a integração

- `npm test` cobre os comandos do menu e a persistência das marcações. Após `npx playwright install chromium`, rode `npm run test:e2e` para verificar a interface com as pontes simuladas.
- `npm run test:etapa18` usa uma janela oculta e um perfil temporário do Electron. Exige uma sessão gráfica com bandeja.
- Para testar a lógica Java sem o SDK, rode na raiz com JDK 21 em PowerShell.

```powershell
javac -encoding UTF-8 --release 17 -d "$env:TEMP\rot18-test" android/app/src/main/java/br/com/rottontina/app/WidgetLogic.java tests/android/WidgetLogicTest.java
java -ea -cp "$env:TEMP\rot18-test" br.com.rottontina.app.WidgetLogicTest
```

No celular, edite o horário atual e o seguinte. Confira os dois textos. Volte à tela inicial, marque dois hábitos diferentes e inicie o Pomodoro. Pause depois de alguns segundos. Reabra o app e confira as datas no rastreador e o tempo restante. Teste também a troca da tabela ativa, a ausência de hábitos, o bloqueio geral e a virada de dia. Remova o último widget e confirme que o app continua funcionando.

Referências do Android para [atualização de widgets](https://developer.android.com/develop/ui/views/appwidgets/advanced) e [agendamento de alarmes](https://developer.android.com/develop/background-work/services/alarms/schedule).
