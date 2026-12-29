export async function extractFile(file){
 if(file.size>20*1024*1024)throw Error('文档不能超过 20 MB')
 if(!file.size)throw Error('文件为空，请先下载到手机本地')
 const name=file.name||'',type=(file.type||'').split(';')[0].toLowerCase()
 let s=''
 if(/\.pdf$/i.test(name)||type==='application/pdf'){
 if(!Promise.withResolvers)Promise.withResolvers=function(){let resolve,reject;const promise=new this((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
 const pdf=await import('./lib/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf.worker.min.mjs',import.meta.url).href
 const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
 try{
 for(let i=1;i<=doc.numPages;i++){
 const content=await (await doc.getPage(i)).getTextContent()
 s+=content.items.map(t=>t.str+(t.hasEOL?'\n':'')).join('')+'\n'
 }
 }finally{await doc.destroy()}
 }else if(/\.docx$/i.test(name)||type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'){
 const {unzipSync}=await import('./fflate.js')
 const xml=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.name==='word/document.xml'&&f.originalSize<30000000})['word/document.xml']
 if(!xml)throw Error('无法解析该 Word 文档')
 const doc=new DOMParser().parseFromString(new TextDecoder().decode(xml),'application/xml')
 s=[...doc.getElementsByTagNameNS('*','p')].map(node=>node.textContent).join('\n')
 }else if(/\.(txt|md|markdown)$/i.test(name)||type==='text/plain'||type==='text/markdown'){
 const bytes=new Uint8Array(await file.arrayBuffer())
 if(bytes[0]===0xff&&bytes[1]===0xfe)s=new TextDecoder('utf-16le').decode(bytes)
 else if(bytes[0]===0xfe&&bytes[1]===0xff)s=new TextDecoder('utf-16be').decode(bytes)
 else try{s=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{s=new TextDecoder('gb18030').decode(bytes)}
 if(s.includes('\u0000'))throw Error('无法作为文字读取，请另存为 UTF-8 文本')
 }else throw Error('请选择 TXT、MD、DOCX 或文字版 PDF。录音请在采访助手中导入。')
 if(!s.trim())throw Error('没有提取到文字，扫描件请先做 OCR')
 if(s.length>200000)throw Error('单份资料最多 20 万字，请分批导入')
 return s.trim()
}
function storeMedia(id,data){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('zm-media',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('audio')
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>{
 const db=req.result,tx=db.transaction('audio','readwrite'),store=tx.objectStore('audio')
 let op
 try{op=data===null?store.delete(id):data?store.put(data,id):store.get(id)}catch(e){db.close();reject(e);return}
 tx.oncomplete=()=>{resolve(op.result);db.close()}
 tx.onabort=()=>{reject(tx.error);db.close()}
 }
 })
}
const transient=new Map()
async function pack(file){
 return {bytes:await file.arrayBuffer(),name:file.name,type:file.type}
}
function unpack(part){
 return part.name?new File([part.bytes],part.name,{type:part.type}):new Blob([part.bytes],{type:part.type})
}
export async function media(id,data){
 if(data===null){const temp=transient.delete(id);if(temp)return;return storeMedia(id,null)}
 if(data===undefined){
 if(transient.has(id))return transient.get(id)
 const item=await storeMedia(id)
 if(!item?.packed)return item
 const original=unpack(item.original)
 return item.playback?{original,playback:unpack(item.playback)}:original
 }
 try{await storeMedia(id,data);return true}catch(e){
 // Some WebKit builds reject Blob/File values in IndexedDB, including iCloud imports.
 try{
 if(e.name==='QuotaExceededError')throw e
 const packed={packed:true,original:await pack(data.original||data)}
 if(data.playback)packed.playback=await pack(data.playback)
 await storeMedia(id,packed)
 return true
 }catch{
 transient.set(id,data)
 return false
 }
 }
}
function decodeCompat(file,signal){
 return new Promise((resolve,reject)=>{
 const worker=new Worker(new URL('./lib/audio/convert.js',import.meta.url),{type:'module'})
 const timer=setTimeout(()=>finish(reject,Error('录音解码超时，请先拆分录音。')),120000)
 const finish=(fn,value)=>{clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn(value)}
 const abort=()=>finish(reject,new DOMException('已取消','AbortError'))
 if(signal.aborted)return abort()
 signal.addEventListener('abort',abort,{once:true})
 worker.onmessage=({data})=>data.error?finish(reject,Error('录音解码失败。'+data.error)):finish(resolve,data.pcm)
 worker.onerror=()=>finish(reject,Error('兼容解码器不可用，请更新浏览器或切换到系统浏览器。'))
 worker.postMessage(file)
 })
}
function wav(pcm){
 const data=new DataView(new ArrayBuffer(44+pcm.length*2))
 const str=(at,s)=>{for(let i=0;i<s.length;i++)data.setUint8(at+i,s.charCodeAt(i))}
 str(0,'RIFF');data.setUint32(4,36+pcm.length*2,true);str(8,'WAVEfmt ')
 data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true)
 data.setUint32(24,16000,true);data.setUint32(28,32000,true);data.setUint16(32,2,true);data.setUint16(34,16,true)
 str(36,'data');data.setUint32(40,pcm.length*2,true)
 for(let i=0;i<pcm.length;i++)data.setInt16(44+2*i,Math.max(-1,Math.min(1,pcm[i]))*32767,true)
 return new Blob([data],{type:'audio/wav'})
}
// Reopening a preview should not compile a second copy of ONNX Runtime.
 // Only the model is kept warm. Cancellation and idle expiry stop the worker.
let recognizer,expiry,cancelRecognition
export function releaseSpeech(){
 clearTimeout(expiry)
 const active=recognizer
 recognizer=null
 active?.terminate()
 cancelRecognition?.()
 cancelRecognition=null
}
export async function transcribe(file,status,signal){
 if(file.size>100*1024*1024)throw Error('请上传小于 100 MB 的录音')
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext
 let data,playback
 if(Offline){
 try{
 const ctx=new Offline(1,1,16000)
 const buffer=await ctx.decodeAudioData(await file.arrayBuffer())
 data=buffer.getChannelData(0)
 if(buffer.numberOfChannels>1){
 // Phone and stereo interviews can put one speaker on each channel.
 // Mix both, except for near-inverted copies where averaging erases speech.
 const right=buffer.getChannelData(1)
 let sum=0,energy=0
 for(let i=0;i<data.length;i+=4){
 sum+=(data[i]+right[i])**2
 energy+=data[i]**2+right[i]**2
 }
 if(sum>energy*.08)for(let i=0;i<data.length;i++)data[i]=(data[i]+right[i])*.5
 }
 }catch{}
 }
 if(!data?.length){
 status('正在使用兼容模式读取录音…')
 data=await decodeCompat(file,signal)
 playback=wav(data)
 }
 const duration=data.length/16000
 if(duration>1800)throw Error('单次转写最多 30 分钟，请拆分录音')
 const peaks=Array.from({length:800},(_,i)=>{
 let peak=0
 for(let j=Math.floor(i*data.length/800);j<(i+1)*data.length/800;j++)peak=Math.max(peak,Math.abs(data[j]))
 return Math.min(1,Math.sqrt(peak*1.5))
 })
 if(signal.aborted)throw new DOMException('已取消','AbortError')
 if(Math.max(...peaks)<.02)throw Error('未检测到声音，请检查录音')
 clearTimeout(expiry)
 if(cancelRecognition)releaseSpeech()
 const worker=recognizer??=new Worker(new URL('./asr.js?v=6',import.meta.url),{type:'module'})
 let reusable=false
 try{
 const result=await new Promise((resolve,reject)=>{
 cancelRecognition=()=>reject(new DOMException('已取消','AbortError'))
 signal.onabort=cancelRecognition
 worker.onmessage=({data:d})=>d.status?status(d.status,d.fraction):d.error?reject(Error(d.error)):resolve(d.result)
 worker.onerror=e=>reject(Error(e.message||'模型加载失败'))
 worker.postMessage(data,[data.buffer])
 })
 reusable=result.engine==='Paraformer 中文'
 const lines=result.chunks.map(c=>['发言人','待标注',c.text,c.timestamp[0]])
 const recognition={engine:result.engine,missed:result.missed,uncertain:result.uncertain}
 return {lines,audio:{seconds:duration,peaks,recognition},playback}
 }finally{
 signal.onabort=null
 worker.onmessage=worker.onerror=null
 if(recognizer===worker){
 cancelRecognition=null
 if(reusable)expiry=setTimeout(releaseSpeech,45000)
 else releaseSpeech()
 }
 }
}
