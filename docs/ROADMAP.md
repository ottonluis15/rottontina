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

## Próximas etapas (planejado)
- [ ] **Etapa 2 (`v1.2.0`):** Tabela reutilizável editável + campos personalizáveis + **"O que vem por aí"** (Tabela + Calendário mensal sincronizados)
- [ ] **Etapa 3 (`v1.3.0`):** Seção **Hobbies** (páginas com capa local, múltiplas tabelas personalizáveis e visualizações)
- [ ] **Etapa 4 (`v1.4.0`):** **Dia a Dia** — Planejamento semanal (7 dias em 2 linhas + aba Rotina) e **Hábitos** (Rotina diária colorida + múltiplas tabelas + rastreador)
- [ ] **Etapa 5 (`v1.5.0`):** **Diário** (página por dia, editor rico em blocos, imagens e GIFs locais)
- [ ] **Etapa 6 (`v1.6.0`):** Seção **Vida** (Objetivos do ano, Reflexão mensal, Antes de morrer e VIDA EM RESUMO)
- [ ] **Etapa 7 (`v1.7.0`):** Seção **Finanças** (Lista de compras, Calculadora mensal e integração nativa/fallback com **Chaos Control**)
- [ ] **Etapa 8 (`v1.8.0`):** Personalização completa de aparência (fonte, tamanho, papel de parede), Importar/Exportar backup versionado e Lixeira ativa
- [ ] **Etapa 9 (`v1.9.0`):** Polimento final, testes, empacotamento Android (`.apk`) e instalador Desktop
