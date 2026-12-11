# Sincronização entre PC e Android

Os arquivos viajam pelo serviço de pastas escolhido por você. O Rottontina continua funcionando offline, sem login. O backup ZIP manual em Configurações continua disponível e pode conter os dados pessoais em claro.

## Configurar

1. Escolha uma pasta local que permita leitura, criação e renomeação. O aplicativo cria **Rottontina-Sync** dentro dela. Mesmo usando a mesma pasta superior da integração financeira, os arquivos do Chaos Control ficam separados.
2. No primeiro aparelho, abra **Configurações → Sincronização entre dispositivos**. Informe uma senha de pelo menos 12 caracteres, escolha a pasta superior e aguarde **Sincronizado**. Guarde a senha. **Perder a senha significa perder o acesso aos dados sincronizados ao configurar outro aparelho.**
3. Aguarde o serviço de pastas copiar a subpasta e seu conteúdo. No segundo aparelho, escolha a pasta superior correspondente e use a mesma senha. A ativação conserva os itens exclusivos de cada lado. Cada instalação recebe um identificador próprio.
Se os dois aparelhos iniciarem a mesma pasta antes de receber os primeiros arquivos, o app solicitará nova conexão. Desative e reconecte com a mesma senha para autorizar as duas chaves e unir os históricos.

4. Edite um item, sincronize, espere a transferência externa e use **Sincronizar agora** no outro aparelho. A data indica a última execução local bem-sucedida. A entrega ao outro aparelho depende do serviço escolhido.

### Syncthing

Emparelhe o PC e o cliente compatível no Android por seus IDs de dispositivo. Adicione a pasta superior no PC, compartilhe com o celular e aceite a pasta no celular em um diretório local acessível pelo seletor do Android. Use envio e recebimento nos dois lados e mantenha os arquivos `.rot` incluídos. [Guia do Syncthing](https://docs.syncthing.net/intro/getting-started.html)

### Google Drive e OneDrive

No PC, use uma pasta sincronizada disponível offline. No Google Drive para computador, o espelhamento mantém uma cópia local. No OneDrive, selecione a opção de manter a pasta no dispositivo. No Android, use uma pasta local espelhada **nos dois sentidos** por um cliente compatível, ou um provedor do seletor de pastas que permita criar diretórios e renomear arquivos. Marcar um arquivo individual como disponível offline pode deixá-lo apenas no cache privado do aplicativo da nuvem. Se a pasta não aparecer ou a gravação falhar, configure o espelhamento para um diretório local e selecione esse diretório. [Ajuda do Google Drive](https://support.google.com/drive/answer/13401938)

## Dados, segurança e revisão

- A primeira publicação inclui os registros de entidades, preferências portáveis, Lixeira e mídias. As seguintes publicam alterações ou marcas de exclusão. Cada arquivo tem um nome único. Identidade do dispositivo, data e conteúdo dos registros ficam no conteúdo cifrado. Preserve o conjunto completo para recuperar o histórico.
- O formato v1 usa PBKDF2-HMAC-SHA-256 com 600.000 iterações, salt aleatório de 16 bytes e AES-GCM de 256 bits com IV aleatório de 12 bytes por publicação. A senha serve para derivar a chave. O IndexedDB da instalação guarda a chave AES não exportável para viabilizar a sincronização automática. Essa proteção se aplica aos arquivos compartilhados. Os dados de trabalho continuam locais. Desativar remove a chave de sincronização da instalação e preserva os arquivos.
- Credenciais de bloqueio, permissão da pasta, configurações locais do Gestor e autorização de executáveis pertencem a cada aparelho. O backup manual não transporta a chave, o dispositivo ou o estado da sincronização.
- Uma alteração que conhece a anterior a substitui. Edições independentes do mesmo registro com conteúdos diferentes vão para **Revisar conflitos**. A data do item determina a versão aplicada e o identificador desempata. Mantenha os relógios ajustados. Uma exclusão recebe a data em que foi detectada. A revisão preserva as alternativas até que você escolha uma. Edite e conclua o mesmo hábito em dois aparelhos offline, por exemplo, e o registro do hábito poderá exigir revisão.
- O aplicativo tenta sincronizar ao abrir, ao mudar de primeiro plano, após alterações notificadas e ao fechar a janela desktop. No Android, a saída para segundo plano inicia a tentativa. Encerramento forçado, falta de energia e o limite de espera de 15 segundos no desktop podem interrompê-la. Os dados locais pendentes são comparados de novo na próxima abertura.
- Arquivo ausente do histórico conhecido, formato incompatível, chave incorreta ou falha de autenticação interrompem a importação. Aguarde o espelhamento e tente novamente. O limite é de 128 MiB por arquivo cifrado. Use o backup ZIP para uma cópia independente antes de reorganizar as pastas.
