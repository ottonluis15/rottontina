# Rottontina

Aplicativo pessoal **offline-first** e multiplataforma (**Windows, Linux, macOS, Android e PWA**) para gestão de rotina diária, planejamento semanal, diário com imagens e GIFs, objetivos de vida, hobbies personalizáveis e finanças integradas ao **[Chaos Control](https://github.com/ottonluis15/chaosControl)**.

---

## Funcionalidades

- **Página Inicial:** cards de acesso rápido (**Dia a Dia**, **Vida**, **Finanças**), tabela **"O que vem por aí"** com alternância sincronizada entre **Tabela** e **Calendário mensal** + campos personalizáveis, e seção **Hobbies**.
- **Dia a Dia:**
  - **Planejamento semanal:** quadro com os 7 dias da semana e aba **Rotina** integrada.
  - **Hábitos (Rotina diária):** grade de horários na vertical × dias da semana na horizontal com células coloridas por categoria, múltiplas tabelas de rotina, pincel de categoria, copiar/colar (`Ctrl+C`/`Ctrl+V`) e arrastar para preencher.
  - **Diário:** uma página por data, busca, capa opcional e editor rico em blocos com imagens e GIFs salvos localmente.
- **Vida:** **Objetivos para o ano** (campos personalizáveis + barras de progresso), **Reflexão mensal** (perguntas padrão editáveis), **Antes de morrer** (com data de conclusão opcional) e **VIDA EM RESUMO** (painel automático + blocos livres).
- **Finanças:** **Lista de compras**, **Calculadora mensal** (Renda, Despesa, Cofrinho, saldo do mês e acumulado geral no Cofrinho) e botão **Gestor (Chaos Control)**.
- **Personalização & Backup offline:** tema escuro padrão (`#191919` / `#f0efed`) totalmente customizável (cores, fonte, tamanho e papel de parede local) + **Exportar / Importar `.json` versionado** com todas as imagens/GIFs em base64 (substituir ou mesclar).
- **Atalhos:** `Ctrl+K` abre a paleta de busca e navegação rápida em qualquer tela.

---

## Stack

- **Frontend / PWA:** React 19 + TypeScript + Vite 6 + Lucide React + Service Worker
- **Armazenamento local:** IndexedDB (`idb`) para estado estruturado e `Blob` de imagens/GIFs
- **Desktop:** Electron + electron-builder
- **Android:** Capacitor 7 + `@capacitor/app-launcher`

---

## Gerar APK e Instalador pelo GitHub Actions

O repositório já vem com workflows prontos em `.github/workflows/`:

1. **CI — Verificação e Build** (`ci.yml`): executa automaticamente a cada `push` ou `pull request` na branch `main`.
2. **Gerar APK Android** (`android.yml`): acesse **Actions → Gerar APK Android → Run workflow** e baixe o artefato **`Rottontina-Android`** (`app-debug.apk`).
3. **Gerar Instalador Desktop (Windows)** (`desktop.yml`): acesse **Actions → Gerar Instalador Desktop (Windows) → Run workflow** e baixe o artefato **`Rottontina-Windows-Installer`** (`Rottontina-Setup-*.exe`).

---

## Rodar e compilar localmente

> No Windows PowerShell, se a execução de scripts `.ps1` estiver restrita, substitua `npm` por `npm.cmd`.

### Desenvolvimento e Desktop (PC)

```powershell
npm ci

# Modo navegador (http://localhost:5173):
npm run dev

# Modo aplicativo Desktop (Electron):
npm run desktop
```

### Gerar instaladores Desktop

```powershell
# Windows (.exe NSIS em release/):
npm run dist:win

# Linux (AppImage e .deb em release/):
npm run dist:linux

# macOS (.dmg em release/):
npm run dist:mac
```

### Compilar Android (`.apk`) localmente

Pré-requisitos: Node.js 24, JDK 21 e Android SDK 35.

```powershell
npm ci
npm run android:sync
.\android\gradlew.bat -p android assembleDebug
# APK gerado em: android/app/build/outputs/apk/debug/app-debug.apk
```

Para abrir no Android Studio e gerar APK/AAB assinado de release:

```powershell
npm run android:open
```

---

## Integração com o Chaos Control

O botão **Gestor (Chaos Control)** funciona em todas as plataformas e é configurável em **Configurações → Integração — Chaos Control**:

- **Android:** já configurado com o pacote oficial `br.com.chaoscontrol.financeiro` e `<queries>` declarado no `AndroidManifest.xml`.
- **Desktop (Windows / Linux / Mac):** clique em **Procurar arquivo...** nas Configurações para apontar para o `Chaos Control.exe` ou para a pasta `www/` do projeto. No Windows, se deixar o campo vazio, o Rottontina tenta detectar automaticamente o executável instalado nas pastas padrão.
- **Web / PWA (fallback):** informe a URL onde o Chaos Control está rodando (ex.: `http://localhost:4173` ou endereço HTTPS da PWA) e escolha abrir em nova aba ou em janela interna.

---

## Licença

Distribuído sob a licença [MIT](LICENSE).
