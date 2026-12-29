export async function extractFile(file){
 if(file.size>20*1024*1024)throw Error('文档不能超过 20 MB')
 let s=''
 if(/\.pdf$/i.test(file.name)){
 const pdf=await import('./lib/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf.worker.min.mjs',import.meta.url).href
 const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
 try{
 for(let i=1;i<=doc.numPages;i++){
 const content=await (await doc.getPage(i)).getTextContent()
 s+=content.items.map(t=>t.str+(t.hasEOL?'\n':'')).join('')+'\n'
 }
 }finally{await doc.destroy()}
 }else if(/\.docx$/i.test(file.name)){
 const {unzipSync}=await import('./fflate.js')
 const xml=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.name==='word/document.xml'&&f.originalSize<30000000})['word/document.xml']
 if(!xml)throw Error('无法解析该 Word 文档')
 const doc=new DOMParser().parseFromString(new TextDecoder().decode(xml),'application/xml')
 s=[...doc.getElementsByTagNameNS('*','p')].map(node=>node.textContent).join('\n')
 }else s=await file.text()
 if(!s.trim())throw Error('没有提取到文字，扫描件请先做 OCR')
 if(s.length>200000)throw Error('单份资料最多 20 万字，请分批导入')
 return s.trim()
}
export function media(id,data){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('zm-media',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('audio')
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>{
 const db=req.result,tx=db.transaction('audio','readwrite'),store=tx.objectStore('audio')
 const op=data===null?store.delete(id):data?store.put(data,id):store.get(id)
 tx.oncomplete=()=>{resolve(op.result);db.close()}
 tx.onabort=()=>{reject(tx.error);db.close()}
 }
 })
}
export async function transcribe(file,status,signal){
 if(file.size>100*1024*1024)throw Error('请上传小于 100 MB 的录音')
 const ctx=new OfflineAudioContext(1,1,16000)
 const buffer=await ctx.decodeAudioData(await file.arrayBuffer())
 if(buffer.duration>1800)throw Error('单次转写最多 30 分钟，请拆分录音')
 const data=buffer.getChannelData(0)
 const peaks=Array.from({length:800},(_,i)=>{
 let peak=0
 for(let j=Math.floor(i*data.length/800);j<(i+1)*data.length/800;j++)peak=Math.max(peak,Math.abs(data[j]))
 return Math.min(1,Math.sqrt(peak*1.5))
 })
 signal.throwIfAborted()
 if(Math.max(...peaks)<.02)throw Error('未检测到声音，请检查录音')
 const worker=new Worker(new URL('./asr.js',import.meta.url),{type:'module'})
 try{
 const result=await new Promise((resolve,reject)=>{
 signal.onabort=()=>reject(signal.reason)
 worker.onmessage=({data:d})=>d.status?status(d.status):d.error?reject(Error(d.error)):resolve(d.result)
 worker.onerror=e=>reject(Error(e.message||'模型加载失败'))
 worker.postMessage(data)
 })
 let lines=(result.chunks||[]).filter(c=>c.text.trim()).map(c=>['发言人','受访者',c.text.trim(),c.timestamp[0]||0])
 if(!lines.length&&result.text?.trim())lines=[['发言人','受访者',result.text.trim(),0]]
 if(!lines.length)throw Error('没有识别出有效语音，请换一段清晰录音')
 return {lines,audio:{seconds:buffer.duration,peaks}}
 }finally{worker.terminate()}
}
