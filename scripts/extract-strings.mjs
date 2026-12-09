// Extracts user-visible English strings from src/**/*.ts(x) into scripts/i18n-extracted.json.
// Usage: node scripts/extract-strings.mjs   (then translate into src/i18n/hi.json; see scripts/i18n-coverage.mjs)
// Uses rolldown's parser (TypeScript 7 has no JS API).
import { parseSync } from 'rolldown/experimental'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..', 'src')
const SKIP_FILE =
  /(\.test\.|\.d\.ts|oceanSpan|[\\/]vendor[\\/]|[\\/]i18n[\\/]|agent-core|agent-safety|agent-tools|agent-schema|agent-server|[\\/]harness[\\/](retrieval|knowledge|tool-defs|grounding|schema)|intro[\\/](upMap|volunteers|timeline|bridgeMotion|motion|demo)\.)/
const ATTRS = new Set([
  'placeholder', 'aria-label', 'title', 'alt', 'label', 'aria-description', 'aria-roledescription',
  'description', 'heading', 'text', 'caption', 'subtitle', 'cta', 'hint', 'helper', 'message',
])
const SKIP_ATTRS = new Set([
  'className', 'href', 'to', 'id', 'key', 'type', 'name', 'src', 'role', 'htmlFor', 'style', 'data-testid',
  'autoComplete', 'inputMode', 'target', 'rel', 'viewBox', 'd', 'fill', 'stroke', 'variant', 'size', 'tone',
  'side', 'align', 'mode', 'kind', 'value', 'for', 'width', 'height',
])
const SKIP_CALLS = /^(querySelector|getElementById|setItem|getItem|removeItem|matchMedia|addEventListener|removeEventListener|createElement|fetch|cn|clsx|require|navigate|Navigate|encodeURIComponent|useRef|useState|push|has|get|set|includes|test|startsWith|endsWith|split|replace|match)$/

const out = new Map()
const add = (s, file) => {
  const k = s.replace(/\s+/g, ' ').trim()
  if (!k || !/[A-Za-z]{2}/.test(k)) return
  if (!out.has(k)) out.set(k, new Set())
  out.get(k).add(path.relative(root, file).replace(/\\/g, '/'))
}
const looksUi = (s) => {
  const t = s.trim()
  if (t.length < 2 || t.length > 400) return false
  if (!/[A-Za-z]/.test(t)) return false
  if (/^(https?:|\/|\.|#|@|data:|rgb|hsl|var\(|M\d)/.test(t)) return false
  if (/^[a-z][a-z0-9_.:-]*$/.test(t)) return false
  if (/^[a-z]+([A-Z][a-z0-9]*)+$/.test(t)) return false
  if (/^[A-Z0-9_]+$/.test(t) && !/\s/.test(t) && t.length > 4) return false
  if (/\.(png|jpg|svg|css|tsx?|json|webp)$/.test(t)) return false
  if (/;/.test(t) && /^[a-z-]+\s*:/.test(t)) return false
  if (/\s/.test(t) && t.split(/\s+/).every((w) => /^[a-z0-9:_/\-[\]().%]+$/.test(w)) && t.split(/\s+/).some((w) => /-/.test(w))) return false
  return true
}
const templateKey = (n) => {
  let s = ''
  n.quasis.forEach((q, i) => {
    s += q.value.cooked ?? q.value.raw
    if (i < n.expressions.length) s += `{${i}}`
  })
  return s
}
const jsxName = (n) => (n.type === 'JSXIdentifier' ? n.name : n.type === 'JSXNamespacedName' ? `${n.namespace.name}:${n.name.name}` : '')

function walk(file) {
  const src = fs.readFileSync(file, 'utf8')
  const { program, errors } = parseSync(file, src, { lang: file.endsWith('x') ? 'tsx' : 'ts' })
  if (errors?.length) console.warn('parse errors', file, errors.length)
  const visit = (node, parent, ctx) => {
    if (!node || typeof node.type !== 'string') return
    switch (node.type) {
      case 'ImportDeclaration': case 'ExportAllDeclaration': case 'TSTypeAnnotation': case 'TSInterfaceDeclaration':
      case 'TSTypeAliasDeclaration': case 'TSTypeParameterInstantiation': case 'TSLiteralType': case 'TSEnumMember':
        return
      case 'JSXText':
        add(node.value, file)
        return
      case 'JSXAttribute': {
        const name = jsxName(node.name)
        if (node.value?.type === 'Literal' && typeof node.value.value === 'string') {
          if (ATTRS.has(name) || (!SKIP_ATTRS.has(name) && !/^(on|data-|aria-(?!label|desc))/.test(name) && looksUi(node.value.value))) add(node.value.value, file)
          return
        }
        if (SKIP_ATTRS.has(name) || /^on[A-Z]/.test(name)) return
        break
      }
      case 'Literal':
      case 'TemplateLiteral': {
        const p = parent
        if (p?.type === 'Property' && p.key === node && !p.computed) return
        if (p?.type === 'MemberExpression' && p.computed) return
        if (p?.type === 'SwitchCase' || p?.type === 'TSEnumMember') return
        if (p?.type === 'BinaryExpression' && ['===', '!==', '==', '!='].includes(p.operator)) return
        if (p?.type === 'ExportSpecifier') return
        if (p?.type === 'CallExpression' || p?.type === 'NewExpression') {
          const c = p.callee
          const nm = c.type === 'MemberExpression' ? c.property?.name : c.name
          if (nm && SKIP_CALLS.test(nm) && p.arguments[0] === node) return
        }
        if (node.type === 'Literal' && typeof node.value !== 'string') return
        const text = node.type === 'Literal' ? node.value : templateKey(node)
        if (looksUi(text)) add(text, file)
        break
      }
    }
    for (const key of Object.keys(node)) {
      if (key === 'type' || key === 'start' || key === 'end') continue
      const v = node[key]
      if (Array.isArray(v)) v.forEach((c) => c && typeof c === 'object' && visit(c, node, ctx))
      else if (v && typeof v === 'object') visit(v, node, ctx)
    }
  }
  visit(program, null, {})
}
function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) yield* files(p)
    else if (/\.tsx?$/.test(e.name) && !SKIP_FILE.test(p)) yield p
  }
}
for (const f of files(root)) walk(f)
const list = [...out.entries()]
  .map(([k, v]) => ({ k, f: [...v].slice(0, 2).join(',') }))
  .sort((a, b) => a.k.localeCompare(b.k))
fs.writeFileSync(path.join(import.meta.dirname, 'i18n-extracted.json'), JSON.stringify(list))
console.log('extracted', list.length)
