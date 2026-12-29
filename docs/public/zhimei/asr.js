import {prepareAssets,prepareMandarin} from './inference-assets.js?v=5'
import {decodePCM} from './mandarin.js?v=5'
import {speechSpans,preparePCM} from './speech-segments.js?v=5'
import {foldLoops,readablePhrase} from './transcript.js?v=6'
const notify=(status,fraction)=>self.postMessage({status,fraction})
const rate=16000
async function openChinese(){
 const ort=await import('./lib/ort.min.mjs')
 const {model,config}=await prepareMandarin(ort,notify)
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm'],executionMode:'sequential',graphOptimizationLevel:'all',enableCpuMemArena:false,enableMemPattern:false,logSeverityLevel:3})
 delete ort.env.wasm.wasmBinary
 return {name:'Paraformer 中文',run:data=>decodePCM(ort,session,config,data),close:()=>session.release()}
}
async function openBackup(){
 notify('正在启用兼容识别模式…')
 const {pipeline,env}=await import('./lib/transformers.min.js')
 const release=await prepareAssets(env,'whisper-tiny',notify)
 const asr=await pipeline('automatic-speech-recognition','whisper-tiny',{device:'wasm',dtype:'q8'})
 release()
 return {name:'Whisper 兼容模式',run:async data=>{
 const result=await asr(data,{
 language:'chinese',task:'transcribe',return_timestamps:false,
 do_sample:false,no_repeat_ngram_size:10,repetition_penalty:1.06,
 max_new_tokens:Math.min(180,Math.ceil(data.length/rate*14)+14)
 })
 return {text:result.text||''}
 },close:()=>asr.dispose()}
}
function formatChunks(rows){
 const chunks=[]
 for(let i=0;i<rows.length;i++){
 const row=rows[i],next=rows[i+1]
 let text=row.text,end=row.end
 if(next&&next.start-end<1.2&&/^(第[零一二三四五六七八九十\d]{1,3}|比如|首先|其次|最后|请问)[，,。]?$/.test(text)){
 text=text.replace(/[，,。]$/,'')+'，'+next.text
 end=next.end
 i++
 }
 chunks.push({text:readablePhrase(text),timestamp:[row.start,end]})
 }
 return chunks
}
async function runASR(data,windows,engine){
 const rows=[],uncertain=[],missed=[]
 const fmt=t=>Math.floor(t/60).toString().padStart(2,'0')+'∶'+Math.floor(t%60).toString().padStart(2,'0')
 for(let i=0;i<windows.length;i++){
 const [a,b]=windows[i],start=a/rate,end=b/rate
 notify(engine.name+' · 正在识别第 '+(i+1)+' / '+windows.length+' 段 · '+fmt(start),i/windows.length)
 const samples=preparePCM(data.subarray(a,b))
 const {text,margin}=await engine.run(samples)
 const cleaned=foldLoops(text,end-start)
 const size=cleaned.text.replace(/[^\p{L}\p{N}]/gu,'').length
 // If a loop or a physically implausible burst survives decoding, do not
 // pass an invented phrase on to the article, summary or knowledge base.
 if(!size||cleaned.changed||size>Math.max(14,Math.ceil((end-start)*11)+3)||margin<1){
 if(end-start>=.7)missed.push(start)
 continue
 }
 if(margin<3)uncertain.push(start)
 rows.push({text:cleaned.text,start,end})
 }
 return {chunks:formatChunks(rows),engine:engine.name,missed,uncertain}
}
// Reuse just the stateless acoustic model across quick retries. All speech,
 // text, timestamps and confidence estimates belong to the current message.
let chinese
self.onmessage=async({data})=>{
 try{
 notify('正在查找语音和停顿…')
 const windows=speechSpans(data)
 if(!windows.length)throw Error('没有检测到清晰语音，请检查录音音量或更换片段。')
 let result
 try{
 chinese??=await openChinese()
 result=await runASR(data,windows,chinese)
 }catch{
 if(chinese){await chinese.close().catch(()=>{});chinese=null}
 const backup=await openBackup()
 try{result=await runASR(data,windows,backup)}
 finally{await backup.close().catch(()=>{})}
 }
 if(!result.chunks.length)throw Error('未识别到可靠的语句，请检查录音是否有明显噪声。')
 self.postMessage({result})
 }catch(e){self.postMessage({error:e.message})}
 finally{data.fill(0)}
}
