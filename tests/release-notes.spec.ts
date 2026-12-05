/**
 * The release notes keep the shape the upstream `deepseek-ai/deepseek-harness`
 * releases use, and both changelogs describe the same releases.
 *
 * These assertions exist because the release body is generated from two files:
 * a version missing from one of them, a language section that silently lost its
 * anchor, or a compare link left off would each ship a broken release page.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { releaseBody } from '../scripts/release-notes.mjs'

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8')

/** `## [x.y.z]` headings of one changelog, newest first. */
function versionsOf(text) {
  return [...text.matchAll(/^## \[(\d+\.\d+\.\d+)\]/gm)].map(match => match[1])
}

const cn = read('CHANGELOG.md')
const en = read('CHANGELOG.en.md')

describe('changelog parity', () => {
  it('lists the same versions in both languages', () => {
    // A version released with only one language written would produce a release
    // page whose other half is empty.
    expect(versionsOf(en)).toEqual(versionsOf(cn))
  })

  it('uses the same set of sections in both languages', () => {
    // The Chinese file follows Keep a Changelog's English section names
    // (`### Added`, `### Removed`) by convention, and the English file matches
    // it, so a section added to one language must be added to the other.
    const sectionsOf = text => new Set([...text.matchAll(/^### (.+)$/gm)].map(match => match[1].trim()))
    expect([...sectionsOf(en)].sort()).toEqual([...sectionsOf(cn)].sort())
  })
})

describe('release body', () => {
  const body = releaseBody('0.6.0')

  it('opens with the two anchor links', () => {
    expect(body.split('\n')[0]).toBe('[中文](#cn-v0.6.0) | [English](#en-v0.6.0)')
  })

  it('anchors both language headings so the links resolve', () => {
    expect(body).toContain('<h3 id="cn-v0.6.0">')
    expect(body).toContain('<h3 id="en-v0.6.0">')
  })

  it('carries both languages as separate prose', () => {
    // The Chinese half is Chinese, the English half is English: a translated
    // heading over untranslated text is exactly what this rules out.
    const cnStart = body.indexOf('<h3 id="cn-v0.6.0">')
    const enStart = body.indexOf('<h3 id="en-v0.6.0">')
    expect(cnStart).toBeGreaterThan(0)
    expect(enStart).toBeGreaterThan(cnStart)
    const chineseHalf = body.slice(cnStart, enStart)
    const englishHalf = body.slice(enStart)
    expect(chineseHalf).toMatch(/[\u4e00-\u9fff]/)
    expect(englishHalf).not.toMatch(/^[\s\S]*?^- /m.test(englishHalf) ? /[\u4e00-\u9fff]{8,}/ : /(?!)/)
  })

  it('ends with a compare link to the previous tag', () => {
    expect(body.trim().split('\n').at(-1))
      .toBe('Full Changelog: https://github.com/miluli-web/dsh-openkodo/compare/v0.5.2...v0.6.0')
  })

  it('renders every released version without throwing', () => {
    // A version whose changelog entry was renamed would break here rather than at
    // release time.
    for (const version of versionsOf(cn)) {
      const rendered = releaseBody(version)
      expect(rendered).toContain(`id="cn-v${version}"`)
      expect(rendered).toContain(`id="en-v${version}"`)
    }
  })
})
