"""Builds public/data/words.bin + words.json (small word-vector table) and src/data/space.json (fact vectors + 3D positions).
Vectors: spaCy en_core_web_md (MIT). Reduced to 48 dimensions, stored as int8."""
import json, re, subprocess, sys, struct, io
import numpy as np, msgpack
from wordfreq import top_n_list, zipf_frequency
V = sys.argv[1]
raw = open(f'{V}/vectors','rb').read()
vec = np.load(io.BytesIO(raw)).astype('f4')
k2r = msgpack.unpackb(open(f'{V}/key2row','rb').read(), strict_map_key=False)
if not isinstance(k2r, dict): k2r = dict(k2r)
def h(w):
    # MurmurHash64A, seed 1: the string hash spaCy keys its vectors by
    d=w.encode(); m=0xc6a4a7935bd1e995; F=0xffffffffffffffff; n=len(d); x=1^(n*m&F)
    for i in range(0,n//8*8,8):
        k=int.from_bytes(d[i:i+8],'little')*m&F; k^=k>>47; k=k*m&F; x=(x^k)*m&F
    t=d[n//8*8:]
    if t: x=(x^int.from_bytes(t,'little'))*m&F
    x^=x>>47; x=x*m&F; return x^(x>>47)
def get(w):
    r = k2r.get(h(w)); 
    if r is None or r < 0: return None
    v = vec[r]; n = np.linalg.norm(v)
    return v/n if n else None
facts = json.loads(subprocess.check_output(['node','-e',"import('./src/data/facts.js').then(m=>console.log(JSON.stringify(m.facts)))"]))
# product and domain words the general vectors get wrong or do not know
SENSE = {
 'rag':'retrieval search documents database ai','kafka':'streaming messaging queue data events','fednow':'payments bank instant transfer',
 'mcp':'protocol ai tools server','llm':'ai language model','llms':'ai language model','langgraph':'ai agent framework','langsmith':'ai debugging framework',
 'langchain':'ai agent framework','bedrock':'amazon ai cloud model','chromadb':'vector database','chatbot':'ai chat assistant','chatbots':'ai chat assistant','agentic':'ai agent autonomous','agent':'ai assistant automated software',
 'agents':'ai assistants automated software','spring':'java framework','springboot':'java framework','boot':'java framework','fiserv':'banking software vendor',
 'erp':'enterprise business software inventory','crm':'customer business software','ios':'iphone apple mobile app','ofx':'financial data exchange format',
 'terraform':'infrastructure cloud automation','kubernetes':'containers cloud infrastructure','docker':'containers infrastructure deployment','fastapi':'python web framework',
 'react':'javascript web framework','tailwind':'css web design','vite':'javascript web tool','typescript':'javascript programming','mqtt':'messaging protocol devices',
 'medhly':'ai meeting assistant','switchlink':'smart home lighting panels','biotradx':'biomass trading platform','knorbay':'beauty makeup marketplace','tyfone':'digital banking company',
 'cdac':'computer education diploma institute','saml':'authentication login security','oauth2':'authentication login security','sso':'authentication login security',
 'gulshan':'developer engineer','lulla':'developer engineer','postgresql':'database sql','mongodb':'database','dynamodb':'amazon database','redis':'database cache',
 'aws':'amazon cloud','lambda':'amazon cloud serverless','embeddings':'vector semantic search','pii':'personal private data','iot':'smart devices sensors',
 'webgl':'3d graphics browser','frontend':'web design interface','backend':'server software database','fintech':'financial technology banking','devops':'infrastructure deployment automation','bangalore':'city india','bengaluru':'city india'}
tok = lambda s: re.findall(r"[a-z0-9]+", s.lower().replace('’',"'").replace("'s",''))
words = list(dict.fromkeys([w for w in top_n_list('en', 7000) if re.fullmatch(r'[a-z0-9]+', w)] + [w for f in facts for w in tok(f['t']+' '+f['k'])] + list(SENSE)))
table = {}
for w in words:
    v = sum((get(x) for x in SENSE[w].split() if get(x) is not None), np.zeros(300)) if w in SENSE else get(w)
    if v is not None and np.linalg.norm(v): table[w] = v/np.linalg.norm(v)
names = list(table); M = np.array([table[w] for w in names], 'f4')
mean = M.mean(0); C = M - mean
_,_,Vt = np.linalg.svd(C[:6000], full_matrices=False)
R = C @ Vt[2:50].T                       # drop the two dominant "frequency" directions, keep 48
R /= np.linalg.norm(R, axis=1, keepdims=True)
Q = np.clip(np.round(R*127),-127,127).astype('i1')
idf = [round(float(np.clip((7.6 - zipf_frequency(w,'en'))/5, .05, 1.2)),2) for w in names]
open('public/data/words.bin','wb').write(Q.tobytes())
json.dump({'d':48,'w':' '.join(names),'f':idf}, open('public/data/words.json','w'), separators=(',',':'))
ix = {w:i for i,w in enumerate(names)}
def embed(ts):
    s = np.zeros(48)
    for t in ts:
        if t in ix: s += idf[ix[t]] * Q[ix[t]]/127
    return s/(np.linalg.norm(s) or 1)
F = np.array([embed(tok(f['t']) + tok(f['k'])*2) for f in facts])
U,S,_ = np.linalg.svd(F-F.mean(0), full_matrices=False); P = U[:,:3]*S[:3]; P /= np.abs(P).max(0)
# relax overlaps so spheres never touch, keep neighbourhoods
X = P*np.array([7.5,3.6,5.0])
for _ in range(300):
    for i in range(len(X)):
        d = X[i]-X; r = np.linalg.norm(d,axis=1); m = (r<2.0)&(r>0)
        X[i] += (d[m]/r[m,None]*(2.0-r[m,None])).sum(0)*.12
        c = np.linalg.norm(X[i]*np.array([1,1.2,1])); 
        if c<2.2: X[i] *= 1.04
json.dump({'v':[[round(float(x),3) for x in r] for r in F],'p':[[round(float(x),2) for x in r] for r in X]}, open('src/data/space.json','w'), separators=(',',':'))
print(len(names),'words', Q.nbytes//1024,'KB'); print('range', X.min(0), X.max(0))
