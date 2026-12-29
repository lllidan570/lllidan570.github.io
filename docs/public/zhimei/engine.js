export const templates=[
 {id:"river",cover:3,title:"滨江绿道建设专题采访",date:"2026-05-18",lines:[
 ["林晓","记者","王主任，您好！最近市民都很关注滨江绿道的建设进展，能不能先给我们介绍一下项目的整体情况？"],
 ["王建国","受访者","好的。滨江绿道全长约12.6公里，北起望江大桥，南至滨江公园。目前一期工程已完成85%，预计今年10月底正式向市民开放。"],
 ["林晓","记者","这条绿道在规划设计上有哪些亮点？和我们以往的城市步道相比，有什么不一样的地方？"],
 ["王建国","受访者","我们把骑行道和步行道分开了，沿线还设置了6处休憩驿站和3个观景平台。大家可以在驿站喝水、给手机充电，也可以借用简单的修车工具。"],
 ["林晓","记者","沿线有不少老树，在施工过程中是怎么保护这些树木的呢？"],
 ["王建国","受访者","沿线保留了原有的200多棵乔木。碰到树根比较密集的地方，我们就让步道绕个弯，尽量减少对江岸原有生态的影响。"],
 ["林晓","记者","绿道开放以后，周边居民可以从哪些地方进入？"],
 ["王建国","受访者","一期规划了8个出入口，其中有5个连接公交站点。开放前我们还会组织周边居民试走，根据反馈完善指示牌和夜间照明。"]
 ],marks:[1,3],summary:"本次采访围绕滨江绿道的建设进展、规划亮点及生态保护展开。项目全长约12.6公里，一期工程已完成85%，预计今年10月底开放。绿道将串联沿江公共空间，为市民提供休闲、健身新去处。",
 points:[["建设进度","一期工程已完成85%，预计今年10月底开放。",1],["配套设施","骑行道和步行道分设，沿线设6处驿站、3个观景平台。",3],["生态保护","保留原有200多棵乔木，减少施工对江岸生态的影响。",5]],
 tags:["滨江绿道","城市建设","生态保护","全民健身"]},
 {id:"factory",cover:4,title:"智能制造产业园走访",date:"2026-05-14",lines:[["林晓","记者","请介绍一下园区最近投产的项目。"],["周平","受访者","5月12日，海川智能制造产业园启动首条数字化装配线。园区有16家企业参与了设备联调。"],["林晓","记者","这条产线有什么特点？"],["周平","受访者","产线有24台工业机器人，工人可以在控制室查看每台设备的运行状态。园区计划下半年举办4场技能培训。"]],marks:[1],tags:["智能制造","产业园","数字化","机器人"]},
 {id:"night",cover:5,title:"城市夜经济调研",date:"2026-05-09",lines:[["林晓","记者","老街这个月有什么新变化？"],["刘敏","受访者","5月8日，南城老街的周末夜市正式开市，首批有68家商户入驻。夜市每周五至周日营业。"],["林晓","记者","周边居民的生活会受到影响吗？"],["刘敏","受访者","夜市每晚10点结束营业。街道还安排了12名志愿者，负责引导人流和维护环境。"]],marks:[1],tags:["夜经济","城市消费","夜市","老街"]}
]
export const photos=[
 ['滨江绿道沿线航拍','江岸公园 蓝天 城市风光 步行道 绿化 建设 航拍 全景',3],
 ['智能制造车间实景','工厂 机械臂 自动化装配 产业园 工业机器人 科技',4],
 ['老街夜市人流','夜经济 夜生活 灯笼 消费 商业 街景 美食',5],
 ['市民在江边骑行','滨江绿道 运动 自行车 公园 休闲 健身 生态',6],
 ['秋收时节的梯田','农村 乡村振兴 农业 丰收 风景 稻田 自然',7],
 ['城市图书馆阅读空间','图书馆 读书 市民 学习 文化 建筑 室内 书架',8]
]
export const make=t=>({id:t.id||crypto.randomUUID(),cover:t.cover,title:t.title,date:t.date||new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10),lines:t.lines.map(a=>[...a]),marks:[...t.marks||[]],draft:'',shots:[],audio:t.audio})
export const example=p=>templates.find(t=>t.id===p.id&&JSON.stringify(t.lines)===JSON.stringify(p.lines))
export const plain=p=>p.lines.map(([n,,s])=>n+'：'+s).join('\n')
export function parse(s,keepLines=false){
 return s.trim().split(/\n+/).filter(l=>l.trim()).flatMap(l=>{
  const m=l.trim().match(/^([^：:]{1,18})[：:]\s*(.+)$/)
  const name=m?.[1]||"发言人",role=/记者|主持|采访者|林晓/.test(name)?'记者':"受访者"
  const value=m?.[2]||l.trim()
  if(keepLines)return [[name,role,value]]
  return (value.match(/[\s\S]{1,120}(?:[。！？]|$)|[\s\S]{1,120}/g)||[]).map(v=>[name,role,v])
 })
}
export function clock(t,full=false){
 const two=n=>('0'+Math.floor(n)).slice(-2)
 return (full||t>=3600?two(t/3600)+':':'')+two(t%3600/60)+':'+two(t%60)
}
const clean=s=>s.replace(/^(好的。|好的[，,]|嗯[，,]|那么|你好[，,]|我想说的是)/,'').trim()
export const sentences=s=>s.match(/[^。？！?!；\n]+[。？！?!；]?/g)?.map(s=>s.trim()).filter(Boolean)||[]
const segmenter=globalThis.Intl?.Segmenter&&new Intl.Segmenter('zh',{granularity:'word'})
const tokens=s=>[...(segmenter?segmenter.segment(s):[])].filter(w=>w.isWordLike&&w.segment.length>1&&!/^(我们|他们|可以|自己|已经|进行|以及|就是|一个|今年|目前|第[一二三]|这个|此次|这次|这里|还是|因为|所以|需要|现在|没有|什么|哪些|怎么|非常|大家|好的|时候|这样|您好|记者|通过|如何|相关|表示|计划|项目|预计|部分|对于|主要|工作|同时|开始|一些|其中|情况|介绍|发言人)$/.test(w.segment)&&!/^\d/.test(w.segment)).map(w=>w.segment)
// Repeated evidence can be legitimate in a recording. When making a
// digest, use a single citation without changing the transcript or timeline.
export function uniqueExcerpts(items,textOf){
 const seen=new Set()
 return items.filter(item=>{
 const key=textOf(item).normalize('NFKC').trim().replace(/\s+/gu,' ').replace(/[。?!;]+$/u,'')
 if(!key)return true
 if(seen.has(key))return false
 seen.add(key)
 return true
 })
}
export function analysis(p){
 if(p.insight)return p.insight
 const ex=example(p)
 if(ex?.summary)return ex
 const rows=p.lines.flatMap(([name,role,text],i)=>sentences(clean(text)).map(s=>({s,i,name,role,words:tokens(s)})))
 let candidates=rows.filter(r=>r.role!=='记者'&&!/[？?]$/.test(r.s))
 if(!candidates.length)candidates=rows
 if(p.audio)candidates=uniqueExcerpts(candidates.slice().sort((a,b)=>Number(p.marks.includes(b.i))-Number(p.marks.includes(a.i))),r=>r.s)
 const freq=new Map()
 candidates.forEach(r=>r.words.forEach(k=>freq.set(k,(freq.get(k)||0)+1)))
 const tags=ex?.tags||Array.from(freq).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k])=>k)
 for(const r of candidates)r.score=(p.marks.includes(r.i)?3:0)+(/\d/.test(r.s)?2:0)+r.words.reduce((a,k)=>a+Math.log(1+freq.get(k)),0)/Math.sqrt(r.s.length)
 const best=candidates.slice().sort((a,b)=>b.score-a.score)
 const selected=[...new Map(best.map(r=>[r.i,r.i])).keys()].slice(0,4).map(i=>best.find(r=>r.i===i))
 for(const b of best)if(selected.length<3&&!selected.includes(b))selected.push(b)
 const points=selected.sort((a,b)=>a.i-b.i).map(({s,i,words})=>[words[0]||"原文摘录",s,i])
 const summary=points.slice(0,3).map(a=>a[1]).join(' ').slice(0,260)
 return {tags,summary,points}
}
const end=s=>/[。？！?!]$/.test(s)?s:s+'。'
export function compose(p,style){
 const a=analysis(p),ex=example(p)
 let body=p.lines.filter(([,r,s])=>r!=='记者'&&!/[？?]$/.test(s))
 if(!body.length)body=p.lines
 const name=body[0][0]
 const first=clean(body[0][2])
 const mainTitle=ex?.id==='river'?'滨江绿道一期工程已完成85%，预计今年10月底开放':p.title.replace(/(专题)?采访$|走访$/,'')||first.slice(0,24)
 if(style==='简讯')return mainTitle+'\n\n'+end(a.summary)
 if(style==='专访')return mainTitle+'｜对话'+name+'\n\n'+a.summary+'\n\n'+plain(p).replaceAll('\n','\n\n')
 if(ex?.id==='river')return mainTitle+'\n\n北起望江大桥、南至滨江公园，全长约12.6公里的滨江绿道迎来新进展。王建国在接受采访时介绍，一期工程已完成85%，预计今年10月底正式向市民开放。\n\n绿道将骑行道与步行道分开，沿线设置6处休憩驿站和3个观景平台。市民可在驿站饮水、给手机充电，也可借用简单的修车工具。\n\n施工中，沿线原有的200多棵乔木得以保留。“碰到树根比较密集的地方，我们就让步道绕个弯，尽量减少对江岸原有生态的影响。”王建国说。\n\n一期规划了8个出入口，其中5个连接公交站点。开放前，项目方还将组织周边居民试走，根据反馈完善指示牌和夜间照明。'
 return mainTitle+'\n\n'+body.map(([n,,s],i)=>n==='发言人'?end(clean(s)):i===0?n+'在接受采访时介绍，'+end(clean(s)):'“'+end(clean(s))+'”'+n+'说。').join('\n\n')
}
const groups=['江边 河边 沿江 江岸 河畔 滨江 水岸 江畔','绿道 步道 骑行 自行车 骑车 单车 健身 运动','制造 工业 生产 工厂 车间 智造 机械 智能 机器人 产业','灯光 夜里 晚上 夜景 夜市 夜间 夜经济 夜晚 摆摊','书籍 书香 看书 读书 阅读 图书馆','农村 农业 丰收 乡村 田园 稻田','建成 进度 进展 完成 完工','投用 开放 开通 启用 开业 开市','休息 服务 配套 设施 驿站 休憩','树木 乔木 生态 环境 绿化 老树','位置 地点 哪里 哪儿 位于 北起 南至','经费 预算 资金 花费 投资']
const grams=s=>Array.from({length:s.length-1},(_,i)=>s.slice(i,i+2))
export function rank(q,items){
 const term=q.toLowerCase().replace(/帮我|找一找|找找|搜索|有哪些|关于|有关|一[下些张段份个]|请问|资料|现场|照片|图片|素材|视频|采访|时候|多少|什么|如何|怎么|几个|了吗|的|[\s？?，。]/g,'')
 if(!term)return q.trim()&&!/素材|图片|照片|采访/.test(q)?[]:items.map((item,i)=>({item,i,score:1}))
 const keys=[...new Set(term.length<2?[term]:grams(term))]
 const sets=groups.map(s=>s.split(' ')).filter(g=>g.some(k=>term.includes(k)))
 return items.map((item,i)=>{
 const text=item.toLowerCase()
 let score=keys.reduce((n,k)=>n+(text.includes(k)?3:0),0)+sets.filter(g=>g.some(k=>text.includes(k))).length*2
 if(text.includes(term))score+=4
 return {score,i,item}
 }).filter(r=>r.score).sort((a,b)=>b.score-a.score)
}
const entities=[
 ['数字',/\d+(?:\.\d+)?(?:%|％|多|余|万|亿)?(?:公里|千米|万元|个月|小时|分钟|年|月|日|号|点|米|人|家|台|棵|场|处|座|个|元|吨|名|条|天)?/g],
 ['地点',/[\u4e00-\u9fa5]{1,10}?(?:大桥|公园|老街|产业园|广场|大道|路口|车站|街道|社区|学校|小区|中心|市|区|省|县|镇|村|路|街|桥|湖(?!公园|大桥)|山(?!公园|大桥)|站|馆)/g],
 ['人物',/[\u4e00-\u9fa5]{2,4}(?=在接受|表示|指出|介绍|告诉|认为|称|说|主任|局长|教授|经理)/g]
]
function extract(s,type,re){
 let arr=[...s.matchAll(re)].map(m=>m[0])
 if(type==='地点')arr=arr.map(x=>x.split(/北起|南至|西起|东至|位于|来自|前往|在|到|至|从|由|到达|沿着|起点为|是|和|与|连接|个|了|向|及|通往/).at(-1)).filter(x=>x.length>1&&!/^(城市|夜市|超市|上市|平台|设计中心|工作站|驿站)$/.test(x))
 if(type==='人物')arr=arr.map(x=>x.replace(/^.*(?:据|人|记者|采访|负责人|由|是|主任|专家)/,'')).filter(x=>x.length>=2)
 return [...new Set(arr)]
}
export function audit(p){
 const src=plain(p),doc=p.draft,found=[]
 for(const [type,re] of entities){
 const refs=extract(src,type,re)
 if(type==='人物')refs.unshift(...p.lines.map(l=>l[0]).filter(n=>n!=='发言人'&&n.length>=2))
 let hits=extract(doc,type,re)
 if(type==='人物')for(const n of refs)for(const m of doc.matchAll(/[\u4e00-\u9fa5]{2,3}(?=在接受|表示|指出|介绍|说|认为|主任)/g))if(m[0].length===n.length&&m[0][0]===n[0])hits.push(m[0])
 for(let word of new Set(hits)){
 if(type==='人物'&&refs.some(r=>r!==word&&word.endsWith(r)))continue
 const key=x=>x.replace(/^[\d.]+/,'')
 if(type==='数字'?refs.includes(word):src.includes(word))continue
 const suggestions=refs.filter(x=>type==='数字'?key(x)===key(word):true)
 let nearest=suggestions.sort((a,b)=>[...b].filter(c=>word.includes(c)).length-[...a].filter(c=>word.includes(c)).length)[0]
 if(type!=='数字'&&nearest&&![...word].some(c=>nearest.includes(c)))nearest=''
 if(type==='数字'&&!key(word)&&refs.some(r=>parseFloat(r)===parseFloat(word)))continue
 found.push({type,word,ref:nearest||'',i:p.lines.findIndex(l=>nearest&&l.join('').includes(nearest))})
 }
 }
 for(const s of sentences(doc).slice(1)){
 if(s.length<10||src.includes(s)||found.some(f=>s.includes(f.word)))continue
 const common=grams(s).filter(g=>src.includes(g)).length/s.length
 if(common<.22||(/肯定|确保|必然|已经|已正式|确定|将于|如期/.test(s)&&/预计|计划|拟/.test(src)&&!/预计|计划|拟/.test(s)))found.push({type:'原文差异',word:s,ref:'',i:-1})
 }
 return found
}
export function storyboard(p,seconds){
 const source=p.draft.trim().split('\n').filter(s=>s.trim())
 const material=source.length>1?source.slice(1).join(''):source[0]||analysis(p).summary
 const bits=sentences(material).flatMap(s=>s.split(/[，；]/)).map(s=>s.replace(/[。“”！]/g,'').trim()).filter(Boolean)
 const count=Math.min(bits.length,Math.round(seconds/5))
 return Array.from({length:count},(_,i)=>{
 const j=Math.floor(i*bits.length/count),s=bits[j]
 const topic=s.slice(0,24)
 let shot=/\d/.test(s)?'数据特写 · 叠加数字图卡':/采访|表示|介绍|说/.test(s)?'人物中景 · 采访同期声':'现场近景 · 跟拍细节'
 if(!i)shot='全景 · 建立场景'
 else if(i===count-1)shot='远景 · 拉远收尾'
 const scene=[
 [/大桥|绿道|公里/,'航拍全景 · 跟随江岸线推进','叠加线路地图，标出起止点'],
 [/工程|完成|施工/,'中景 · 施工人员铺设路面','切入进度条，用字幕标明数据来源'],
 [/驿站|休憩|平台/,'近景 · 驿站与观景平台交替','匹配剪辑，保留脚步声'],
 [/开放|日期/,'特写 · 工地告示与规划图','叠加时间字幕，保留「预计」等限定词'],
 [/树|生态|江岸/,'低机位 · 从树根摇至树冠','淡入自然声，降低旁白音量'],
 [/公交|出入口/,'跟拍 · 从站台走向入口','叠加步行路线，定格入口标识'],
 [/骑行|步行/,'移动中景 · 两条道路并行','用分屏对比步行与骑行视角'],
 [/产业|机器人|车间/,'横移 · 生产线与机械臂','按设备运转节奏切镜'],
 [/夜市|商户|夜晚/,'街景 · 从摊位前穿行','保留叫卖声，切入摊主特写']
 ].find(([re])=>re.test(s))
 return [scene?.[1]||shot+' · '+topic,s,i===0?'环境声先入，淡入标题':i===count-1?'保留尾音，画面淡出':scene?.[2]||(/\d/.test(s)?'重点数字随旁白出现':'切入现场空镜，衔接旁白')]
 })
}
export function subtitles(shots,seconds){
 const stamp=t=>clock(t,true)+','+('00'+Math.floor(t*1000)%1000).slice(-3)
 let n=0,out=[]
 shots.forEach((row,i)=>{
 const parts=row[1].match(/.{1,16}/gu)||['']
 parts.forEach((s,k)=>out.push(++n+'\n'+stamp(seconds*(i+k/parts.length)/shots.length)+' --> '+stamp(seconds*(i+(k+1)/parts.length)/shots.length)+'\n'+s))
 })
 return out.join('\n\n')
}
