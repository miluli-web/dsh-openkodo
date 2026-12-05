/**
 * Publish one version's release notes, using the body `release-notes.mjs`
 * renders from the two changelogs.
 *
 * The body is written to a UTF-8 temp file and handed to `gh` by path. Going
 * through a shell string instead re-encodes the Markdown on Windows: a PowerShell
 * redirect writes UTF-16 with a BOM, and the release page ends up with mojibake.
 *
 * Usage:
 *   node scripts/publish-notes.mjs <version> [--create|--edit]
 *
 * `--create` makes the release if it does not exist, `--edit` (the default)
 * replaces the body of one that does.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { releaseBody } from './release-notes.mjs'

const version = process.argv[2]?.replace(/^v/, '')
const mode = process.argv[3] === '--create' ? 'create' : 'edit'
if (!version) {
  console.error('usage: node scripts/publish-notes.mjs <version> [--create|--edit]')
  process.exit(2)
}

const body = releaseBody(version)
const directory = mkdtempSync(join(tmpdir(), 'dsh-openkodo-release-'))
const file = join(directory, `v${version}.md`)
writeFileSync(file, body, 'utf8')

const repository = process.env.RELEASE_REPOSITORY ?? 'miluli-web/dsh-openkodo'
const args = mode === 'create'
  ? ['release', 'create', `v${version}`, '--repo', repository, '--title', `v${version}`, '--notes-file', file]
  : ['release', 'edit', `v${version}`, '--repo', repository, '--notes-file', file]

console.log(`publishing v${version} (${mode}), ${Buffer.byteLength(body, 'utf8')} bytes of Markdown`)
process.stdout.write(execFileSync('gh', args, { encoding: 'utf8' }))
