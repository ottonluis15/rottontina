import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function releaseNotes(tag, version, changelog) {
  if (!/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.0$/.test(tag) || tag !== 'v' + version)
    throw Error('A tag deve ser vX.Y.0 e corresponder à versão do package.json.');
  // Um subtítulo ### pertence à versão. O próximo título ## encerra as notas.
  const lines = changelog.replace(/\r\n?/g, '\n').split('\n');
  const sections = lines.flatMap((line, index) =>
    /^##\s/.test(line) ? [index] : []
  );
  const found = sections.filter(i =>
    /^## \[([^\]]+)\] - \d{4}-\d{2}-\d{2}\s*$/.exec(lines[i])?.[1] === version
  );
  if (found.length !== 1) throw Error('Esperada uma única seção datada no CHANGELOG.md para ' + tag);
  const start = found[0];
  const body = lines.slice(start + 1, sections.find(i => i > start) ?? lines.length).join('\n').trim();
  if (!body) throw Error('Notas de versão vazias.');
  return body + '\n';
}

export function expectedAssets(version) {
  return [
    'Rottontina-Setup-' + version + '-x64.exe',
    'Rottontina-' + version + '-x86_64.AppImage',
    'Rottontina-' + version + '-amd64.deb',
    'Rottontina-' + version + '-x64.dmg',
    'Rottontina-' + version + '-arm64.dmg',
    'Rottontina-' + version + '.apk',
  ];
}

export function validateAssets(dir, version) {
  const actual = readdirSync(dir);
  const expected = expectedAssets(version);
  for (const name of expected) {
    if (!actual.includes(name)) throw Error('Pacote ausente: ' + name);
    const file = statSync(resolve(dir, name));
    if (!file.isFile() || !file.size) throw Error('Pacote inválido: ' + name);
  }
  if (actual.length !== expected.length) throw Error('Há arquivos inesperados na publicação.');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [, , tag, output, dir] = process.argv;
  const read = file => readFileSync(file, 'utf8');
  const { version } = JSON.parse(read('package.json'));
  const notes = releaseNotes(tag, version, read('CHANGELOG.md'));
  const lock = JSON.parse(read('package-lock.json'));
  if (version !== lock.version || version !== lock.packages[''].version ||
      !read('android/app/build.gradle').includes('versionName "' + version + '"') ||
      !read('public/sw.js').includes("'rottontina-v" + version + "'") ||
      !read('src/config/appInfo.ts').includes("'" + version + "'"))
    throw Error('Versões inconsistentes entre as plataformas.');
  if (dir) validateAssets(dir, version);
  if (output) writeFileSync(output, notes);
  else process.stdout.write(notes);
}
