import fs from 'fs'
import { search, use } from '../src/lib/search.js'
use(JSON.parse(fs.readFileSync('public/data/words.json')), new Int8Array(fs.readFileSync('public/data/words.bin').buffer.slice(0)))
const qs = process.argv.slice(2).length ? process.argv.slice(2) : ['Can you build an iPhone app?','do you know java','how fast are your payments','have you caught thieves','what was your last job','where do you live','can you make software for my shop','which databases do you use','is customer data safe with your AI?','how do I hire you','what did you study','have you worked with chatbots','do you do cloud','who are you','what is your favourite pizza','capital of France','how old are you','are you married','what is your salary','tell me about medhly','did you save anyone money','ERP','rag']
for (const q of qs) { const r = search(q); console.log((r.sure?'  ':'✗ ')+q.padEnd(38), r.sure ? r.hits.map(h=>h.fact.id+' '+h.score.toFixed(2)).join(', ') : 'refused') }
