# Como contribuir

1. Consulte as [issues](https://github.com/ottonluis15/rottontina/issues) antes de abrir uma nova. Para relatar um problema, informe versão, sistema e passos para reproduzir com dados fictícios.
2. Crie um fork e uma branch curta. Use Node.js 24, `npm ci` e `npm run dev`.
3. Mantenha a interface e os comentários em português do Brasil. Preserve o uso offline, as migrações de dados e a confirmação centralizada de exclusões.
4. Inclua um teste para a mudança. Rode `npm test`, `npm run build` e, se a interface mudou, `npx playwright install chromium` e `npm run test:e2e`.
5. Abra um pull request explicando o problema, a solução e como testar. Use commits como `fix: corrige o horário da rotina`. Deixe a tag para o responsável pela release.

Nunca anexe senhas, chaves, arquivos de sincronização, backups ou capturas com dados pessoais. Para uma vulnerabilidade, use o canal privado da aba **Security** se estiver disponível. Evite publicar detalhes sensíveis em issues.

As contribuições seguem a [licença MIT](LICENSE).
