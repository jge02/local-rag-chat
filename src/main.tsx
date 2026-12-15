import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {motion} from 'motion/react'
import {marked} from 'marked'
import DOMPurify from 'dompurify'
import './style.css'

type Doc={id:string,name:string,state:string,reason:string}
type Turn={q:string,a:string,refs:{source:string,page:number,text:string}[]}
type Chat={id:string,title:string}
const headers={'X-Local-Chat':'1'}
async function api(path:string,method='GET',body?:FormData){
 const r=await fetch('/api/'+path,{method,body,headers})
 if(!r.ok) throw Error((await r.json()).detail || '请求失败')
 return r.json()
}
function App(){
 const [docs,D]=useState<Doc[]>([]), [chats,C]=useState<Chat[]>([]), [turns,T]=useState<Turn[]>([])
 const [selected,S]=useState<string[]>([]), [cid,I]=useState(''), [q,Q]=useState('')
 const [busy,B]=useState(false), [panel,P]=useState(false), [drag,G]=useState(false)
 const [notice,N]=useState(''), [config,K]=useState(''), [sending,U]=useState<string[]>([])
 const picker=useRef<HTMLInputElement>(null), end=useRef<HTMLDivElement>(null)
 const ready=docs.filter(d=>d.state==='完成')
 const report=(e:Error)=>N(e.message)
 async function refresh(){
  const r=await api('files')
  D(r.files)
  K([!r.chat&&'聊天',!r.embedding&&'向量'].filter(Boolean).join('和'))
 }
 const list=()=>api('chats').then(C)
 useEffect(()=>{
  list().catch(report)
  const poll=()=>refresh().catch(()=>N('无法连接本地服务'))
  poll()
  const timer=setInterval(poll,1600)
  return ()=>clearInterval(timer)
 },[])
 useEffect(()=>end.current?.scrollIntoView({block:'end'}),[turns])
 async function upload(files:FileList|null){
  if(!files?.length)return
  P(true)
  const errors=[]
  for(const file of Array.from(files)){
   U(prev=>[...prev,file.name])
   try{
    const form=new FormData()
    form.append('file',file)
    await api('files','POST',form)
    await refresh()
   }catch(e){errors.push(file.name+' · '+(e as Error).message)}
   finally{U(prev=>prev.filter(n=>n!==file.name))}
  }
  N(errors.join(' / '))
 }
 async function open(id=''){
  if(busy)return
  T(id?await api('chats/'+id):[])
  I(id); Q(''); P(false); N('')
 }
 async function send(){
  if(!q.trim()||busy)return
  B(true); N('')
  const turn:Turn={q:q.trim(),a:'',refs:[]}
  const show=()=>T([...turns,{...turn}])
  show(); Q('')
  try{
   const id=cid||(await api('chats','POST')).id
   I(id)
   const r=await fetch('/api/chats/'+id,{method:'POST',headers:{...headers,'Content-Type':'application/json'},
    body:JSON.stringify({question:turn.q,ids:selected.length?selected:null})})
   if(!r.ok||!r.body)throw Error('请检查问题长度或重新打开会话')
   const reader=r.body.pipeThrough(new TextDecoderStream()).getReader()
   let buf='',finished=false
   while(true){
    const packet=await reader.read()
    if(packet.done)break
    buf+=packet.value
    const frames=buf.split('\n\n')
    buf=frames.pop()!
    for(const frame of frames){
     const [kind,data]=JSON.parse(frame.slice(6))
     if(kind==='error')throw Error(data)
     if(kind==='refs')turn.refs=data
     if(kind==='token')turn.a+=data
     if(kind==='done')finished=true
     show()
    }
   }
   if(!finished)throw Error('连接中断，请重试')
  }catch(e){T(turns);Q(turn.q);report(e as Error)}
  finally{B(false);list().catch(report)}
 }
 const choose=()=>picker.current?.click()
 return <div className="flex h-dvh" onDragOver={e=>{e.preventDefault();G(true)}} onDrop={e=>{e.preventDefault();G(false);upload(e.dataTransfer.files)}}>
 <input hidden ref={picker} type="file" multiple accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" onChange={e=>{upload(e.target.files);e.target.value=''}}/>
 {drag&&<div className="veil" onDragLeave={()=>G(false)}>松开文件，导入知识库</div>}
 <aside>
 <h2><i>✳</i> 拾页</h2>
 <button className="primary" disabled={busy} onClick={()=>open()}>＋　新对话</button>
 <button className="nav" onClick={()=>P(true)}>▤　知识库 <small>{ready.length}</small></button>
 <label>最近对话</label>
 <div className="history">{chats.map(c=><div key={c.id} className={cid===c.id?'active row':'row'}>
 <button disabled={busy} className="truncate flex-1 text-left" onClick={()=>open(c.id).catch(report)}>{c.title}</button>
 <button disabled={busy} aria-label="删除对话" onClick={async()=>{if(confirm('删除此对话？'))try{await api('chats/'+c.id,'DELETE');if(cid===c.id)await open();await list()}catch(e){report(e as Error)}}}>×</button></div>)}</div>
 <footer>●　个人工作区</footer>
 </aside>
 <main className="flex flex-col flex-1 min-w-0">
 <header><button className="md:hidden" onClick={()=>P(true)}>☰　</button>{chats.find(c=>c.id===cid)?.title||'文档问答'}
 <button className="ml-auto" onClick={()=>P(true)}>知识库 · {ready.length}</button></header>
 <section className="overflow-auto flex-1">
 {!turns.length?<motion.div className="hero" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}}>
 <svg width="120" height="102" viewBox="0 0 120 102" aria-hidden="true">
 <g stroke="#186555" strokeWidth="2" strokeLinejoin="round"><rect x="26" y="16" width="54" height="70" rx="8" fill="#a2dbc1" transform="rotate(-14 53 51)"/>
 <rect x="42" y="15" width="54" height="70" rx="8" fill="#fffdf6" transform="rotate(9 69 50)"/>
 <path d="M57 34l27 4M55 44l22 3M54 54l15 2" strokeLinecap="round"/>
 <path fill="#ffd183" d="M87 54Q89 72 106 73Q89 76 87 93Q84 77 68 73Q84 71 87 54Z"/></g></svg>
 <h1>{ready.length?'想从资料里了解什么？':'从一份文档开始'}</h1>
 <p>{ready.length?'选择资料范围，回答会附上原文出处。':'上传资料后，就能提问、总结和查找原文。'}</p>
 <button className="drop" onClick={choose}><b>↑　选择文件或拖到这里</b><span>PDF · DOCX · TXT · PNG · JPG　每份 ≤ 50 MB</span></button>
 </motion.div>:<div className="thread">{turns.map((t,i)=><article key={i}>
 <div className="question">{t.q}</div><b>✳　拾页</b>
 <div className="answer" dangerouslySetInnerHTML={{__html:DOMPurify.sanitize(marked.parse(t.a||'正在检索资料…',{async:false}),{FORBID_TAGS:['img','style','video','audio','form'],FORBID_ATTR:['style']})}}/>
 {!!t.refs.length&&<details><summary>参考片段 · {t.refs.length}</summary>{t.refs.map((r,j)=><blockquote key={j}><b>[{j+1}] {r.source} {r.page?'· 第 '+r.page+' 页':''}</b><p>{r.text}</p></blockquote>)}</details>}
 </article>)}</div>}<div ref={end}/></section>
 <div className="compose">
 {config&&<p className="hint">请在 .env 配置{config}模型，保存后重启服务。</p>}
 <div className="box"><textarea maxLength={8000} disabled={busy} value={q} placeholder="向你的文档提问…" onChange={e=>Q(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}/>
 <div className="flex items-center gap-3"><button onClick={choose} aria-label="上传文件">＋</button><button onClick={()=>P(true)}>{selected.length?'已选 '+selected.length+' 份':'全部资料'} ﹀</button>
 <button className="go ml-auto" aria-label="发送" disabled={busy||!q.trim()} onClick={send}>{busy?'…':'↑'}</button></div></div>
 <small>回答由 AI 生成，请核对引用原文</small></div>
 </main>
 {panel&&<div className="shade" onClick={()=>P(false)}><motion.div className="panel" initial={{x:80}} animate={{x:0}} onClick={e=>e.stopPropagation()}>
 <h2>知识库<button className="ml-auto" onClick={()=>P(false)}>×</button></h2>
 <button className="primary" onClick={choose}>＋　导入文件</button>
 <p>勾选文件限定问答范围，留空使用全部已完成资料。</p>
 {sending.map(n=><p key={n} className="loading">{n} · 上传中</p>)}
 {docs.map(d=><motion.div layout key={d.id} className="file" initial={{opacity:0,y:6}} animate={{opacity:1,y:0}}>
 <input type="checkbox" aria-label={d.name} disabled={d.state!=='完成'} checked={selected.includes(d.id)} onChange={e=>S(e.target.checked?[...selected,d.id]:selected.filter(x=>x!==d.id))}/>
 <div className="flex-1 min-w-0">{d.name}<div className={d.state==='完成'?'ok':d.state==='失败'?'fail':'loading'}>{d.state} {d.reason}</div></div>
 {d.state==='失败'&&<button onClick={()=>api('files/'+d.id,'POST').then(refresh).catch(report)}>重试</button>}
 {['完成','失败'].includes(d.state)&&<button aria-label="删除文件" onClick={async()=>{if(confirm('删除原文件和向量？历史对话仍保留。'))try{await api('files/'+d.id,'DELETE');S(selected.filter(x=>x!==d.id));await refresh()}catch(e){report(e as Error)}}}>×</button>}
 </motion.div>)}
 <button className="nav" onClick={()=>{S([]);P(false)}}>使用全部资料</button>
 <div className="md:hidden"><button onClick={()=>open()}>＋ 新对话</button>{chats.map(c=><button key={c.id} className="nav" onClick={()=>open(c.id).catch(report)}>{c.title}</button>)}</div>
 </motion.div></div>}
 {notice&&<button className="toast" role="alert" onClick={()=>N('')}>{notice}　×</button>}
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
