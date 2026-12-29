// Public mirrors supply static model/runtime bytes only. All resources are
// bounded in size and pinned to the copies shipped in the offline application.
const scope='https://modelscope.cn/models/Xenova/'
const runtime=['lib/ort-wasm-simd-threaded.jsep.wasm',21596019,'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39','https://registry.npmmirror.com/onnxruntime-web/1.22.0-dev.20250409-89f8206ba4/files/dist/ort-wasm-simd-threaded.jsep.wasm']
const whisper=scope+'whisper-tiny/resolve/master/'
const chinese=['models/paraformer-zh/model_quant.onnx',81817195,'246cf7551f0cd8f1a320a02ea5f145c8df2c433703f55cd6a67f4006cfe87c9f','https://modelscope.cn/models/crazyant/speech_paraformer_asr_nat-zh-cn-16k-common-vocab8358-onnx/resolve/master/model_quant.onnx']
const groups={
 'paraformer-zh':[chinese],
 'whisper-tiny':[
 ['models/whisper-tiny/onnx/decoder_model_merged_quantized.onnx',30727765,'6c0c125986b007d2e3734bec84c18bda0152071b90b87fadac6d7764499927a0',whisper+'onnx/decoder_model_merged_quantized.onnx'],
 ['models/whisper-tiny/onnx/encoder_model_quantized.onnx',10124910,'fd9d995b9dcb0520f0dbf6cf68651af639fc385f594d9d876e69ca2802dc438e',whisper+'onnx/encoder_model_quantized.onnx'],
 ['models/whisper-tiny/tokenizer.json',2480466,'27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',whisper+'tokenizer.json']
 ],
 bge:[['models/bge/onnx/model_quantized.onnx',24010842,'15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc',scope+'bge-small-zh-v1.5/resolve/master/onnx/model_quantized.onnx']]
}
const here=name=>new URL('./'+name,import.meta.url).href
const publicSite=['lllidan.cc','www.lllidan.cc'].includes(location.hostname)
async function verified(res,size,sha,step){
 if(!res?.ok)throw Error('下载未完成')
 let data
 if(res.body?.getReader){
 data=new Uint8Array(size)
 const reader=res.body.getReader()
 let offset=0
 for(;;){
 const {done,value}=await reader.read()
 if(done)break
 if(offset+value.length>size){await reader.cancel();throw Error('资源大小不匹配')}
 data.set(value,offset);offset+=value.byteLength
 step(offset)
 }
 if(offset!==size)throw Error('文件不完整')
 }else data=new Uint8Array(await res.arrayBuffer())
 if(data.byteLength!==size)throw Error('文件不完整')
 const digest=await crypto.subtle.digest('SHA-256',data)
 if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==sha)throw Error('文件校验失败')
 return data
}
async function acquire(spec,cache,update){
 const [name,size,sha,mirror]=spec
 const key=here(name)
 const report=n=>update(name,n)
 if(cache)try{
 const res=await cache.match(key)
 if(res)return await verified(res,size,sha,report)
 }catch{try{await cache.delete(key)}catch{}}
 const sources=publicSite?[mirror,key]:[key]
 for(const url of sources){
 const ctrl=new AbortController()
 let timeout
 const restart=()=>{
 clearTimeout(timeout)
 timeout=setTimeout(()=>ctrl.abort(),url===key?65000:14000)
 }
 restart()
 try{
 update(name,0,url===key&&publicSite)
 const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal})
 const bytes=await verified(res,size,sha,n=>{restart();report(n)})
 clearTimeout(timeout)
 if(cache)try{await cache.put(key,new Response(bytes,{headers:{'Content-Length':String(size)}}))}catch{}
 return bytes
 }catch{}finally{clearTimeout(timeout)}
 }
 throw Error('模型文件未能完整加载，请检查网络后重试。已校验的文件可在下次复用。')
}
async function loadFiles(wasm,group,status){
 wasm.wasmPaths=here('lib/')
 wasm.numThreads=1
 wasm.proxy=false
 const files=[runtime,...groups[group]]
 const loaded=new Map(),assets=new Map()
 const size=files.reduce((sum,f)=>sum+f[1],0)
 let last=-Infinity,fallback=false,cache
 const update=(name,count,site)=>{
 fallback||=site===true
 loaded.set(name,count)
 const now=performance.now()
 if(now-last<160)return
 const bytes=[...loaded.values()].reduce((a,b)=>a+b,0)
 status((fallback?'已切换到本站下载':'加载并校验本机模型')+' · '+(bytes/1e6).toFixed(1)+' / '+Math.ceil(size/1e6)+' MB',bytes/size)
 last=now
 }
 try{cache=await caches.open('transformers-cache')}catch{}
 await Promise.all(files.map(async spec=>{
 const bytes=await acquire(spec,cache,update)
 if(spec===runtime)wasm.wasmBinary=bytes
 else assets.set(here(spec[0]),bytes)
 }))
 status('文件校验完成，正在启动模型…',1)
 return {assets,cache}
}
export async function prepareMandarin(ort,status){
 if(!globalThis.crypto?.subtle)throw Error('浏览器不支持校验')
 const [{assets},config]=await Promise.all([
 loadFiles(ort.env.wasm,'paraformer-zh',status),
 fetch(here('models/paraformer-zh/features.json')).then(r=>r.json())
 ])
 if(config.cmvn?.length!==2||config.cmvn.some(v=>v.length!==560)||config.tokens?.length!==8359)throw Error('词表不完整')
 return {model:assets.get(here(chinese[0])),config}
}
export async function prepareAssets(env,group,status=()=>{}){
 env.allowLocalModels=true
 env.allowRemoteModels=false
 env.localModelPath=here('models/')
 const wasm=env.backends.onnx.wasm
 wasm.wasmPaths=here('lib/')
 wasm.numThreads=1
 wasm.proxy=false
 if(!globalThis.crypto?.subtle){
 if(publicSite)throw Error('请使用 HTTPS 和支持文件校验的浏览器。')
 return ()=>{}
 }
 const {assets,cache}=await loadFiles(wasm,group,status)
 env.useCustomCache=true
 env.customCache={
 async match(key){
 const name=typeof key==='string'?key:key.url
 const data=assets.get(name)
 if(data)return new Response(data,{headers:{'Content-Length':String(data.byteLength)}})
 try{return await cache?.match(key)}catch{}
 },
 async put(key,value){try{await cache?.put(key,value)}catch{}}
 }
 return ()=>{assets.clear();delete wasm.wasmBinary}
}
