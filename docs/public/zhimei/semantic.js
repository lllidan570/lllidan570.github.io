import {pipeline,env} from './lib/transformers.min.js'
env.allowLocalModels=true
env.allowRemoteModels=false
env.localModelPath=new URL('./models/',import.meta.url).href
env.backends.onnx.wasm.wasmPaths=new URL('./lib/',import.meta.url).href
env.backends.onnx.wasm.numThreads=1
let extractor
const cache=new Map()
async function embed(s){
 s=s.slice(0,350)
 if(!cache.has(s)){
 const vec=await extractor(s,{pooling:'cls',normalize:true})
 if(cache.size>=500)cache.delete(cache.keys().next().value)
 cache.set(s,vec.data)
 }
 return cache.get(s)
}
onmessage=async({data:{q,items}})=>{
 try{
 extractor??=await pipeline('feature-extraction','bge',{dtype:'q8',device:'wasm'})
 const a=await embed(q),scores=[]
 for(const text of items){
 const b=await embed(text)
 scores.push(a.reduce((r,x,i)=>r+x*b[i],0))
 }
 postMessage({scores})
 }catch(e){postMessage({error:e.message})}
}
