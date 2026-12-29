import {pipeline,env} from './lib/transformers.min.js'
import {prepareAssets} from './inference-assets.js'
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
 if(!extractor){
 const release=await prepareAssets(env,'bge',(status,fraction)=>self.postMessage({status,fraction}))
 extractor=await pipeline('feature-extraction','bge',{dtype:'q8',device:'wasm'})
 release()
 }
 const a=await embed(q),scores=[]
 for(const text of items){
 const b=await embed(text)
 scores.push(a.reduce((r,x,i)=>r+x*b[i],0))
 }
 postMessage({scores})
 }catch(e){postMessage({error:e.message})}
}
