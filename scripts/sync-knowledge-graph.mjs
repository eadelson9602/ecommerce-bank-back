import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const knowledgeDir = join(root, 'src', 'knowledge');
const sync = await import(pathToFileURL(join(knowledgeDir, 'sync-knowledge-graph.ts')).href);

const graphs = await sync.loadGraphs(knowledgeDir, (file) => {
  return import(pathToFileURL(join(knowledgeDir, file)).href);
});
const paths = sync.syncKnowledgeArtifacts(root, graphs);
const prettier = spawnSync(
  process.execPath,
  [
    join(root, 'node_modules/prettier/bin/prettier.cjs'),
    '--write',
    paths.indexPath,
    paths.documentPath,
  ],
  { stdio: 'inherit' },
);

if (prettier.status !== 0) {
  process.exit(prettier.status ?? 1);
}
