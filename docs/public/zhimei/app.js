import {localModel,freeCloud,nameFor,summarize,writeStory,review,answerQuestion,preliminary} from './editor-ai.js?v=6'
import * as runtime from './model-runtime.js'
import icons from './icons.js'
import {templates,photos,make,example,plain,parse,clock,analysis,compose,rank,storyboard,subtitles} from './engine.js?v=6'
import {extractFile,transcribe,media,releaseSpeech} from './media.js?v=6'
import {repairLegacy,replaceTranscript,swapTranscript} from './transcript.js?v=6'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
icons.CloudCheck='<path d="M5 17a5 5 0 0 1 .2-9.3A7 7 0 0 1 18.6 9a4.5 4.5 0 0 1 .4 8.8M8 16l3 3 5-6"/>'
const ic=(k,n=18)=>`<svg aria-hidden="true" class="ic ${k}" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[k]||''}</svg>`
const pic=(i,cls='avatar')=>`<span class="photo ${cls}" style="background-position:${i%3*50}% ${Math.floor(i/3)*50}%"></span>`
const btn=(act,icon,title='',cls='',label=title,size=18)=>`<button type="button" class="${cls} ${!title?'ico':''}" data-do="${act}" aria-label="${esc(label)}" title="${esc(label)}">${icon?ic(icon,size):''}${title}</button>`
const tag=s=>`<span class="tag">${esc(s)}</span>`
const tools=['采访助手','新闻撰写','智能核稿','素材检索','短视频助手','知识库']
const symbols=['Mic','PenLine','ScanText','FolderSearch','Clapperboard','LibraryBig']
const dialog=$('dialog'),audio=$('audio')
dialog.addEventListener('close',()=>{if(dialog.contains($('#toast')))document.body.append($('#toast'))})
let db
try{db=JSON.parse(localStorage.getItem('zm-v1'))}catch{}
db??={projects:templates.map(make),active:'river',docs:[]}
// Repair only detected speech loops in memory. The first ordinary save also
// stores the untouched original. Merely opening an old project writes nothing.
for(const item of db.projects)repairLegacy(item)
let p=db.projects.find(t=>t.id===db.active)||db.projects[0]
let page=0,term='',query='',tab=0,response=null,style='新闻消息',duration=30,findOpen=false,onlyMarks=false,issues=[],checked=false,api=localModel,toastTimer,latestResults=[],published=true
let report=null,activeTask=null,modelState='missing',resumeAfterSettings=null
try{if(localStorage.getItem('zm-mode')==='basic')api=null}catch{}
const modelLabel=()=>api?.kind==='device'?(['ready','cached','bundled'].includes(modelState)?'千问 3':'免费 AI'):api?.kind==='cloud'?'云端 AI':api?'自定义 AI':'基础模式'
const badge=(text,cls='')=>`<span class="origin ${cls}">${esc(text)}</span>`
const hints=obj=>[obj?.scope,...(obj?.notes||[])].filter(Boolean).map(n=>`<div class="notice">${ic('CircleAlert',15)}<span>${esc(n)}</span></div>`).join('')
const attribution=()=>api?.actual||nameFor(api)
let at=p.id==='river'?13:0,total=0,starts=[],playing=false,rate=1,vol=1,job=0,peaks=null,lastIndex=-1
const save=()=>{
 try{localStorage.setItem('zm-v1',JSON.stringify(db));published=true}
 catch{published=false;toast('浏览器存储空间不足，请导出备份')}
 if($('#save'))$('#save').textContent=published?'已自动保存':'未保存'
}
function toast(message){(dialog.open?dialog:document.body).append($('#toast'));$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3100)}
function modal(title,content,foot='',cls=''){
 document.body.append($('#toast'));dialog.className=cls
 dialog.innerHTML=`<div class="row"><h2>${title}</h2>${btn('close','X','','ml','关闭')}</div>${content}${foot?`<footer>${foot}</footer>`:''}`
 if(!dialog.open)dialog.showModal()
}
const foot=(action,title)=>btn('close','','取消','border')+btn(action,'',title,'primary')
const projectList=(arr)=>arr.map(pr=>`<button class="project ${pr===p?'chosen':''}" data-do="project:${pr.id}">${pr.cover?pic(pr.cover,'thumb'):ic('FileAudio')}<span>${esc(pr.title)}</span></button>`).join('')
function shell(){
 $('aside').innerHTML=`<div class="brand"><img width="36" src="./logo.svg" alt="">智媒助手</div>
 <div class="navarea"><div class="label">创作工具</div>
 <nav>${tools.map((name,i)=>btn('page:'+i,symbols[i],'AI '+name,i===page?'active':'','AI '+name,20)).join('')}</nav>
 <div class="recents"><div class="label row">最近项目 ${btn('new','Plus','','ml','新建项目',17)}</div>
 ${projectList(db.projects.slice(0,4))}
 <button class="all" data-do="projects">全部项目 ${ic('ChevronRight',14)}</button></div></div>
 <div class="bottom">${btn('guide','CircleHelp','使用指南')+btn('settings','Settings','工作台设置')}</div>`
 $('header').innerHTML=`${btn('sidebar','PanelLeft','','','切换侧栏',20)}<i></i><span>工作台</span>${ic('ChevronRight',15)}<strong>AI ${tools[page]}</strong><button data-do="settings" class="ml ai-mode" title="选择 AI 模型">${ic('Sparkles',15)}<span>${modelLabel()}</span>${ic('ChevronDown',13)}</button><span class="saved">${ic('CloudCheck',19)}<span id="save">${published?'已自动保存':'未保存'}</span></span><i></i>
 <button data-do="settings" class="profile">${pic(2)}<span>林一凡</span>${ic('ChevronDown',14)}</button>`
}
function go(i){
 stop()
 if(+i)releaseSpeech()
 page=+i;term='';findOpen=onlyMarks=false;document.body.classList.remove('mobile');render();window.scrollTo(0,0)
}
function render(){
 shell()
 $('main').innerHTML=[interview,writer,proof,library,video,knowledge][page]()
 if(!page){draw();track(false)}
}
const projectTitle=()=>`<div class="project-title"><button data-do="projects"><h1>${esc(p.title)}</h1>${ic('ChevronDown',19)}</button>${btn('rename','Pencil','','','重命名项目',16)}</div>`
const banner=(title,subtitle,actions='')=>`<section class="heading"><div><h1>${title}</h1><div class="muted">${subtitle}</div></div><div class="actions">${actions}</div></section>`
function times(){
 let t=0
 starts=p.lines.map(l=>{let a=t;t+=Math.max(2,l[2].length/4.3);return l[3]??a})
 total=p.audio?.seconds||Math.ceil(t)
 at=Math.min(total,at)
}
function recognitionPanel(){
 if(!p.audio)return ''
 const info=p.audio.recognition||{}
 const alerts=[]
 const missed=info.missed||[],uncertain=info.uncertain||[]
 const references=arr=>arr.slice(0,3).map(t=>`<button class="time" data-do="listen:${Number(t)}">${clock(t)}</button>`).join('、')
 if(info.folded&&!info.edited)alerts.push('已折叠连续重复内容，原稿已保留。建议用原录音重新转写。')
 if(info.engine==='Whisper 兼容模式'&&!info.edited)alerts.push('中文模型未能启动，已用兼容模式识别。噪声下可能有较多错字，请回听校对或重新转写。')
 if(missed.length)alerts.push('有 '+missed.length+' 处未可靠识别，请回听 '+references(missed))
 if(uncertain.length)alerts.push('建议核对 '+references(uncertain)+' 附近的内容。')
 const label=info.folded&&!info.edited?'已折叠重复':info.edited?'手动校对':info.engine||'历史转写'
 return `<section class="recognition${alerts.length?' attention':''}"><div class="row"><span>${ic('AudioLines',16)}${esc(label)}</span>
 <div class="actions ml">${p.previousTranscript?btn('versions','',info.folded&&!info.edited?'查看原稿':'上一版','link'):''}${btn('retranscribe','RefreshCw','重新转写','link','从原录音重新转写',15)}</div></div>
 ${alerts.map(text=>'<p>'+text+'</p>').join('')}</section>`
}
function interview(){
 times()
 return `<section class="heading"><div>${projectTitle()}<div class="meta">${ic('CalendarDays',15)}${p.date.replace('-','年').replace('-','月')}日<b></b>${ic('Users',16)}${p.audio&&p.lines.every(l=>l[0]==='发言人')?'待标注':new Set(p.lines.map(l=>l[0])).size+' 位发言人'}<b></b><span class="state">${ic('CircleCheck',15)}${p.audio?'转写完成 · 待校对':example(p)?'示例采访':'文本已导入'}</span></div></div>
 <div class="actions">${btn('new','Upload','导入素材','border')+btn('record','Mic','开始录音','primary')}</div></section>
 <section class="card player">
 <div class="transport">${btn('play','Play','','play',p.audio?'播放录音':'浏览器朗读',22)}<span class="timer"><strong id="now"></strong><small> / </small>${clock(total)}</span></div>
 <div class="wave"><canvas aria-label="播放进度" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${total}"></canvas><div class="ruler">${Array.from({length:7},(_,i)=>`<span>${clock(total*i/6)}</span>`).join('')}</div></div>
 <div class="speed"><select aria-label="播放速度" id="speed">${[.5,.75,1,1.25,1.5,2].map(v=>`<option value="${v}" ${v===rate?'selected':''}>${v%1?v:v.toFixed(1)}x</option>`).join('')}</select>${ic('ChevronDown',14)}</div>
 ${btn('vol',vol?'Volume2':'VolumeX','','','切换静音',21)}</section>
 <div class="panels"><article class="card transcript">
 <div class="bar"><h2>转写文稿</h2><span class="count">${p.lines.length} 段</span>
 <div class="ml actions tight">${btn('find','Search','','','搜索文稿')+btn('marks','Bookmark','',onlyMarks?'selected':'','仅看标记')+btn('edit','PenLine','','','编辑文稿')+btn('download','Download','','','导出采访')}</div></div>
 ${recognitionPanel()}
 ${findOpen?`<div class="find"><input placeholder="搜索发言人或关键词" value="${esc(term)}" id="find">${btn('find','X','','','关闭搜索')}</div>`:''}
 <div class="scroll" id="lines">${transcript()}</div></article>
 <article class="card insight">${insight()}</article></div>`
}
function highlight(value,focus){
 if(term){return esc(value).split(esc(term)).join('<mark>'+esc(term)+'</mark>')}
 return focus?esc(value).replace(/(全长约12.6公里|一期工程已完成85%|今年10月底|6处休憩驿站|3个观景平台|200多棵乔木)/g,'<mark>$1</mark>'):esc(value)
}
function transcript(){
 return p.lines.map(([name,role,text],i)=>{
 const marked=p.marks.includes(i)
 if((onlyMarks&&!marked)||!(name+text).includes(term))return ''
 return `<section class="line" data-i="${i}">${example(p)&&['林晓','王建国'].includes(name)?pic(role==='记者'?0:1):`<span class="init">${esc(name[0])}</span>`}
 <div><div class="row speaker">${esc(name)}<small class="role ${role==='记者'?'journal':''}">${role}</small><button class="time" data-do="seek:${i}">${clock(starts[i])}</button>${btn('mark:'+i,'Bookmark','','ml '+(marked?'marked':''),marked?'取消标记':'标记重点',17)}</div>
 <p data-do="seek:${i}">${highlight(text,marked)}</p></div></section>`
 }).join('')||'<p class="empty">没有匹配的段落</p>'
}
function insight(){
 const a=analysis(p)
 const ribbons=Array.from({length:16},(_,i)=>`<path d="M0 ${70+i}Q80 ${6+i*3} 157 ${45+i*1.6}T320 ${5+i*4}" fill="none" stroke="#857afa" opacity=".18"/>`).join('')
 return `<svg viewBox="0 0 300 100" class="ribbons">${ribbons}</svg><div class="bar"><h2>${ic('Sparkles',22)} AI 智能分析</h2>${btn('analyze','RefreshCw',p.insight?'重新分析':'生成摘要','ml quick-ai',p.insight?'重新分析':'生成摘要',15)+btn('copyInsight','Copy','','','复制分析',17)}</div>
 <div class="analysis scroll">
 <h3>${ic('FileText')}采访摘要${badge(p.insight?.by|| (example(p)?.summary?'示例摘要':'原文提取'))}</h3><p>${esc(a.summary)}</p>${hints(p.insight)}
 <h3>${ic('ListChecks',20)}核心要点${p.insight?badge('原文摘录'):''}</h3>
 ${a.points.map(([k,s,i],j)=>`<button class="point" data-do="seek:${i}" title="定位到原文"><small>${j+1}</small><span><strong>${esc(k)}</strong>${k?'：':''}${esc(s)}</span></button>`).join('')}
 <h3>${ic('Tags')}关键词</h3><div class="tags">${a.tags.map(k=>`<button class="tag" data-do="keyword" >${esc(k)}</button>`).join('')}</div></div>
 <div class="cta">${btn('write','Sparkles',p.draft?'查看新闻稿':'生成新闻初稿','primary')}</div>`
}
function draw(){
 const el=$('canvas');if(!el)return
 const w=el.clientWidth,h=el.clientHeight,scale=devicePixelRatio
 el.width=w*scale;el.height=h*scale
 const c=el.getContext('2d');c.scale(scale,scale)
 const frac=at/total,x=frac*w
 const grad=c.createLinearGradient(0,0,w,0)
 grad.addColorStop(0,'#4489ff');grad.addColorStop(.35,'#6055ff');grad.addColorStop(1,'#a048ed')
 const gap=w<500?3.1:3.75
 let seed=731
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let j=1;j<w-1;j+=gap){
 const t=j/w,env=.25+.61*Math.pow(Math.sin(t*37+Math.cos(t*26)*.6),2)+.14*Math.sin(t*67)
 const level=peaks?peaks[Math.floor(t*peaks.length)]:env*(.27+.73*rand())
 const bh=Math.max(4,Math.min(h-10,level*(h-8)))
 c.fillStyle=j<=x?grad:'#c6c9ec';c.beginPath();if(c.roundRect)c.roundRect(j,h/2-bh/2,2.15,bh,1.2);else c.rect(j,h/2-bh/2,2.15,bh);c.fill()
 }
 c.fillStyle='#5954f4';c.fillRect(x-1,3,2,h-3);c.beginPath();c.arc(x,4,4,0,Math.PI*2);c.fill()
 el.setAttribute('aria-valuenow',at.toFixed(1))
}
function current(){let i=starts.length-1;while(i>0&&starts[i]>at+.001)i--;return Math.max(0,i)}
function track(scroll=true){
 if(!$('#now'))return
 $('#now').textContent=clock(at)
 const i=current()
 $$('.line').forEach(el=>el.classList.toggle('current',+el.dataset.i===i))
 if(scroll&&lastIndex!==i){
 const el=$('[data-i="'+i+'"]'),wrap=$('#lines')
 if(el&&wrap&&wrap.scrollHeight>wrap.clientHeight&&(el.offsetTop+el.offsetHeight>wrap.scrollTop+wrap.clientHeight||el.offsetTop<wrap.scrollTop))wrap.scrollTo({top:el.offsetTop-10,behavior:'smooth'})
 }
 lastIndex=i;draw()
 const control=$('[data-do="play"]')
 if(control){control.innerHTML=ic(playing?'Pause':'Play',22);control.title=playing?'暂停':p.audio?'播放录音':'浏览器朗读';control.setAttribute('aria-label',control.title)}
}
function stop(){playing=false;job++;speechSynthesisSafe()?.cancel();audio.pause();track(false)}
const speechSynthesisSafe=()=>window.speechSynthesis
function seek(t){let was=playing;stop();at=Math.min(total,Math.max(0,t));lastIndex=-1;track();if(was)play()}
function play(){
 if(at>=total-.01)at=0
 playing=true;const id=++job;track()
 if(p.audio){
 audio.volume=vol;audio.currentTime=at;audio.playbackRate=rate
 audio.play().catch(()=>{if(job===id){stop();toast('此浏览器无法播放录音，可在导出采访中下载原录音')}});return
 }
 const synth=speechSynthesisSafe()
 if(!synth){stop();toast('此浏览器不支持朗读，请使用 Edge 或 Chrome');return}
 function next(){
 if(!playing||job!==id)return
 if(at>=total-.01){stop();return}
 const i=current(),start=starts[i],end=starts[i+1]??total
 const [name,role,text]=p.lines[i],offset=Math.floor((at-start)/(end-start)*text.length)
 const u=new SpeechSynthesisUtterance(text.slice(offset))
 const voices=synth.getVoices().filter(v=>/^zh[-_]CN/i.test(v.lang))
 u.lang='zh-CN';u.rate=rate;u.volume=vol
 u.voice=voices.find(v=>role==='记者'?/Xiaoxiao|Huihui|Yaoyao/i.test(v.name):/Yunxi|Kangkang|Yunjian/i.test(v.name))||voices[0]||null
 u.onboundary=e=>{if(id===job){at=start+(offset+e.charIndex)/text.length*(end-start);track()}}
 u.onend=()=>{if(id===job){at=end;track();next()}}
 u.onerror=()=>{if(id===job){stop();toast('朗读不可用，请检查浏览器的中文语音包')}}
 synth.speak(u)
 }
 next()
}
audio.ontimeupdate=()=>{if(playing&&p.audio){at=audio.currentTime;track()}}
audio.onended=()=>{stop();at=total;track()}
window.onresize=draw


const context=()=>`<button data-do="projects" class="context">${ic('FolderOpen',16)}${esc(p.title)}${ic('ChevronDown',14)}</button>`
const toolbar=(title,extras='')=>`<div class="bar"><h2>${title}</h2><div class="ml actions tight">${extras}</div></div>`
const options=(id,list,selected)=>`<select id="${id}">${list.map(v=>`<option ${v===selected?'selected':''}>${v}</option>`).join('')}</select>`
const exportDraft=()=>btn('copyDraft','Copy','','','复制稿件')+btn('exportDraft','Download','','','导出稿件')
const editor=()=>`<article class="card col">${toolbar('新闻稿件',exportDraft())}<textarea id="draft" spellcheck="false" placeholder="在这里输入稿件，或根据采访生成初稿…">${esc(p.draft)}</textarea><div id="draftInfo">${hints(p.generation)}</div><div class="end"><span id="words">${p.draft.length}</span> 字<span class="ml" id="draftBy">${esc(p.generation?.by||'')}</span></div></article>`
function writer(){
 return banner('AI 新闻撰写',context(),btn('page:2','ScanText','智能核稿','border')+btn('page:4','Clapperboard','生成分镜','primary'))+
 `<div class="panels reverse"><article class="card col">${toolbar('撰稿设置')}<div class="pad scroll">
 <label>稿件类型${options('style',['新闻消息','简讯','专访'],style)}</label><label>采访要点</label>
 ${analysis(p).points.map(([k,s])=>`<p class="excerpt">${esc(s)}</p>`).join('')}
 <div class="small">${esc(nameFor(api))} · ${api?'根据采访生成初稿，发布前请复核':'仅按原句整理，未启用大模型'}</div>
 </div><div class="cta">${btn('generate','Sparkles',p.draft?'重新生成':'生成新闻初稿','primary')}</div></article>${editor()}</div>`
}
function proof(){
 return banner('AI 智能核稿',context(),btn('page:1','PenLine','返回撰稿','border')+btn('check','ScanText','开始核稿','primary'))+
 `<div class="panels">${editor()}<article class="card col">${toolbar('核对结果',checked?tag(issues.length+' 项待核对'):'')}
 <div class="pad scroll" id="results">${checked&&report?`<section class="model-report"><h3>${ic('Sparkles')}模型审读</h3>${badge(report.by)}<p>${esc(report.comment)}</p>${hints(report)}</section>`:''}${checked?'<h3>逐项比对</h3>':''}${checked?issues.map(({type,word,ref,i,reason},j)=>`<section class="issue"><div class="row">${tag(type)}<strong>${esc(word)}</strong></div><p>${ref?'原文提到「'+esc(ref)+'」':esc(reason||'未找到直接依据，请人工确认')}</p>${i>=0?`<blockquote>${esc(p.lines[i][2])}</blockquote>`:''}${ref?btn('fix:'+j,'Check','替换为原文','link'):''}${btn('ignore:'+j,'','忽略','mutedBtn')}</section>`).join('')||'<div class="empty">没有待处理项，请完成最后的人工复核。</div>':'<div class="empty">可直接编辑左侧稿件，点击「开始核稿」对照采访原文。</div>'}
 <details><summary>查看采访原文</summary><p class="pre">${esc(plain(p))}</p></details>
 </div><div class="end">核查数字、人物、地点与表述差异，仅作校对提示。</div></article></div>`
}
function assets(){
 return [...photos.map(([title,text,image])=>({title,text,image,kind:'图片'})),...db.projects.map(pr=>({title:pr.title,text:plain(pr)+' '+pr.draft,project:pr,kind:'采访'})),...db.docs.map(doc=>({...doc,kind:'文档'}))]
}
function library(){
 return banner('AI 素材检索','检索项目采访、新闻稿、历史图片与知识库文档',btn('new','Upload','导入采访','border')+documentPicker('添加文档','FilePlus2'))+
 `<div class="card pad"><form id="search">${ic('Search',22)}<input id="q" placeholder="试试「找一些市民在江边骑车的照片」" value="${esc(query)}"><button class="primary">搜索</button></form>
 <div class="filters">${['全部','图片','采访','文档'].map((s,i)=>btn('tab:'+i,'',s,i===tab?'selected':'')).join('')}${semanticSwitch()}</div><div id="grid">${grid()}</div></div>`
}
function assetItems(){
 const type=['','图片','采访','文档'][tab]||(/图片|照片/.test(query)?'图片':'')
 const items=assets().filter(d=>!type||d.kind===type)
 return items
}
function grid(scores){
 const items=assetItems()
 latestResults=(scores||rank(query,items.map(d=>d.title+' '+d.text))).map(r=>items[r.i])
 return latestResults.map(({title,text,image,kind},i)=>`<button class="tile" data-do="asset:${i}">${image?pic(image,'landscape'):`<span class="preview">${ic(kind==='采访'?'Mic':'FileText',32)}${esc(text.slice(0,65))}</span>`}<span class="tileTitle">${esc(title)}${tag(kind)}</span></button>`).join('')||'<p class="empty">没有匹配项，换个关键词试试</p>'
}
function video(){
 return banner('AI 短视频助手',context(),btn('csv','Download','导出分镜','border')+btn('srt','Captions','下载字幕','primary'))+
 `<section class="card pad"><div class="row wrap"><h2>分镜脚本</h2><span class="ml small">目标时长</span>${options('seconds',['15 秒','30 秒','60 秒','90 秒'],duration+' 秒')}${btn('shots','Sparkles',p.shots.length?'重新生成':'生成分镜','primary')}</div>
 <div class="table">${p.shots.length?`<table><thead><tr><th>时间</th><th>景别与画面</th><th>旁白 / 字幕</th><th>剪辑建议</th></tr></thead><tbody>${p.shots.map((r,i)=>`<tr><td>${clock(i*duration/p.shots.length)} – ${clock((i+1)*duration/p.shots.length)}</td>${r.map((s,j)=>`<td><textarea aria-label="分镜${i+1} 第${j+1}列" data-shot="${i}-${j}">${esc(s)}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table>`:'<p class="empty">选择时长后，基于当前新闻稿或采访摘要生成可编辑分镜。</p>'}</div>
 <details><summary>查看脚本来源 · ${p.draft?'当前新闻稿':'采访摘要'}</summary><p class="pre">${esc(p.draft||analysis(p).summary)}</p></details></section>`
}
const docs=()=>[...db.docs,...db.projects.map(pr=>({title:pr.title,text:plain(pr),project:pr}))]
function knowledge(){
 return banner('AI 知识库','问答范围包括全部采访和已上传资料',btn('paste','PenLine','粘贴资料','border')+documentPicker('上传资料','Upload'))+
 `<div class="panels reverse"><article class="card col">${toolbar('资料库',tag(docs().length+' 份'))}<div class="scroll pad">${docs().map((d,i)=>`<div class="row doc">${ic(d.project?'Mic':'FileText')}<button data-do="doc:${i}">${esc(d.title)}</button>${d.project?'':btn('removeDoc:'+i,'Trash2','','ml','删除资料',16)}</div>`).join('')}</div><div class="end">支持 TXT、MD、DOCX 和文字版 PDF</div></article>
 <article class="card col">${toolbar('溯源问答',semanticSwitch()+btn('clear','RefreshCw','新提问','link'))}<div class="scroll pad">
 ${response?`<h3>${esc(response.q)}</h3>${badge(response.by||'资料检索')}<p class="pre answer">${esc(response.answer)}</p>${hints(response)}${response.hits.length?'<h3>引用来源</h3>':''}
 ${response.hits.map((h,i)=>`<button class="source" data-do="source:${i}"><strong>[${i+1}] ${esc(h.title)} · 第 ${h.n+1} 段</strong><span>${esc(h.text)}</span></button>`).join('')}`:
 `<div class="empty">${ic('MessageSquareText',42)}<h2>向资料库提问</h2><p>仅依据匹配片段回答，可点击引用查看上下文。</p>${btn('suggest','','滨江绿道什么时候开放？','border')}</div>`}</div>
 <div class="pad"><form id="ask"><input id="q" required placeholder="输入你的问题…"><button class="primary" aria-label="提问">${ic('Send')}</button></form></div></article></div>`
}
async function ask(q){
 if(!q.trim())return
 const snippets=docs().flatMap((d,i)=>d.text.split(/\n+/).flatMap(s=>s.match(/.{1,300}/gu)||[]).map((text,n)=>({title:d.title,n,text,i})))
 const ranked=(await searchRank(q,snippets.map(h=>h.text))).filter(r=>matchesIntent(q,r.item))
 const hits=ranked.filter(r=>r.score>=Math.max(2,ranked[0].score*.55)).slice(0,4).map(r=>snippets[r.i])
 if(!hits.length){
 response={q,answer:'资料中未找到足够的依据。请补充资料或换个问法。',hits,by:'未检索到依据 · 未调用模型'}
 render();return
 }
 await withAI('溯源问答',async opts=>{
 const next=api?await answerQuestion(q,hits,api,opts):{answer:hits.map(({text},i)=>{
 const chunks=text.replace(/^[^：]{1,12}：/,'').match(/[^。！？]+[。！？]?/g)?.filter(s=>s&&matchesIntent(q,s))||[]
 return (rank(q,chunks)[0]?.item||text)+' ['+(i+1)+']'
 }).join('\n'),hits}
 if(opts.signal.aborted)return
 response={q,...next,by:attribution()};render()
 if(innerWidth<=800)requestAnimationFrame(()=>$('.answer')?.scrollIntoView({block:'center'}))
 })
}
function showDoc(i,h){
 const doc=docs()[i];if(!doc)return
 const text=esc(doc.text)
 modal(esc(doc.title),`<div class="pre paper">${h?text.replace(esc(h.text),x=>'<mark>'+x+'</mark>'):text}</div>`,doc.project?btn('project:'+doc.project.id,'ArrowRight','进入采访','primary'):'')
 $('dialog mark')?.scrollIntoView({block:'center'})
}
function showAsset(i){
 const a=latestResults[i]
 if(a.project)return switchProject(a.project)
 modal(esc(a.title),a.image?pic(a.image,'large')+'<p>AI 生成示意图 · '+esc(a.text)+'</p>':'<p class="pre paper">'+esc(a.text)+'</p>',a.image?btn('image:'+a.image,'Download','下载图片','primary'):btn('page:5','LibraryBig','前往知识库','primary'))
}
async function getImage(i){
 const im=new Image();im.src='./press.jpg';await im.decode()
 const c=document.createElement('canvas');c.width=c.height=412;c.getContext('2d').drawImage(im,i%3*418+3,Math.floor(i/3)*418+3,412,412,0,0,412,412)
 c.toBlob(blob=>download(photos[i-3][0]+'.jpg',blob),'image/jpeg',.97)
}
function download(name,blob){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(typeof blob==='string'?new Blob([blob],{type:'text/plain;charset=utf-8'}):blob)
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
}
async function copy(text){await navigator.clipboard.writeText(text);toast('已复制到剪贴板')}
function useMode(mode){
 api=mode
 try{localStorage.setItem('zm-mode',mode?'ai':'basic')}catch{}
 if(mode?.kind!=='device')runtime.release()
 shell()
}
async function readModelState(){
 modelState=await runtime.status()
 const pill=$('.ai-mode span')
 if(pill)pill.textContent=modelLabel()
 return modelState
}
function cancelTask(){
 if(activeTask){activeTask.abort();activeTask=null}
}
dialog.addEventListener('cancel',cancelTask)
async function withAI(task,work,allowDownload=false){
 if(activeTask)return
 releaseSpeech()
 if(!api)return work({signal:new AbortController().signal})
 const ctrl=activeTask=new AbortController()
 const signal=ctrl.signal
 try{
 if(api.kind==='device'&&!allowDownload){
 const state=await readModelState()
 if(signal.aborted)return
 if(state==='missing'||state==='partial'){
 resumeAfterSettings=approved=>withAI(task,work,approved===true)
 settings(true)
 return
 }
 }
 stop()
 modal(task,`<div class="running"><div class="row">${ic('LoaderCircle',20)}<strong>${esc(nameFor(api))}</strong></div>
 <p id="modelProgress" role="status">正在准备…</p><progress max="1"></progress>
 <div class="pre" id="preview" hidden></div></div>
 <p class="small">${api.kind==='device'?(mobileFiles?'本机生成可能需要几分钟，请保持页面打开。':'模型在本机运行，请保持页面打开。'):'正在通过已选择的服务处理本次文本。'}</p>`,btn('cancelAI','','取消','border'),'task-dialog')
 const update=({text,fraction,preview})=>{
 if(signal.aborted||!$('#modelProgress'))return
 $('#modelProgress').textContent=text
 const bar=$('dialog progress')
 if(fraction!=null)bar.value=fraction
 else bar.removeAttribute('value')
 if(preview){$('#preview').hidden=false;$('#preview').textContent=preview.slice(-280)}
 }
 const opts={signal,report:update,allowDownload}
 if(api.kind==='device'){
 await runtime.prepare(signal,update,allowDownload)
 if(signal.aborted)return
 modelState='ready'
 }
 await work(opts)
 if(signal.aborted)return
 if(dialog.classList.contains('task-dialog'))dialog.close()
 shell()
 }catch(e){
 if(signal.aborted||e.name==='AbortError')return
 resumeAfterSettings=approved=>withAI(task,work,approved===true)
 modal('未完成'+task,`<p class="file-error">${esc(String(e.message).slice(0,300))}</p><p class="small">现有内容已保留。可重试或切换模型，工作台不会自动转发到其他服务。</p>`,btn('configure','','切换模式','border')+btn('retryAI','RefreshCw','重试','primary'))
 }finally{if(activeTask===ctrl)activeTask=null}
}
async function generate(){
 await withAI('新闻撰写',async opts=>{
 const result=api?await writeStory(p,style,api,opts):{text:compose(p,style)}
 if(opts.signal.aborted)return
 const {text,...meta}=result
 p.generation={...meta,by:attribution()}
 p.draft=text;checked=false;report=null;p.shots=[];save();go(1)
 if(innerWidth<=800)requestAnimationFrame(()=>$('#draft')?.scrollIntoView({block:'center'}))
 })
}
async function analyze(){
 await withAI('采访摘要',async opts=>{
 const result=api?await summarize(p,api,opts):null
 if(opts.signal.aborted)return
 if(result)p.insight={...result,by:attribution()}
 else delete p.insight
 save();render();toast('摘要已更新')
 if(innerWidth<=800)requestAnimationFrame(()=>$('.insight')?.scrollIntoView({block:'start'}))
 })
}
async function verify(){
 await withAI('智能核稿',async opts=>{
 const result=api?await review(p,api,opts):null
 if(opts.signal.aborted)return
 issues=result?.checks||preliminary(p)
 report=result?{...result,by:attribution()}:null
 checked=true;render()
 if(innerWidth<=800)requestAnimationFrame(()=>$('#results')?.scrollIntoView({block:'center'}))
 })
}
// Put the actual, tappable file input inside the active modal/surface.
// Unfiltered Android/iOS document pickers handle files with a missing MIME type.
const mobileFiles=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const docTypes='.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
function picker(kind,label,inside,cls='',accept='',multiple=false){
 return `<label class="picker ${cls}">${inside}<input type="file" aria-label="${label}" data-file="${kind}" ${accept?'accept="'+accept+'"':''} ${multiple?'multiple':''}></label>`
}
function documentPicker(title,icon){
 return picker('upload',title,ic(icon)+title,'primary',mobileFiles?'':docTypes,true)
}
const titleField=(s='',label='项目名称')=>`<label>${label}<input maxlength="70" id="title" value="${esc(s)}" placeholder="请输入名称"></label>`
let pickedAudio=null
function newProject(){
 stop();pickedAudio=null;pendingFile=null
 const primary=picker('import','从文件导入',ic('FolderOpen',25)+'<strong>从文件导入</strong><span>'+(mobileFiles?'在系统文件中勾选录音或文稿':'选择录音或文稿，也可拖入文件')+'</span>','drop',
  mobileFiles?'':docTypes+',audio/*,.m4a,.webm,.aac,.wav,.mp3,.mp4,.flac,.ogg,.opus,.amr,.3gp')
 const alternate=picker('audio','从音频库选择',ic('Headphones',17)+'从音频库选择','border','audio/*')
 modal('导入采访素材',`<div class="file-zone">${primary}<div class="row alternatives">${alternate}<button class="link" data-do="pickerHelp">选录音时只播放？</button></div></div>
 <div id="importState" role="status" aria-live="polite"></div>
 <div id="pickerHelp" class="small" hidden><p>请把录音保存到手机的「文件」或「下载」目录，再点「从文件导入」。系统若打开了预览，请点「选取」或勾选文件后确认。</p><p>iPhone 可在语音备忘录中点「分享 → 存储到“文件”」。安卓可在系统文件管理器长按勾选，或改用音频库入口。微信内无法选择时，请用系统浏览器打开。</p></div>
 <div class="small file-note">录音支持 MP3、WAV、M4A、WebM 等，最长 30 分钟、100 MB。文稿支持 TXT、MD、DOCX、文字版 PDF。文件保留在本机。</div>
 ${titleField()}<label id="pasteInterview">或直接粘贴采访记录<textarea id="content" rows="4" placeholder="记者：项目有什么新进展？&#10;张明：一期已完成验收。"></textarea></label>`,foot('create','创建项目'),'import-dialog')
}
function fileInfo(file){return file.name+' · '+(file.size>=1048576?(file.size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(file.size/1024))+' KB')}
function importMode(audio){
 dialog.classList.toggle('has-recording',audio)
 $('#pasteInterview').hidden=audio
 $('dialog footer').innerHTML=audio?foot('transcribeFile','开始转写'):foot('create','创建项目')
}
function clearPick(){
 pickedAudio=null
 importMode(false)
 $('#importState').innerHTML=''
 if($('#title').dataset.auto===$('#title').value)$('#title').value=''
}
function audioHeader(bytes){
 const head=new TextDecoder('latin1').decode(bytes)
 return /^ID3|^#!AMR|^OggS|^fLaC|^RIFF....WAVE|^....ftyp/.test(head)||
 (bytes[0]===255&&(bytes[1]&224)===224)||
 (bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163)
}
async function importFile(file){
 const status=$('#importState'),title=$('#title'),content=$('#content')
 if(!status||!dialog.open)return
 pickedAudio=null;importMode(false)
 status.textContent='正在读取 '+file.name
 const busy=$$('dialog input[type=file], dialog footer .primary')
 busy.forEach(el=>el.disabled=true)
 try{
 if(!file.size)throw Error('文件为空，请先下载到手机本地后再选取。')
 // File managers can strip both MIME type and extension when sharing a recording.
 const bytes=new Uint8Array(await file.slice(0,64).arrayBuffer())
 if(!bytes.length)throw Error('无法读取文件，请先把文件下载到手机本地。')
 if(!status.isConnected||!dialog.open)return
 $('#pickerHelp').hidden=true
 const isAudio=audioHeader(bytes)||/^audio\//i.test(file.type)||/\.(webm|wav|mp3|m4a|ogg|mp4|aac|mpga|mpeg|opus|flac|weba|caf|aiff?|amr|3gp|3gpp)$/i.test(file.name)
 if(isAudio){
 if(file.size>100*1024*1024)throw Error('录音超过 100 MB，请分段导入。')
 pickedAudio=file
 importMode(true)
 dialog.scrollTop=0
 }else{
 const text=await extractFile(file)
 if(!status.isConnected||!dialog.open)return
 content.value=text
 }
 if(!title.value||title.value===title.dataset.auto)title.value=title.dataset.auto=file.name.replace(/\.\w+$/,'').slice(0,70)
 status.innerHTML=`<div class="received">${ic(isAudio?'FileAudio':'FileText',23)}<div><strong>${isAudio?'录音已导入':'已读取文稿'}</strong><span>${esc(fileInfo(file))}</span></div>${isAudio?btn('clearFile','X','','ml','移除录音'):''}</div>`+(isAudio?'<p class="small">点「开始转写」创建采访项目。首次加载中文语音模型和运行组件约 104 MB，录音留在本机。</p>':'')
 }catch(e){
 status.innerHTML='<p class="file-error">'+esc(e.name==='NotReadableError'?'无法读取该文件，请先保存到手机本地再导入。':e.message)+'</p>'
 }finally{busy.forEach(el=>el.disabled=false)}
}
document.addEventListener('cancel',e=>{
 if(!mobileFiles||!e.target.matches('input[data-file]'))return
 if(e.target.dataset.file==='upload')return toast('未选中文档，请从系统「文件」中选择资料')
 const help=$('#pickerHelp')
 if(help&&!pickedAudio)help.hidden=false
},true)
document.addEventListener('change',e=>{
 const t=e.target
 if(!t.matches('input[data-file]'))return
 const files=Array.from(t.files||[])
 t.value=''
 if(!files.length)return
 run(()=>t.dataset.file==='upload'?addDocs(files):importFile(files[0]))
})
for(const name of ['dragover','drop'])dialog.addEventListener(name,e=>{
 if(!dialog.open||!$('#importState')||!e.dataTransfer?.types.includes('Files'))return
 e.preventDefault()
 if(name==='drop'&&e.dataTransfer.files.length)run(()=>importFile(e.dataTransfer.files[0]))
})
async function addDocs(files){
 const more=[],errors=[]
 const progress=document.createElement('div')
 progress.className='file-progress';progress.role='status'
 $('main .heading').after(progress)
 const inputs=$$('input[data-file=upload]')
 inputs.forEach(el=>el.disabled=true)
 for(const file of files){
 progress.textContent='正在读取 '+file.name
 try{
 const text=await extractFile(file)
 if(db.docs.some(d=>d.title===file.name&&d.text===text)||more.some(d=>d.title===file.name&&d.text===text))errors.push(file.name+' 已在资料库中')
 else more.push({title:file.name,text})
 }catch(e){errors.push(file.name+' · '+e.message)}
 }
 inputs.forEach(el=>el.disabled=false);progress.remove()
 if(more.length){db.docs.unshift(...more);save();response=null;tab=0;query='';if([3,5].includes(page))render()}
 if(errors.length)modal(more.length?'已添加 '+more.length+' 份资料':'导入提示',`<p class="pre">${esc(errors.join('\n'))}</p>`,btn('close','','知道了','primary'))
 else toast(published?'已添加 '+more.length+' 份资料':'已读取资料，存储空间不足，仅本次可用')
}
let recorder,recorded,timer
async function record(){
 stop()
 modal('开始录音',`<p>请先取得受访者同意。录音结束后会在此浏览器内转写普通话，最长 30 分钟，首次加载中文语音模型和运行组件约 104 MB。</p>${titleField('现场采访 '+new Date().toLocaleDateString())}<div id="recordState"></div>`,foot('start','允许麦克风并录音'))
}
async function start(){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('此浏览器不支持录音，请导入音频')
 $('dialog footer').innerHTML='请允许使用麦克风…'
 let stream
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch{dialog.close();throw Error('未取得麦克风权限，请检查浏览器设置或导入音频')}
 const release=()=>{stream.getTracks().forEach(t=>t.stop());clearInterval(timer)}
 if(!dialog.open||!$('#recordState'))return release()
 try{
 const rec=recorder=new MediaRecorder(stream),parts=[]
 rec.ondataavailable=e=>parts.push(e.data)
 rec.onstop=()=>{
 release()
 if(!dialog.open||rec!==recorder||!$('#recordState'))return
 recorded=new Blob(parts,{type:rec.mimeType})
 $('dialog footer').innerHTML=btn('audioFile','Download','保存录音','border')+btn('convert','AudioLines','开始转写','primary')
 }
 dialog.onclose=()=>{if(rec.state!=='inactive')rec.stop();release();dialog.onclose=null}
 rec.start(1000)
 const since=Date.now()
 const update=()=>{const t=(Date.now()-since)/1000;if(t>=1799)rec.stop();else if($('#recordState'))$('#recordState').textContent='● 正在录音  '+clock(t)}
 update();timer=setInterval(update,500)
 $('dialog footer').innerHTML=btn('stop','Square','结束录音','primary')
 }catch(e){release();throw e}
}
let pendingFile,candidate
const formatted=lines=>lines.map(([name,,s,t])=>clock(t)+'  '+name+'：'+s).join('\n\n')
function retryDialog(){
 stop()
 modal('重新转写录音',`<p>使用已保存的原录音，按停顿重新识别。先预览，再决定是否采用。现有新闻稿和分镜都会保留。</p>
 <p class="small">首次加载中文模型及运行组件约 104 MB，建议使用 Wi-Fi。识别在本机进行，录音不上传。</p>`,foot('retryRecording','开始重新转写'))
}
async function retryRecording(){
 const target=p
 const stored=await media(target.id).catch(()=>null)
 if(!dialog.open||p!==target||!dialog.querySelector('[data-do=retryRecording]'))return
 if(!stored){
 modal('找不到原录音','<p>这个浏览器没有保存可用的原录音。当前文稿已保留，你可以编辑校对，或将原录音重新导入为新项目。</p>',btn('edit','PenLine','编辑文稿','border')+btn('new','Upload','重新导入','primary'))
 return
 }
 await processAudio(stored.original||stored,p.title,p)
}
function previewTranscript(target,result){
 candidate={target,result}
 const info=result.audio.recognition
 const count=(info.missed?.length||0)+(info.uncertain?.length||0)
 modal('预览新转写',`<p class="small">${esc(info.engine)} · ${result.lines.length} 段${count?' · '+count+' 处需回听':''}。采用后可查看上一版。${info.engine==='Whisper 兼容模式'?'兼容模式在噪声下容易出错，请回听核对。':'请核对说话人和专名。'}</p>
 <div class="paper transcript-preview">${result.lines.map(([name,,s,t])=>`<p><time>${clock(t)}</time>${esc(s)}</p>`).join('')}</div>
 <details><summary>对照当前文稿</summary><p class="pre paper">${esc(formatted(target.lines))}</p></details>`,btn('close','','保留当前稿','border')+btn('adopt','Check','采用新文稿','primary'),'wide version')
}
function previousVersion(){
 const previous=p.previousTranscript
 if(!previous)return
 modal('查看上一版文稿',`<p class="small">这是替换前的转写记录。恢复后，当前版本也会保留，仍可切换回来。</p><div class="paper pre transcript-preview">${esc(formatted(previous.lines))}</div>`,btn('close','','返回','border')+btn('restoreTranscript','RotateCcw','恢复此版','primary'),'wide version')
}
function commitTranscript(restore){
 if(restore?!p.previousTranscript:!candidate||candidate.target!==p)return
 const updated={...p,audio:{...p.audio}}
 if(restore)swapTranscript(updated)
 else replaceTranscript(updated,candidate.result)
 const next={...db,projects:db.projects.map(x=>x===p?updated:x)}
 try{localStorage.setItem('zm-v1',JSON.stringify(next))}catch{
 modal('未替换原文稿','<p>浏览器没有足够空间保留两个版本。可先下载待采用的文字，原文稿和录音都不会被替换。</p>',btn('close','','返回','border')+btn('exportPending','','下载文稿','primary'))
 candidate={target:p,result:updated}
 return
 }
 candidate=null;db=next;p=updated;published=true
 response=null;checked=false;issues=[];report=null;at=0;lastIndex=-1
 dialog.close();go(0)
 toast(restore?'已恢复上一版文稿':p.draft?'文稿已更新，原新闻稿已保留，请重新核稿':'已采用新文稿，可查看上一版')
}
async function processAudio(file,title,existing=null){
 stop();pendingFile=file
 const ctrl=new AbortController()
 modal('录音转写',`<div class="running"><div class="row">${ic('LoaderCircle',20)}<strong>${esc(title.trim()||'现场采访')}</strong></div><p id="progress" role="status">正在读取音频…</p><progress aria-label="录音转写"></progress></div><p class="small">正在本机处理，请保持页面打开。${existing?'完成后可预览，当前文稿不会被自动替换。':'识别完成后会自动创建项目。'}</p>`,btn('close','','取消','border'))
 dialog.onclose=()=>{ctrl.abort();dialog.onclose=null}
 try{
 if(mobileFiles){embeddingWorker?.terminate();embeddingWorker=null;await runtime.release()}
 if(ctrl.signal.aborted)return
 const result=await transcribe(file,(s,fraction)=>{
 if(ctrl.signal.aborted||!$('#progress'))return
 $('#progress').textContent=s
 const bar=$('dialog progress')
 if(fraction==null)bar?.removeAttribute('value')
 else if(bar)bar.value=fraction
 },ctrl.signal)
 if(ctrl.signal.aborted)return
 if(existing){
 dialog.onclose=null;pendingFile=null
 if(p===existing)previewTranscript(existing,result)
 return
 }
 const pr=make({title:title.trim()||'现场采访',...result})
 const retained=await media(pr.id,result.playback?{original:file,playback:result.playback}:file)
 if(ctrl.signal.aborted){await media(pr.id,null);return}
 if(!retained)pr.temporaryAudio=true
 dialog.onclose=null;pendingFile=pickedAudio=recorded=null;create(pr)
 if(!retained)modal('已转写，录音仅本次可用','<p>此设备无法持久保存录音。刷新前可导出原录音和文稿。</p>',btn('raw','Download','保存原录音','border')+btn('txt','Download','保存文稿','primary'))
 }catch(e){
 if(ctrl.signal.aborted)return
 dialog.onclose=null
 modal('转写未完成','<p>'+esc(e.message)+'</p><p>手机录音请优先用 M4A、MP3 或 WAV。无法解码时可以先用系统录音机导出，也可导入文字记录。</p>',btn('audioFile','Download','下载原录音','border')+btn('new','Upload','重新导入','primary'))
 }
}
function create(pr){db.projects.unshift(pr);switchProject(pr);toast('已创建采访项目')}
let objectURL
async function loadMedia(){
 audio.removeAttribute('src');if(objectURL)URL.revokeObjectURL(objectURL)
 peaks=p.audio?.peaks||null
 if(p.audio){
 const pr=p,blob=await media(pr.id)
 if(pr!==p)return
 if(blob){objectURL=URL.createObjectURL(blob.playback||blob);audio.src=objectURL}
 else toast('录音未保留，文稿仍可使用')
 }
}
function switchProject(pr){
 dialog.close();stop();p=pr;db.active=p.id;at=0;lastIndex=-1;duration=p.duration||30
 db.projects=[p,...db.projects.filter(other=>other!==p)]
 checked=false;report=null;response=null;issues=[];run(loadMedia);save();go(0)
}
function edit(){
 modal('编辑转写文稿',`<p class="small">每行一个发言段，格式为「发言人：内容」。保存后会更新分析，已写稿件保留。</p><textarea rows="12" id="content">${esc(plain(p))}</textarea>`,foot('apply','保存修改'),'wide')
}
function settings(continueTask=false){
 if(!continueTask)resumeAfterSettings=null
 const custom=api?.kind==='custom'
 const statusText=({bundled:'已包含离线模型，可直接启动。',cached:'模型已缓存，启动时会验证文件。',ready:'千问正在本机运行。',partial:'发现未完成的下载，可断点续传。'})[modelState]||'首次下载约 397 MB 模型，另需加载运行组件，建议使用 Wi-Fi。'
 const needsDownload=['partial','missing'].includes(modelState)
 const goLabel=(needsDownload?(modelState==='partial'?'续传':'下载'):'启用')+(continueTask?'并继续':'本机模型')
 modal(continueTask?'选择 AI 模型':'工作台设置',`<p class="small">${continueTask?'为当前操作选择处理方式。':'当前模式 · '+esc(nameFor(api))} 撰稿、摘要、核稿和问答共用这一设置。</p>
 <section class="model-option device">
 <div class="row">${ic('HardDrive',19)}<h3>千问 3 · 0.6B</h3>${badge('免费 · 免密钥')}</div>
 <p>${statusText} 采访和文档留在本机。${mobileFiles?'手机生成可能需要几分钟，请保持页面打开。':''}小模型可能遗漏或改写事实，请核对原文。</p>
 <div class="row wrap">${btn('device',needsDownload?'Download':'Sparkles',goLabel,'primary')}
 ${['ready','cached','partial'].includes(modelState)?btn('forgetWeights','Trash2','清除缓存','mutedBtn'):''}</div>
 </section>
 <section class="model-option"><details ${api?.kind==='cloud'?'open':''}><summary>免费云端 · OpenRouter</summary>
 <p>无需下载模型。使用 <a href="https://openrouter.ai/openrouter/free" target="_blank" rel="noopener noreferrer">免费模型路由</a>，由服务商选择可用模型，可能限流。仅使用你自己的临时密钥。</p>
 <p>启用后，任务文本会发送至 OpenRouter 及其模型提供方。请勿用于未授权的敏感资料。</p>
 <label>临时 API Key <a class="link" href="https://openrouter.ai/settings/keys" target="_blank" rel="noopener noreferrer">获取密钥 ↗</a><input type="password" id="cloudKey" placeholder="仅当前页面使用" autocomplete="off"></label>
 ${btn('freeCloud','Sparkles',continueTask?'连接并继续':'启用免费云端','primary')}</details></section>
 <section class="model-option"><details id="custom" ${custom?'open':''}><summary>自定义模型接口</summary>
 <p>仅使用可信的 Chat Completions 接口。相关文本将发送至下方地址，价格由你选择的服务商决定。</p>
 <label>完整接口地址<input type="url" id="url" placeholder="https://…/v1/chat/completions" value="${custom?esc(api.url):''}"></label><label>模型名称<input id="model" value="${custom?esc(api.model):''}"></label><label>临时密钥<input id="key" type="password" autocomplete="off" placeholder="仅当前页面使用"></label>
 ${btn('connect','Link',continueTask?'启用并继续':'启用自定义接口','primary')}</details></section>
 <p class="small">基础模式仅使用提取、规则与模板。云端密钥不会保存，刷新后恢复本机模型。项目仅保存在当前浏览器。</p>
 <div class="row wrap preferences"><a href="/" class="link">返回首页 ↗</a>${btn('local','',continueTask?'用基础模式继续':'切换到基础模式','border ml')}</div>`,'','models')
}
async function activate(choice){
 const next=resumeAfterSettings;resumeAfterSettings=null
 useMode(choice)
 dialog.close()
 dialog.querySelectorAll('input[type=password]').forEach(el=>el.value='')
 if(choice?.kind==='device'){
 // Explicit user gesture grants the one-time model download. Cache use needs no further download.
 const after=async()=>{render();toast('千问 3 已就绪，点击「生成摘要」即可体验')}
 if(next)return next(true)
 await withAI('启动本机模型',after,true)
 }else{
 if(next)return next()
 render();toast('当前模式 · '+nameFor(choice))
 }
}
function guide(){
 modal('使用指南',`<div class="paper"><h3>本机免费模型</h3><p>点顶部的「免费 AI」选择千问，或直接点「生成摘要」。首次使用需下载模型，后续可复用缓存。在线版通过本站、魔搭社区、npmmirror 等加载静态资源，录音和文字在本机处理。基础模式只做原文提取和规则比对。</p><h3>01　采访与分析</h3><p>示例项目、头像和图片为虚构演示。播放示例或文本时使用浏览器中文朗读，波形和时间为估算。导入录音后可听原声。遇到重复或错字，可在转写文稿中点「重新转写」，预览后采用新文稿，也可恢复上一版。点击时间或要点定位，书签标记重点。</p><h3>02　撰稿与核对</h3><p>从采访生成初稿，修改稿件中的数字、人物或地点后运行核稿，查看并引用原文。核稿同时显示模型意见和原文比对结果，发布前仍需人工复核。</p><h3>03　检索与视频</h3><p>在素材检索中输入场景描述。短视频助手可以编辑每个镜头、下载 CSV 分镜表和 SRT 字幕。</p><h3>04　资料溯源</h3><p>上传资料后，在知识库提问。点击引用查看原段落。默认由千问依据检索结果作答。没有匹配依据时不生成答案。可开启语义检索。</p></div>`,btn('close','','知道了','primary'))
}
function projectDialog(){
 modal('全部项目',`<div class="paper">${db.projects.map(pr=>`<div class="row">${projectList([pr])}${btn('remove:'+pr.id,'Trash2','','ml','删除项目')}</div>`).join('')}</div>`,btn('reset','RotateCcw','恢复示例','border')+btn('new','Plus','新建项目','primary'))
}
function changed(){checked=false;p.shots=[];save()}
function requireText(s){if(!s.trim())throw Error('请填写完整内容');return s.trim()}
const value=id=>$(id).value.trim()
const run=async f=>{try{await f()}catch(e){if(e.name!=='AbortError')toast(e.message||'操作未完成')}}
function confirmAction(title,desc,act){modal(title,'<p>'+desc+'</p>',foot(act,'确认'))}
async function act(key,n,el){
 const i=+n
 switch(key){
 case 'sidebar':document.body.classList.toggle(innerWidth<=900?'mobile':'collapsed');break
 case 'page':dialog.close();go(i);break
 case 'settings':await readModelState();settings();break
 case 'guide':guide();break
 case 'local':await activate(null);break
 case 'device':await activate(localModel);break
 case 'freeCloud':{
 const key=requireText(value('#cloudKey'))
 if(!/^sk-or-[A-Za-z0-9_-]+$/.test(key))throw Error('请输入有效的 OpenRouter 密钥')
 await activate({...freeCloud,key});break}
 case 'configure':await readModelState();settings(true);break
 case 'retryAI':{const next=resumeAfterSettings;resumeAfterSettings=null;dialog.close();if(next)await next();break}
 case 'cancelAI':cancelTask();dialog.close();break
 case 'forgetWeights':confirmAction('清除千问缓存','仅清除本机千问模型缓存。采访、文稿和其他资料将保留。','forgetConfirm');break
 case 'forgetConfirm':await runtime.clearModel();await readModelState();dialog.close();toast('已清除模型缓存');break
 case 'connect':{
 const url=new URL(requireText(value('#url')))
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('请输入 HTTPS 接口地址')
 if(url.password||url.username||url.hash)throw Error('请使用不含用户名、密码或片段的地址')
 await activate({kind:'custom',url:url.href,model:requireText(value('#model')),key:value('#key')});break}
 case 'close':cancelTask();resumeAfterSettings=null;candidate=null;dialog.close();break
 case 'new':newProject();break
 case 'projects':projectDialog();break
 case 'project':switchProject(db.projects.find(t=>t.id===n));break
 case 'remove':confirmAction('删除项目','将删除该项目的录音、文稿与分镜，无法撤销。','delete:'+n);break
 case 'delete':{
 if(db.projects.length===1)throw Error('请保留至少一个项目')
 const pr=db.projects.find(t=>t.id===n)
 if(pr.audio)await media(n,null)
 db.projects=db.projects.filter(t=>t.id!==n);switchProject(db.projects[0]);break}
 case 'reset':confirmAction('恢复示例项目','将重置三个示例项目的编辑内容，自己导入的项目不受影响。','restore');break
 case 'restore':db.projects=[...templates.map(make),...db.projects.filter(t=>!templates.some(ex=>ex.id===t.id))];switchProject(db.projects[0]);break
 case 'rename':modal('重命名项目',titleField(p.title),foot('saveName','保存'));break
 case 'saveName':p.title=requireText(value('#title'));save();dialog.close();render();break
 case 'pickerHelp':$('#pickerHelp').hidden=!$('#pickerHelp').hidden;break
 case 'clearFile':clearPick();break
 case 'retranscribe':retryDialog();break
 case 'retryRecording':await retryRecording();break
 case 'adopt':commitTranscript(false);break
 case 'versions':stop();previousVersion();break
 case 'restoreTranscript':commitTranscript(true);break
 case 'exportPending':if(candidate)download(p.title+'-转写.txt',formatted(candidate.result.lines));dialog.close();candidate=null;break
 case 'listen':seek(i);if(!playing)play();break
 case 'transcribeFile':if(pickedAudio)await processAudio(pickedAudio,value('#title'));break
 case 'create':create(make({title:value('#title')||'未命名采访',lines:parse(requireText(value('#content')))}));break
 case 'record':record();break
 case 'start':await start();break
 case 'stop':recorder.stop();$('#recordState').textContent='录音已结束';break
 case 'convert':dialog.onclose=null;await processAudio(recorded,value('#title'));break
 case 'audioFile':{const blob=$('#recordState')?recorded:pendingFile;download(blob.name||('现场采访.'+(blob.type.includes('mp4')?'m4a':'webm')),blob);break}
 case 'play':playing?stop():play();break
 case 'vol':vol=vol?0:1;el.innerHTML=ic(vol?'Volume2':'VolumeX',21);if(playing)seek(at);break
 case 'seek':seek(starts[i]);if(innerWidth<820)$('[data-i="'+i+'"]')?.scrollIntoView({block:'center'});break
 case 'mark':p.marks=p.marks.includes(i)?p.marks.filter(j=>j!==i):[...p.marks,i];save();$('#lines').innerHTML=transcript();track(false);toast(p.marks.includes(i)?'已标记重点':'已取消标记');break
 case 'marks':onlyMarks=!onlyMarks;render();break
 case 'find':findOpen=!findOpen;term='';render();$('#find')?.focus();break
 case 'edit':stop();edit();break
 case 'apply':{
 const rows=parse(requireText(value('#content')),!!p.audio)
 if(p.audio&&rows.length!==p.lines.length)throw Error('录音文稿请保持原有段数，以保留时间戳')
 p.lines=rows.map((r,j)=>[r[0],p.lines[j]?.[0]===r[0]?p.lines[j][1]:r[1],r[2],...(p.audio?[p.lines[j][3]]:[])])
 if(p.audio)p.audio.recognition={...p.audio.recognition,edited:true}
 p.marks=p.marks.filter(j=>j<rows.length);delete p.insight;checked=false;report=null;response=null;at=0;dialog.close();save();go(0);break}
 case 'download':modal('导出采访','<p>保存转写文稿及时间戳，或下载分析结果。</p>',(p.audio?btn('raw','Download','原录音','border'):'')+btn('summary','Download','分析结果','border')+btn('txt','Download','转写文稿','primary'));break
 case 'raw':{const stored=await media(p.id);if(!stored)throw Error('没有保留原录音，可导出转写文稿。');const f=stored.original||stored;download(f.name||p.title+(f.type.includes('mp4')?'.m4a':'.webm'),f);break}
 case 'txt':download(p.title+'.txt',p.lines.map(([name,,s],j)=>clock(starts[j])+' '+name+'：'+s).join('\n\n'));dialog.close();break
 case 'analyze':await analyze();break
 case 'summary':case 'copyInsight':{
 const a=analysis(p),s=[p.title,a.summary,...a.points.map(([k,t])=>k+'：'+t),a.tags.join(' / ')].join('\n\n')
 if(key==='summary'){download(p.title+'-分析.txt',s);dialog.close()}else await copy(s);break}
 case 'keyword':query=el.textContent;tab=0;go(3);break
 case 'write':if(p.draft)go(1);else await generate();break
 case 'generate':if(p.draft)confirmAction('重新生成初稿','当前稿件和分镜会被替换。','regenerate');else await generate();break
 case 'regenerate':await generate();if(!api)dialog.close();break
 case 'copyDraft':await copy(requireText(p.draft));break
 case 'exportDraft':download(p.title+'-新闻稿.txt',requireText(p.draft));break
 case 'check':requireText(p.draft);await verify();break
 case 'fix':{
 const {word,ref}=issues[i]
 if(!ref||!plain(p).includes(ref))throw Error('请人工核对原文')
 p.draft=p.draft.replace(word,()=>ref);p.generation={by:'已校改'};changed();report=null;issues=preliminary(p);checked=true;render();toast('已替换并重新比对，模型审读请再次核稿');break}
 case 'ignore':issues.splice(i,1);render();break
 case 'tab':tab=i;query=value('#q');render();if(semantic&&query)await searchAssets();break
 case 'semantic':semantic=!semantic;el.outerHTML=semanticSwitch();toast(semantic?'已开启 BGE 语义检索，首次查询加载约 46 MB':'已切换到关键词检索');break
 case 'asset':showAsset(i);break
 case 'image':await getImage(i);break
 case 'paste':modal('粘贴资料',titleField('','资料标题')+'<textarea id="content" rows="9" placeholder="输入资料正文"></textarea>',foot('addDoc','添加到知识库'));break
 case 'addDoc':db.docs.unshift({title:requireText(value('#title')),text:requireText(value('#content'))});response=null;save();dialog.close();render();break
 case 'removeDoc':confirmAction('删除资料','删除后，该资料将从知识库和素材检索中移除。','delDoc:'+i);break
 case 'delDoc':db.docs.splice(i,1);response=null;save();dialog.close();render();break
 case 'doc':showDoc(i);break
 case 'source':{const h=response.hits[i];showDoc(h.i,h);break}
 case 'clear':response=null;render();$('#q').focus();break
 case 'suggest':await ask(el.textContent);break
 case 'shots':if(p.shots.length)confirmAction('重新生成分镜','当前分镜中的编辑内容会被替换。','reshot');else await act('reshot');break
 case 'reshot':p.shots=storyboard(p,duration);p.duration=duration;save();dialog.close();render();break
 case 'srt':case 'csv':{
 if(!p.shots.length)throw Error('请先生成分镜')
 const csv=v=>'"'+(/^[=+\-@]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'
 if(key==='srt')download(p.title+'.srt',subtitles(p.shots,duration))
 else download(p.title+'.csv','\ufeff开始,结束,景别与画面,旁白字幕,剪辑建议\r\n'+p.shots.map((r,j)=>[clock(j*duration/p.shots.length),clock((j+1)*duration/p.shots.length),...r].map(csv).join(',')).join('\r\n'));break}
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]')
 if(el){const [key,n]=el.dataset.do.split(':');run(()=>act(key,n,el))}
 if(e.target.matches('canvas'))seek(total*e.offsetX/e.target.clientWidth)
})
document.addEventListener('keydown',e=>{if(e.target.matches('canvas')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek(at+(e.key==='ArrowLeft'?-5:5))}})
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='ask')run(()=>ask(value('#q')));else run(searchAssets)})
document.addEventListener('input',({target:t})=>{
 if(t.id==='find'){term=t.value;$('#lines').innerHTML=transcript();track(false)}
 if(t.id==='draft'){p.draft=t.value;checked=false;report=null;if(p.generation){p.generation={by:'已编辑'};$('#draftInfo').textContent='';$('#draftBy').textContent='已编辑'}$('#words').textContent=p.draft.length;if($('#results')){$('#results').closest('article').querySelector('.bar .tag')?.remove();$('#results').innerHTML='<p>稿件有更新，请重新核稿。</p>'};save()}
 if(t.dataset.shot){const [i,j]=t.dataset.shot.split('-');p.shots[i][j]=t.value;save()}
})
document.addEventListener('change',({target:t})=>{
 if(t.id==='speed'){rate=+t.value;if(playing)seek(at)}
 if(t.id==='style')style=t.value
 if(t.id==='seconds'){duration=parseInt(t.value);p.duration=duration;save();render()}
})
window.addEventListener('pagehide',()=>{stop();releaseSpeech()})
run(loadMedia);duration=p.duration||30;render();run(readModelState)


let semantic=false,embeddingWorker=null
function semanticSwitch(){
 return btn('semantic','BrainCircuit',semantic?'语义检索已开':'语义检索','switch '+(semantic?'selected':''),'使用 BGE 中文语义检索，首次约 46 MB',16)
}
async function searchRank(q,texts){
 const basic=rank(q,texts)
 if(!semantic||!q||!texts.length)return basic
 const pool=[...new Set([...basic.map(r=>r.i),...texts.keys()])].slice(0,80)
 modal('本地语义检索','<div class="running"><p role="status" id="semanticProgress">正在匹配相关内容，首次使用需加载约 46 MB。</p><progress aria-label="语义模型"></progress></div><p class="small">较长的资料优先匹配相关的 80 个片段。</p>',btn('close','','取消','border'))
 try{
 embeddingWorker??=new Worker(new URL('./semantic.js?v=4',import.meta.url),{type:'module'})
 const scores=await new Promise((resolve,reject)=>{
 dialog.onclose=()=>{embeddingWorker?.terminate();embeddingWorker=null;reject(new DOMException('已取消','AbortError'))}
 embeddingWorker.onmessage=e=>{
 if(e.data.status){
 if($('#semanticProgress'))$('#semanticProgress').textContent=e.data.status
 if($('dialog progress'))$('dialog progress').value=e.data.fraction
 return
 }
 e.data.error?reject(Error(e.data.error)):resolve(e.data.scores)
 }
 embeddingWorker.onerror=e=>reject(Error(e.message))
 embeddingWorker.postMessage({q,items:pool.map(i=>texts[i])})
 })
 const lexical=new Map(basic.map(x=>[x.i,x.score]))
 return pool.map((i,j)=>({i,item:texts[i],score:(lexical.get(i)||0)+Math.max(0,(scores[j]-.48)*32)})).filter(r=>r.score>1.9).sort((a,b)=>b.score-a.score)
 }catch(e){
 if(e.name==='AbortError')throw e
 semantic=false;toast('语义模型加载失败，已使用关键词检索');return basic
 }finally{dialog.onclose=null;dialog.close()}
}
async function searchAssets(){
 query=value('#q')
 if(!query||!semantic)return render()
 const items=assetItems(),scores=await searchRank(query,items.map(d=>d.title+' '+d.text))
 $('#grid').innerHTML=grid(scores)
}
function matchesIntent(q,s){
 if(/预算|资金|经费|造价|投资|耗资|多少钱/.test(q)&&!/预算|资金|经费|造价|投资|耗资|元/.test(s))return false
 if(/何时|什么时候|哪天|几月|日期|时间/.test(q)&&!/年|月|日|点|周|季度|年底|时间|明天|今天|昨天|早上|晚上/.test(s))return false
 if(/全长|多长|几公里|长度/.test(q)&&!/公里|米|长度|全长/.test(s))return false
 if(/进度|完成了多少|百分之/.test(q)&&!/%|进度|百分之|完成/.test(s))return false
 return !/[？?]$/.test(s)
}
