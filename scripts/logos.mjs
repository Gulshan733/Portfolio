// Collects the logos the site uses into one small file. Simple Icons (CC0) and Lobe Icons (MIT).
import * as si from 'simple-icons'
import fs from 'fs'
const by = Object.fromEntries(Object.values(si.default ?? si).filter((i) => i?.slug).map((i) => [i.slug, i.path]))
const from = { java: 'openjdk', spring: 'springboot', python: 'python', fastapi: 'fastapi', django: 'django', react: 'react', typescript: 'typescript', javascript: 'javascript', tailwind: 'tailwindcss', three: 'threedotjs', node: 'nodedotjs', android: 'android', apple: 'apple', windows: 'windows', aws: 'amazonaws', azure: 'microsoftazure', docker: 'docker', kubernetes: 'kubernetes', terraform: 'terraform', github: 'github', kafka: 'apachekafka', postgres: 'postgresql', mysql: 'mysql', mongo: 'mongodb', redis: 'redis', openai: 'openai' }
const out = {}
for (const [k, s] of Object.entries(from)) out[k] = by[s]
for (const k of ['langchain', 'claude', 'huggingface', 'mcp', 'n8n']) {
  const svg = fs.readFileSync(`node_modules/@lobehub/icons-static-svg/icons/${k}.svg`, 'utf8')
  out[k] = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ')
}
for (const k in out) if (!out[k]) throw k
fs.writeFileSync('src/logos.json', JSON.stringify(out))
console.log(Object.keys(out).length, fs.statSync('src/logos.json').size)
