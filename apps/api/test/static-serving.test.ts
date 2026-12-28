import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { appPorts } from './helpers.ts';
import request from './request.ts';

// The built web app is served as static files, with every other path answered by index.html so
// browser routes such as /lessons/x work on reload. These tests build a tiny fake `dist` folder,
// once in a plain folder and once under a dot-directory (a checkout under ~/.projects or
// .claude/worktrees), and drive the app in-process.
const INDEX_HTML = '<!doctype html><title>academy-index</title>';
const ASSET_JS = 'console.log("asset");';
const DOTFILE = 'SECRET=do-not-serve';

let root: string;
const staticDirs = { plain: '', dot: '' };

async function buildDist(dir: string) {
  await mkdir(join(dir, 'assets'), { recursive: true });
  await writeFile(join(dir, 'index.html'), INDEX_HTML);
  await writeFile(join(dir, 'assets', 'app.js'), ASSET_JS);
  await writeFile(join(dir, '.env'), DOTFILE);
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'academy-static-'));
  staticDirs.plain = join(root, 'plain-parent', 'dist');
  staticDirs.dot = join(root, '.hidden-parent', 'dist');
  await buildDist(staticDirs.plain);
  await buildDist(staticDirs.dot);
});
afterAll(async () => rm(root, { recursive: true, force: true }));

// Only static serving is exercised, so the API's own dependencies are never touched.
const appFor = (staticDir: string) =>
  createApp({
    db: {} as never,
    curriculum: {} as never,
    runner: {} as never,
    ...appPorts,
    staticDir,
  });

describe.each([
  ['a plain folder', 'plain'],
  ['a folder under a dot-directory', 'dot'],
] as const)('serving the built web app from %s', (_label, which) => {
  const app = () => appFor(staticDirs[which]);

  it('answers / with index.html', async () => {
    const r = await request(app()).get('/').expect(200);
    expect(r.text).toBe(INDEX_HTML);
    expect(String(r.headers['content-type'])).toContain('text/html');
  });

  it('answers a browser route, however deep, with index.html', async () => {
    for (const url of ['/lessons/x', '/lessons/a/b/c', '/curriculum']) {
      const r = await request(app()).get(url).expect(200);
      expect(r.text).toBe(INDEX_HTML);
    }
  });

  it('serves a built asset as itself', async () => {
    const r = await request(app()).get('/assets/app.js').expect(200);
    expect(r.text).toBe(ASSET_JS);
    expect(String(r.headers['content-type'])).toContain('javascript');
  });

  it('never serves a dotfile: /.env and a hidden path fall back to index.html', async () => {
    for (const url of ['/.env', '/lessons/.hidden', '/assets/.env']) {
      const r = await request(app()).get(url).expect(200);
      expect(r.text).toBe(INDEX_HTML);
      expect(r.text).not.toContain(DOTFILE);
    }
  });

  it('keeps unknown /api paths as JSON 404s, not index.html', async () => {
    const r = await request(app()).get('/api/nope').expect(404);
    expect(r.body.error.code).toBe('NOT_FOUND');
  });
});

describe('without a built web app', () => {
  it('serves nothing for / when the static folder has no index.html', async () => {
    const empty = join(root, 'empty');
    await mkdir(empty, { recursive: true });
    await request(appFor(empty)).get('/').expect(404);
  });
});
