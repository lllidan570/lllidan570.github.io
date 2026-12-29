import {pipeline, env} from './lib/transformers.min.js'
env.allowLocalModels=true
env.allowRemoteModels=false
env.localModelPath=new URL('./models/',import.meta.url).href
env.backends.onnx.wasm.wasmPaths=new URL('./lib/',import.meta.url).href
env.backends.onnx.wasm.numThreads=1
env.backends.onnx.wasm.proxy=false
self.onmessage=async({data})=>{
 try{
 const loaded={}
 const asr=await pipeline('automatic-speech-recognition','whisper-tiny',{device:'wasm',dtype:'q8',progress_callback:e=>{
 if(e.status==='progress'){loaded[e.file]=e.loaded;self.postMessage({status:'正在加载本地识别模型 · '+(Object.values(loaded).reduce((a,b)=>a+b,0)/1048576).toFixed(1)+' MB'})}
 }})
 self.postMessage({status:'正在本机识别普通话，请保持页面打开…'})
 const result=await asr(data,{language:'chinese',task:'transcribe',chunk_length_s:28,stride_length_s:4,return_timestamps:true})
 self.postMessage({result})
 }catch(e){self.postMessage({error:e.message})}
}
