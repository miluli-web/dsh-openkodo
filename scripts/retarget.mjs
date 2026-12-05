#!/usr/bin/env node
/**
 * Point the checkout at another published Host line.
 *
 * The compatibility job has to install a *different* set of `@deepseek-ai`
 * packages without committing that change, so this rewrites the pins in place:
 * every `@deepseek-ai/dsh-*` dev dependency moves to one version, and Cordis and
 * Cordis follow the line they need. Peer ranges are left alone: they describe
 * what the plugin accepts, not what CI happened to install.
 *
 * Usage: node scripts/retarget.mjs <dsh-version> <cordis-version>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [dsh, cordis] = process.argv.slice(2)

if (dsh === undefined || cordis === undefined) {
  console.error('usage: node scripts/retarget.mjs <dsh-version> <cordis-version>')
  process.exit(1)
}
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(dsh)) {
  console.error(`not a DSH version: ${dsh}`)
  process.exit(1)
}
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(cordis)) {
  console.error(`not a Cordis version: ${cordis}`)
  process.exit(1)
}

const path = join(root, 'package.json')
const manifest = JSON.parse(readFileSync(path, 'utf8'))
const dependencies = manifest.devDependencies ?? {}

let retargeted = 0
for (const name of Object.keys(dependencies)) {
  if (name.startsWith('@deepseek-ai/dsh')) {
    if (dependencies[name] === dsh) continue
    dependencies[name] = dsh
    retargeted += 1
  }
}
if (dependencies['@deepseek-ai/cordis'] !== undefined) {
  dependencies['@deepseek-ai/cordis'] = cordis
  retargeted += 1
}

writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n', 'utf8')

// The Host UI primitives moved between lines: 0.2.1/0.2.2 export the components
// from the package root, while 0.2.3 keeps the root as its empty Host entry and
// serves them from `./client`. Point the one shim at whichever the installed
// Host ships, so the rest of the source has a single import.
const primitives = join(root, 'src', 'client', 'primitives.ts')
try {
  const installed = JSON.parse(readFileSync(join(root, 'node_modules', '@deepseek-ai', 'dsh-client-ui-primitives', 'package.json'), 'utf8'))
  const subpath = installed.exports?.['./client'] !== undefined ? '/client' : ''
  const shim = readFileSync(primitives, 'utf8')
  // Both export lines name the package; the block above may span lines, so match
  // the specifier rather than the whole statement.
  const updated = shim.replaceAll(
    /'@deepseek-ai\/dsh-client-ui-primitives(\/client)?'/g,
    `'@deepseek-ai/dsh-client-ui-primitives${subpath}'`,
  )
  if (updated !== shim) {
    writeFileSync(primitives, updated, 'utf8')
    console.log(`primitives shim -> dsh-client-ui-primitives${subpath || ' (root)'}`)
  }
} catch {
  // No installed primitives (a plain `npm ci` before this job): the committed
  // shim already matches the pinned baseline.
}

console.log(`retargeted ${retargeted} pins to DSH ${dsh} / Cordis ${cordis}`)
