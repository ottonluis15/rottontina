// Script auxiliar multiplataforma para compilar o APK Android do Rottontina
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const isWin = process.platform === 'win32';
const mode = process.argv.includes('--release') ? 'assembleRelease' : 'assembleDebug';
const androidDir = resolve('android');
const gradlew = resolve(androidDir, isWin ? 'gradlew.bat' : 'gradlew');

if (!existsSync(gradlew)) {
  console.error('Pasta android/ ou gradlew não encontrados. Execute "npm run android:init" primeiro.');
  process.exit(1);
}

const localProps = resolve(androidDir, 'local.properties');
const hasSdkEnv = Boolean(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT);
if (!hasSdkEnv && !existsSync(localProps)) {
  console.error(
    'Android SDK não encontrado (ANDROID_HOME / ANDROID_SDK_ROOT ausentes e android/local.properties inexistente).'
  );
  console.error(
    'Instale o Android Studio (SDK 35 + JDK 21) ou execute o workflow ".github/workflows/android-apk.yml" no GitHub Actions.'
  );
  process.exit(1);
}

const res = spawnSync(gradlew, ['-p', androidDir, mode], {
  stdio: 'inherit',
  shell: isWin,
});

process.exit(res.status ?? 1);
