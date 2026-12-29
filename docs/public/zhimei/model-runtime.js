import {modelParts} from './model-parts.js'
const {hash,size,step,sums}=modelParts
const cacheName='zhimei-qwen-'+hash.slice(0,16)
const origins=[
 'https://modelscope.cn/models/unsloth/Qwen3-0.6B-GGUF/resolve/master/Qwen3-0.6B-Q4_K_M.gguf',
 'https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf'
]
const fileURL=new URL('./qwen.gguf',import.meta.url)
const cacheKey=i=>new URL('./_qwen/'+hash.slice(0,16)+'/'+i,import.meta.url).href
const localhost=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const abort=signal=>{if(signal.aborted)throw new DOMException('已取消','AbortError')}
let model,loading=false,idle
const ignore=()=>{}
const MB=1e6
async function offlineFile(){
 if(!localhost)return false
 try{
 const res=await fetch(fileURL,{method:'HEAD',cache:'no-store'})
 return res.ok&&Number(res.headers.get('content-length'))===size
 }catch{return false}
}
async function getCache(){try{return await caches.open(cacheName)}catch{return null}}
export async function status(){
 if(model?.isModelLoaded())return 'ready'
 if(await offlineFile())return 'bundled'
 const cache=await getCache()
 if(cache)try{
 const keys=new Set((await cache.keys()).map(x=>x.url))
 if(sums.every((_,i)=>keys.has(cacheKey(i))))return 'cached'
 if(keys.size)return 'partial'
 }catch{}
 return 'missing'
}
export async function release(){
 clearTimeout(idle)
 const m=model;model=undefined
 if(m)await m.exit().catch(ignore)
}
export async function clearModel(){
 await release()
 if('caches' in globalThis)await caches.delete(cacheName)
}
async function valid(blob,i){
 if(!blob||blob.size!==Math.min(step,size-i*step))return false
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===sums[i]
}
async function part(url,i,signal){
 const a=i*step,b=Math.min(a+step,size)-1
 const ctrl=new AbortController(),cancel=()=>ctrl.abort()
 const timer=setTimeout(cancel,75000)
 signal.addEventListener('abort',cancel,{once:true})
 try{
 const res=await fetch(url,{headers:{Range:'bytes='+a+'-'+b},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal})
 if(res.status!==206){await res.body?.cancel();throw Error('节点不支持分段下载')}
 const blob=await res.blob()
 if(!await valid(blob,i))throw Error('模型分片校验失败')
 return blob
 }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
}
async function weights(signal,report,allowDownload){
 const cache=await getCache(),bundled=await offlineFile()
 const parts=Array(sums.length)
 let next=0,loaded=0,source=0,error,cacheOK=!!cache
 const work=async()=>{
 while(next<parts.length&&!error){
 const i=next++
 abort(signal)
 const key=cacheKey(i)
 let blob
 if(cache)try{blob=await (await cache.match(key))?.blob()}catch{}
 if(!(await valid(blob,i))){
 if(!bundled&&!allowDownload)throw Error('本机模型缓存不完整，请在模型设置中重新下载。')
 const urls=bundled?[fileURL.href]:[origins[source],origins[source],origins[1-source]]
 for(const url of urls){
 abort(signal)
 try{
 blob=await part(url,i,signal)
 if(!bundled)source=origins.indexOf(url)
 break
 }catch{abort(signal);blob=null}
 }
 if(!blob)throw Error('模型下载中断或校验未通过，已缓存的分片会保留。请切换网络后重试。')
 if(cacheOK&&!bundled)try{await cache.put(key,new Response(blob))}catch{cacheOK=false}
 }
 parts[i]=blob;loaded+=blob.size
 report({text:(bundled?'读取离线模型':'加载并校验模型')+' · '+(loaded/MB).toFixed(1)+' / '+Math.ceil(size/MB)+' MB',fraction:loaded/size})
 }
 }
 report({text:'正在准备本机千问模型…',fraction:0})
 await Promise.all([0,1,2].map(()=>work().catch(e=>{error=e})))
 if(error)throw error
 abort(signal)
 return new Blob(parts)
}
function scheduleRelease(){
 clearTimeout(idle)
 idle=setTimeout(()=>release(),navigator.maxTouchPoints>0?90000:300000)
}
export async function prepare(signal,report=ignore,allowDownload=false){
 if(loading)throw Error('模型正在启动，请稍候')
 if(model?.isModelLoaded()){scheduleRelease();return}
 loading=true
 let llm
 try{
 const {Wllama,CacheManager}=await import('./lib/wllama.js')
 // We pass verified Blobs directly. The engine should not require OPFS or write
 // a second 397 MB copy just to accept an in-memory model on Safari.
 const cacheManager=new CacheManager([{
 isSupported:()=>true,read:async()=>null,getSize:async()=>-1,list:async()=>[],delete:async()=>{},
 write:async()=>{throw Error('请通过模型设置下载千问。')}
 }])
 function createEngine(){
 const engine=new Wllama({default:new URL('./lib/wllama.wasm',import.meta.url).href},{cacheManager,suppressNativeLog:true,logger:{debug:ignore,log:ignore,warn:ignore,error:ignore}})
 engine.setCompat({wasm:new URL('./lib/wllama-compat.wasm',import.meta.url).href})
 return engine
 }
 const file=await weights(signal,report,allowDownload)
 abort(signal)
 report({text:'正在启动千问 3，首次运行可能需要一些时间…',fraction:1})
 llm=createEngine()
 const opts={n_ctx:4096,n_batch:256,n_ubatch:128,n_gpu_layers:0,n_threads:1,n_parallel:1,warmup:false,reasoning:false,default_template_kwargs:{enable_thinking:false}}
 let gpu=false
 if(navigator.gpu&&navigator.maxTouchPoints===0){
 try{
 const adapter=await navigator.gpu.requestAdapter()
 gpu=!!adapter&&!adapter.isFallbackAdapter&&!adapter.info?.isFallbackAdapter
 }catch{}
 }
 if(gpu){
 try{await llm.loadModel([file],{...opts,n_gpu_layers:99})}
 catch{
 await llm.exit().catch(ignore)
 abort(signal)
 llm=createEngine()
 await llm.loadModel([file],opts)
 }
 }else await llm.loadModel([file],opts)
 abort(signal)
 model=llm;scheduleRelease()
 }catch(e){
 if(llm)await llm.exit().catch(ignore)
 abort(signal)
 if(llm)throw Error('本机模型启动失败。请释放设备内存或更换浏览器，也可选免费云端。'+String(e.message).slice(0,120))
 throw e
 }finally{loading=false}
}
export async function complete(messages,{signal,report=ignore,tokens=400,schema,temperature=.1,allowDownload=false}){
 await prepare(signal,report,allowDownload)
 abort(signal)
 clearTimeout(idle)
 report({text:'千问 3 正在阅读素材…'})
 let output='',reason,prev=0
 try{
 await model.createChatCompletion({
 messages,cache_prompt:true,stream:true,max_tokens:tokens,temperature,seed:12,top_p:.86,penalty_repeat:1.06,
 chat_template_kwargs:{enable_thinking:false},
 ...(schema?{response_format:{type:'json_schema',json_schema:{name:'result',strict:true,schema}}}:{}),
 abortSignal:signal,
 onData:chunk=>{
 const choice=chunk.choices?.[0]
 if(!choice)return
 if(choice.finish_reason)reason=choice.finish_reason
 output+=choice.delta?.content||''
 if(output&&performance.now()-prev>130){
 report({text:'千问 3 正在生成 · '+output.length+' 字',preview:schema?'':output})
 prev=performance.now()
 }
 }
 })
 abort(signal)
 const content=output.replace(/<think>[\s\S]*?<\/think>/gi,'').trim()
 if(!content)throw Error('千问没有返回正文，请换一段清晰的文字重试。')
 if(reason==='length')throw Error('生成内容过长，请缩短素材后重试。')
 return content
 }finally{scheduleRelease()}
}
