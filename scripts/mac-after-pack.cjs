const { execFileSync } = require('node:child_process');
const path = require('node:path');

// Apple Silicon precisa do selo local ad hoc. Não usa identidade Apple ou chave privada.
module.exports = async function prepararMac({ arch, appOutDir, packager, electronPlatformName }) {
  if (electronPlatformName !== 'darwin' || arch !== require('electron-builder').Arch.arm64) return;
  const app = path.join(appOutDir, packager.appInfo.productFilename + '.app');
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', '--timestamp=none', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });
};
