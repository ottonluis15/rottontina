import { afterEach, expect, test, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { availableVersion, latestVersion, releaseApi, releasePage } from '../../src/services/releases';
import { expectedAssets, releaseNotes, validateAssets } from '../../scripts/release.mjs';

afterEach(() => { vi.unstubAllGlobals(); });

test('compara as três partes da versão e descarta tags não confiáveis', () => {
  expect(availableVersion('v1.10.0', '1.9.0')).toBe('v1.10.0');
  expect(availableVersion('v2.0.0', '1.19.0')).toBe('v2.0.0');
  for (const tag of ['v1.19.0', 'v1.9.0', 'v2.0.0-beta', 'v02.0.0', '../x', '', null])
    expect(availableVersion(tag, '1.19.0')).toBeNull();
});

test('consulta sem credenciais e ignora o endereço recebido', async () => {
  const mock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    tag_name: 'v99.9.0', draft: false, prerelease: false, html_url: 'https://example.com'
  })));
  vi.stubGlobal('fetch', mock);
  const signal = new AbortController().signal;
  const tag = await latestVersion(signal);
  expect(mock).toHaveBeenCalledWith(releaseApi, {
    method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store', signal
  });
  expect(releasePage(tag!)).toBe('https://github.com/ottonluis15/rottontina/releases/tag/v99.9.0');
});

test('trata rascunho, prévia, limite da API e JSON inválido', async () => {
  for (const response of [
    new Response('{"draft":true,"prerelease":false,"tag_name":"v99.0.0"}'),
    new Response('{"draft":false,"prerelease":true,"tag_name":"v99.0.0"}'),
    new Response('', { status: 403 }), new Response('{')
  ]) {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    await expect(latestVersion(new AbortController().signal)).rejects.toThrow();
  }
});

test('extrai somente a seção pedida e recusa tags e notas inconsistentes', () => {
  const log = '## [1.19.0] - 2026-12-11\r\n### Novo\r\n- Item\r\n## [1.18.0] - 2026-12-11\n- Antigo\n';
  expect(releaseNotes('v1.19.0', '1.19.0', log)).toBe('### Novo\n- Item\n');
  for (const bad of ['1.19.0', 'v1.19.1', 'v1.19.0-rc', 'v1.18.0'])
    expect(() => releaseNotes(bad, '1.19.0', log)).toThrow();
  for (const bad of ['', log + log, '## [1.19.0] - 2026-12-11\n'])
    expect(() => releaseNotes('v1.19.0', '1.19.0', bad)).toThrow();
});

test('bloqueia publicação incompleta, vazia ou com arquivos extras', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rot-release-'));
  try {
    const names = expectedAssets('1.19.0');
    const validate = () => validateAssets(dir, '1.19.0');
    expect(names).toHaveLength(6);
    expect(validate).toThrow();
    for (const name of names) writeFileSync(join(dir, name), 'exemplo');
    expect(validate).not.toThrow();
    writeFileSync(join(dir, names[0]), '');
    expect(validate).toThrow();
    writeFileSync(join(dir, names[0]), 'teste');
    writeFileSync(join(dir, 'arquivo-extra'), 'teste');
    expect(validate).toThrow();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
