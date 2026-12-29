import {pipeline, env} from './lib/transformers.min.js'
import {prepareAssets} from './inference-assets.js'
self.onmessage=async({data})=>{
 try{
 const release=await prepareAssets(env,'whisper-tiny',(status,fraction)=>self.postMessage({status,fraction}))
 const asr=await pipeline('automatic-speech-recognition','whisper-tiny',{device:'wasm',dtype:'q8'})
 release()
 self.postMessage({status:'正在本机识别普通话，请保持页面打开…'})
 const result=await asr(data,{language:'chinese',task:'transcribe',chunk_length_s:28,stride_length_s:4,return_timestamps:true})
 self.postMessage({result})
 }catch(e){self.postMessage({error:e.message})}
}
