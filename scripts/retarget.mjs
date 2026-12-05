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
console.log(`retargeted ${retargeted} pins to DSH ${dsh} / Cordis ${cordis}`)
