/**
 * Render one release body from `CHANGELOG.md` and `CHANGELOG.en.md`, in the
 * shape the upstream `deepseek-ai/deepseek-harness` releases use:
 *
 *   [中文](#cn-<tag>) | [English](#en-<tag>)
 *
 *   <h3 id="cn-<tag>">新增功能</h3>
 *   - 条目
 *   <h3 id="en-<tag>">New Features</h3>
 *   - Item
 *
 *   Full Changelog: https://github.com/<owner>/<repo>/compare/<prev>...<tag>
 *
 * The changelogs stay the single source of truth: this script only groups,
 * translates the section headings and appends the compare link, so a version
 * cannot be described one way in the file and another way in the release.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/**
 * Section order and heading for each changelog section.
 *
 * Keys are the lowercased `###` headings the changelogs actually use; the value
 * is the heading the release shows, so `### Docs` becomes 文档 / Docs and
 * `### Verification` becomes 验证 / Verification.
 */
const SECTIONS = [
  { keys: ['added'], cn: '新增功能', en: 'New Features' },
  { keys: ['changed'], cn: '体验优化', en: 'Improvements' },
  { keys: ['fixed'], cn: '问题修复', en: 'Bug Fixes' },
  { keys: ['removed'], cn: '移除', en: 'Removed' },
  { keys: ['deprecated'], cn: '弃用', en: 'Deprecations' },
  { keys: ['security'], cn: '安全', en: 'Security' },
  { keys: ['docs'], cn: '文档', en: 'Docs' },
  { keys: ['notes'], cn: '说明', en: 'Notes' },
  { keys: ['verification'], cn: '验证', en: 'Verification' },
]

/** Headings that appear in a changelog but are not in {@link SECTIONS}. */
function fallbackHeading(key) {
  const titled = key.charAt(0).toUpperCase() + key.slice(1)
  return { cn: titled, en: titled }
}

/**
 * Read one version's sections from a changelog.
 * @param text - the whole changelog file.
 * @param version - the version to extract, without a leading `v`.
 * @returns the lowercased section heading to its bullet lines.
 */
function readVersion(text, version) {
  const lines = text.split('\n')
  const escaped = version.replace(/\./g, '\\.')
  const heading = new RegExp(`^## \\[${escaped}\\]`)
  const start = lines.findIndex(line => heading.test(line))
  if (start < 0) return new Map()
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^## /.test(lines[index])) { end = index; break }
  }
  const sections = new Map()
  let current = null
  for (const line of lines.slice(start + 1, end)) {
    const headingMatch = /^### (.+)$/.exec(line)
    if (headingMatch) {
      current = headingMatch[1].trim().toLowerCase()
      if (!sections.has(current)) sections.set(current, [])
      continue
    }
    if (current === null) continue
    const bullets = sections.get(current)
    if (/^[-*] /.test(line)) {
      bullets.push(line.trim())
      continue
    }
    // An indented line continues the bullet above it (a wrapped sentence, a
    // second paragraph of the same entry); joining keeps one entry as one entry
    // instead of splitting it into a stray paragraph that lands after the
    // compare link.
    if (line.trim().length > 0 && /^\s+\S/.test(line) && bullets.length > 0) {
      bullets[bullets.length - 1] += ' ' + line.trim()
    }
  }
  // Drop sections that ended up empty.
  for (const [key, bullets] of [...sections]) {
    if (bullets.length === 0) sections.delete(key)
  }
  return sections
}

/**
 * The nearest earlier version, for the compare link.
 *
 * Derived from the changelog's own `## [x.y.z]` headings (newest first), not
 * from `git tag`: a shallow clone (`actions/checkout` without
 * `fetch-depth: 0`) fetches no tags, and the compare link silently vanished
 * there while the full-history job kept it. The changelog is already the
 * single source of truth for what was released, so the previous version is
 * simply the next heading below this one. Git tags stay as a fallback for a
 * version the changelog does not list.
 * @param text - the whole changelog file.
 * @param version - the version being released, without a leading `v`.
 * @returns the previous version's tag, or undefined for the first release.
 */
function previousTag(text, version) {
  const versions = [...text.matchAll(/^## \[(\d+\.\d+\.\d+)\]/gm)].map(match => match[1])
  const index = versions.indexOf(version)
  if (index >= 0) {
    return index + 1 < versions.length ? 'v' + versions[index + 1] : undefined
  }
  try {
    const tags = execFileSync('git', ['tag', '--list', 'v*', '--sort=-v:refname'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n').map(tag => tag.trim()).filter(Boolean)
    const tagIndex = tags.indexOf('v' + version)
    if (tagIndex < 0 || tagIndex + 1 >= tags.length) return undefined
    return tags[tagIndex + 1]
  } catch {
    return undefined
  }
}

/**
 * The repository the compare link points at.
 *
 * Read from the `origin` remote when git can answer, and from
 * `package.json`'s `repository.url` otherwise, so the link still renders
 * from an exported tree or a clone whose remote was never configured.
 */
function repository() {
  const parse = url => /github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/.exec(url ?? '')
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const match = parse(url)
    if (match) return { owner: match[1], repo: match[2] }
  } catch {
    // Fall through to package.json.
  }
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const match = parse(typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url)
  if (!match) throw new Error('no GitHub repository found in origin or package.json')
  return { owner: match[1], repo: match[2] }
}

/**
 * Build one release body.
 * @param version - the released version, without a leading `v`.
 * @returns the Markdown body.
 */
export function releaseBody(version) {
  const tag = 'v' + version
  const cnText = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  const cn = readVersion(cnText, version)
  const en = readVersion(readFileSync(new URL('../CHANGELOG.en.md', import.meta.url), 'utf8'), version)

  /** Render one language's blocks, anchoring the first heading to the section. */
  const render = (sections, locale) => {
    const blocks = []
    for (const definition of SECTIONS) {
      const key = definition.keys.find(candidate => sections.has(candidate))
      if (key === undefined) continue
      const title = definition[locale]
      // Every section uses an `<h3>` so the anchor navigation resolves; only the
      // first carries the language-specific id the summary links to.
      const id = blocks.length === 0 ? ` id="${locale}-${tag}"` : ''
      blocks.push(`<h3${id}>${title}</h3>\n\n${sections.get(key).join('\n')}`)
    }
    // Any section the table above does not name, in file order.
    for (const [key, bullets] of sections) {
      if (SECTIONS.some(definition => definition.keys.includes(key))) continue
      const heading = fallbackHeading(key)
      const id = blocks.length === 0 ? ` id="${locale}-${tag}"` : ''
      blocks.push(`<h3${id}>${heading[locale]}</h3>\n\n${bullets.join('\n')}`)
    }
    return blocks.join('\n\n')
  }

  const parts = [`[中文](#cn-${tag}) | [English](#en-${tag})`]
  const cnBody = render(cn, 'cn')
  if (cnBody) parts.push(cnBody)
  const enBody = render(en, 'en')
  if (enBody) parts.push(enBody)

  const previous = previousTag(cnText, version)
  if (previous !== undefined) {
    const { owner, repo } = repository()
    parts.push(`Full Changelog: https://github.com/${owner}/${repo}/compare/${previous}...${tag}`)
  }
  return parts.join('\n\n') + '\n'
}

if (process.argv[1]?.endsWith('release-notes.mjs')) {
  const version = process.argv[2]?.replace(/^v/, '')
  if (!version) {
    console.error('usage: node scripts/release-notes.mjs <version>')
    process.exit(2)
  }
  process.stdout.write(releaseBody(version))
}
