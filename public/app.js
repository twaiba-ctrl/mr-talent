let D,M,A,C,L='',page='board',filter='',timer,stream,screenData,query=''
const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>', '&gt;'),icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons(),btn=(title,fn,cls='')=>`<button type="button" class="${cls}" onclick="${fn}">${title}</button>`,date=t=>t?new Date(t).toLocaleString():'—',person=id=>D.people.find(x=>x.id===id),level=()=>D.levels.find(x=>x.id===L),score=(id,l)=>D.scores.find(s=>s.user===id&&s.level===l)
async function api(action,data={}){let r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})}),x=await r.json();if(!r.ok)throw Error(x.error);return x}
window.onunhandledrejection=e=>alert(e.reason.message)
function form(title,html,submit,fn){modal.innerHTML=`<div class="bar"><h2>${title}</h2>${btn('×','modal.close()','light')}</div><form>${html}<button>${submit}</button></form>`;modal.showModal();modal.querySelector('form').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target);await fn(Object.fromEntries(f),f);modal.close()}}
const field=(label,name,value='',type='text',attrs='required')=>`<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`,tick=(title,n,v,key='yes')=>`<label><input type="checkbox" name="${n}" value="${key}" ${v?'checked':''}> ${esc(title)}</label>`,select=(title,n,opts,v)=>`<label>${title}<select name="${n}">${opts.map(o=>'<option '+(o===v?'selected':'')+'>'+o+'</option>').join('')}</select></label>`
function login(){form('Log in',field('Username','username')+field('Password','password','','password'),'Log in',async b=>{await api('login',b);await go('home')})}
function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;screenData=null}
async function logout(){stop();await api('logout');location.reload()}
async function go(p,l=''){clearInterval(timer);stop();page=p;L=l;D=await api('state');M=D.me;
document.title=D.branding.title+' · '+D.branding.season
document.querySelector('nav img').src=D.branding.logo
document.querySelector('footer').textContent=D.branding.footer
A=M?.role==='Admin';C=M?.role==='Candidate'
actions.innerHTML=M?btn(page==='board'?'Dashboard':'Scoreboard',page==='board'?"go('home')":"go('board')",'plain')+btn('Log out','logout()'):btn(icon('log-in')+'Log in','login()')
if(!M||p==='board'){page='board';board()}else dashboard();icons()}
const initials=n=>esc(n.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())
function ranking(l){let arr=D.people.map(x=>({...x,total:D.scores.filter(s=>s.user===x.id&&(l?l===s.level:D.levels.some(y=>y.id===s.level))&&s.public!=null).reduce((a,s)=>a+s.public,0)})).sort((a,b)=>b.total-a.total);return arr.map(x=>({...x,rank:arr.findIndex(y=>y.total===x.total)+1}))}
let quizRoundId=''
function currentRound(){return (D.quizRounds||[]).find(r=>r.id===quizRoundId)}
function roundPoints(){return currentRound()?.points||D.liveQuiz||{}}
function roundPicker(){
 const options=[{id:'',name:'Round 1'},...(D.quizRounds||[])]
 return '<div class="tools"><label>Quiz round <select onchange="quizRoundId=this.value;board()">'+options.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===quizRoundId?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label>'+(A?btn('+ Add round','addQuizRound()','light'):'')+'</div>'
}
function addQuizRound(){
 form('Add quiz round',field('Round name','name','Round '+((D.quizRounds||[]).length+2),'text','required maxlength=80'),'Create round',async b=>{
   quizRoundId=await api('createRound',{name:b.name})
   await go('board')
 })
}
function quizRanking(overall){
 const rounds=overall?[{candidates:D.quizCandidates,points:D.liveQuiz},...(D.quizRounds||[])]
   :[currentRound()||{candidates:D.quizCandidates,points:D.liveQuiz}]
 const totals=new Map()
 for(const round of rounds){
   for(const uid of round.candidates){
     const cents=Math.round((round.points?.[uid]??0)*100)
     totals.set(uid,(totals.get(uid)??0)+cents)
   }
 }
 const rows=D.people.filter(p=>totals.has(p.id)).map(p=>({...p,total:totals.get(p.id)/100}))
 rows.sort((a,b)=>b.total-a.total)
 return rows.map(x=>({...x,rank:rows.findIndex(y=>y.total===x.total)+1}))
}
function board(){
let quizMode=location.hash==='#quiz',demo=!quizMode&&!D.people.length,levels=demo?[1,2,3].map(id=>({id:String(id),name:'Level '+id})):D.levels
if(quizMode){levels=[{id:'quiz-total',name:'Quiz overall'},{id:'live',name:'Rounds'}];if(!levels.some(x=>x.id===filter))filter='quiz-total'}
else{levels=levels.filter(x=>x.mode!=='MCQ');if(!levels.some(x=>x.id===filter))filter=''}
let rows=demo?['Muhammed Rihan','Adnan Faris','Fathima Zahra','Amal Nizar','Hiba Mariyam','Shamil Ali','Nihal Ahmed','Aysha Noor'].map((name,i)=>({name,rank:i+1,total:[285,270,258,246,238,225,212,204][i]})):ranking(filter)
if(demo&&filter&&filter!=='live')rows=rows.map((x,i)=>({...x,name:rows[(i+ +filter)%8].name,total:Math.floor(x.total/3)}))
if(quizMode)rows=quizRanking(filter==='quiz-total')
rows.forEach((x,i)=>{x.code??=String.fromCharCode(65+i)})
let podium=rows.filter(x=>!x.pending).length>=3&&(demo||rows[0].total>0)?`<div class="pod">${[2,1,3].map(i=>{let x=rows[i-1];return `<div class="place p${i}"><div class="face">${i===1?icon('crown'):''}${quizMode?esc(x.code):initials(x.name)}</div>${quizMode?'Code '+esc(x.code):esc(x.name)}<small><b>${x.total}</b> pts</small><div class="step">${x.rank}</div></div>`}).join('')}</div>`:'<div style="height:100px"></div>'
root.innerHTML=`<div class="hero">${Array.from({length:32},(_,i)=>`<span class="spark" style="left:${i%2?76+i*7%23:i*7%23}%;top:${8+i*37%76}%;color:${['#ffda64','#ff78aa','#9dafff'][i%3]};transform:rotate(${i*47}deg);font-size:${14+i%5*4}px">${i%4?'╸':'✦'}</span>`).join('')}<span class="tag"><em>★</em> &nbsp; ${esc(D.branding.title)} · ${esc(D.branding.season)} &nbsp; <em>★</em></span><h1>${quizMode?'Quiz':'Live'} <em>Scoreboard</em></h1><div class='switch'><a href='#overall' class='${quizMode?'':'active'}'>Overall</a><a href='#quiz' class='${quizMode?'active':''}'>Quiz scores</a></div>${podium}</div><main class="board"><section><div class="bar"><h2>${icon('list-ordered')}Rankings &nbsp;<small class="green">● ${demo?'Sample data':'Live'}</small></h2><div class="tools">${!quizMode?btn(icon('play')+'Watch scoreboard','watchScores()'):''}${A&&(!quizMode||filter==='quiz-total')?btn('Select finalists','selectFinalists()','light'):''}<input id="search" type="search" placeholder="Search name or code…" value="${esc(query)}"></div>${A?btn('Edit branding','editBranding()','light'):''}${quizMode&&A?btn('Choose quiz candidates','chooseCandidates()','light'):''}<div class="tabs">${(quizMode?levels:[{id:'',name:'Overall'},...levels]).map(x=>btn((x.id?'':icon('trophy'))+esc(x.name),`filter='${x.id}';board()`,filter===x.id?'on':'')).join('')}</div>${quizMode&&filter==='live'?roundPicker():''}<div id="list" class="cards"></div></section></main>`
function show(){query=$('search').value;$('list').innerHTML=rows.filter(x=>(x.code+' '+x.name).toLowerCase().includes(query.toLowerCase())).map(x=>'<div class="player"><div class="bar"><span class="badge">'+esc(x.code)+'</span><strong>'+(x.pending?'—':'#'+x.rank)+'</strong></div><h3>'+esc(x.name)+'</h3><div class="total">'+(x.pending?'Pending':x.total+' <small>pts</small>')+'</div>'+(quizMode&&A&&!demo?quizControls(x):'')+'</div>').join('')||(!levels.length&&quizMode?'No quiz levels yet.':'No candidates found.')}
$('search').oninput=show;show();icons()}
function account(i){let x=D.users[i]||{};form(x.id?'Edit profile':'Add profile',(x.id?'':select('Role','role',['Candidate','Judge'],page==='judges'?'Judge':'Candidate'))+(x.role&&x.role!=='Candidate'?'':field('Candidate code (optional)','code',x.code,'text','maxlength=10'))+field('Full name','name',x.name)+field('Username','username',x.username)+field(x.id?'New password (optional)':'Password','password','','password',x.id?'':'required'),'Save',async b=>{await api('user',{...b,id:x.id});await go(({Admin:'admins',Judge:'judges',Candidate:'candidates'})[x.role||b.role])})}
function editLevel(i){let x=D.levels[i]||{};form('Competition level',field('Level name','name',x.name)+select('Question mode','mode',['MCQ','Images + prompts','Scan & upload'],x.mode)+field('Minutes per attempt (0 for unlimited)','minutes',x.minutes||0,'number','min=0 required')+field('Closing date and time (local time)','endsAt',x.endsAt?new Date(x.endsAt-new Date(x.endsAt).getTimezoneOffset()*60000).toISOString().slice(0,16):'','datetime-local',x.endsAt||!x.id?'required':'')+tick('Open to candidates','open',x.open)+tick('Shuffle questions and options','shuffle',x.shuffle)+tick('Allow leaving without monitoring','allow',x.allow)+'<h3>Assigned judges</h3>'+D.users.filter(y=>y.role==='Judge').map(y=>tick(y.name,'judges',x.judges?.includes(y.id),y.id)).join(''),'Save level',async(b,f)=>{await api('level',{...b,endsAt:b.endsAt?new Date(b.endsAt).getTime():null,level:x.id,judges:f.getAll('judges')});await go('levels')})}
function question(i){let q=D.questions[i]||{};form('Question',`<label>Question<textarea required name="text">${esc(q.text)}</textarea></label>`+(level().mode==='MCQ'?`<label>Choices, one per line<textarea required rows="5" name="choices">${esc(q.options?.join('\n'))}</textarea></label>`+field('Marks for this question','max',q.max??1,'number','required min=0.01 step=0.01')+field('Correct choice number','number',(q.correct||0)+1,'number','required min=1'):field('Maximum images (at least one required)','pairs',q.pairs||3,'number','required min=1 max=10')),'Save question',async b=>{await api('question',{...b,id:q.id,level:L,options:b.choices?.split('\n').filter(Boolean)||[],correct:+b.number-1});await go('level',L)})}
function dashboard(){
let l=level(),mine=ranking('').find(x=>x.id===M.id)
root.innerHTML=`<main class="dash"><section class="welcome"><div class="bar"><div><small>${M.role} dashboard</small><h2>${esc(M.name)}</h2></div>${C?'Rank #'+mine.rank+' · '+mine.total+' pts':(A?btn(icon('trophy')+'Edit quiz scores','openQuiz()')+' ':'')+btn(icon('radio')+'Live activity',"go('monitor')")}</div></section>${page==='level'?btn('← All levels',"go('home')")+'<br><br>':''}
${page==='monitor'?'<section id="activity"></section>':l?`<section><div class="bar"><h2>${esc(l.name)}</h2>${!A?btn('+ Question','question()')+(l.mode==='MCQ'?btn('Import MCQs','importMCQs()','light'):''):''}</div>${A?D.questionIds.filter(q=>q.level===L).map((q,i)=>'<article class="bar">Question '+(i+1)+removeButton('question',q.id)+'</article>').join(''):''}${D.questions.map((q,i)=>q.level===L?`<article class="bar">${esc(q.text)}${btn('Edit','question('+i+')','light')}</article>`:'').join('')}</section><section><h2>Submissions & marks</h2>${D.people.map((x,i)=>{let s=score(x.id,L),e=D.entries.find(y=>y.user===x.id&&y.level===L);if(!A&&!e?.submitted)return '';return `<article class="bar"><div>${esc(x.name)}<br><small>${e?.submitted?date(e.submitted):'Awaiting submission'} · ${esc(({sent:'Sent to admin',verified:'Verified',released:'Released'})[s?.stage]||'Draft')} ${s?.points??'—'} · Public ${s?.public??'—'}</small></div><div>${A&&e?.late==='requested'?btn('Approve frozen submission',`lateAction('lateApprove','${L}','${x.id}')`):''} ${!A&&e?.submitted?btn('Review & mark','review('+i+')','light'):''} ${markActions(s,i,e)}</div></article>`}).join('')}</section>`:`${page==='levels'?`<section><div class="bar"><h2>Levels</h2>${A?btn('+ Level','editLevel()'):''}</div>${D.levels.map((x,i)=>{if(!C&&!A&&!x.judges)return '';let e=D.entries.find(y=>y.level===x.id),done=e?.submitted||Date.now()>=Math.min(e?.end||Infinity,x.endsAt||Infinity);return `<article class="bar"><div>${esc(x.name)} · ${esc(x.mode)}<br><small>${x.endsAt?'Ends '+date(x.endsAt)+' · ':''}${x.open?'Open':'Closed'} · ${x.minutes?x.minutes+' min':'Untimed'} · ${x.allow?'Leaving allowed':'Tab exits tracked'} ${C?' · '+(score(M.id,x.id)?.public??'Unreleased')+' pts · Rank #'+ranking(x.id).find(y=>y.id===M.id).rank:''}</small></div><div>${A?btn('Edit','editLevel('+i+')','light')+removeButton('level',x.id):''} ${C?done?e?.submitted?'Submitted':lateControl(x,e):x.open?btn(e?'Resume':'Start','attempt('+i+')'):'':btn('Manage',`go('level','${x.id}')`)}</div></article>`}).join('')||'<p>Levels will appear here.</p>'}</section>`:''}${A&&['admins','judges','candidates'].includes(page)?`<section><div class="bar"><h2>${page==='admins'?'Administrators':page==='judges'?'Judges':'Candidates'}</h2><div class="tools">${btn(icon('download')+'CSV template','template()','light')}${btn(icon('upload')+'Import CSV','bulk()','light')}${btn('+ Profile','account()')}</div></div>${D.users.map((x,i)=>x.role!==({admins:'Admin',judges:'Judge',candidates:'Candidate'})[page]?'':`<article class="bar profile"><span class="avatar">${initials(x.name)}</span><div class="grow"><b>${esc(x.name)}</b><br><small>${x.role} · @${esc(x.username)} ${esc(person(x.id)?.code)}</small></div>${btn('Edit','account('+i+')','light')}${x.role==='Admin'?'':removeButton('profile',x.id)}</article>`).join('')}</section>`:''}`}</main>`
const dash=root.querySelector('.dash')
const sections=[['home','Overview'],['levels','Levels'],...(A?[['judges','Judges'],['candidates','Candidates'],['admins','Administrators']]:[]),...(!C?[['monitor','Live activity']]:[])]
const navigation=document.createElement('aside')
navigation.className='dashboard-nav'
navigation.innerHTML=sections.map(([key,label])=>btn(label,"go('"+key+"')",page===key?'':'light')).join('')+(A?btn('Quiz scores','openQuiz()','light'):'')
dash.prepend(navigation)
if(page==='monitor')monitor()}
function markActions(s,i,entry){
 if(!s||!entry?.submitted)return ''
 const stage=s.stage||'draft'
 if(!A&&stage==='draft')return btn('Send marks to admin',`advanceMarks(${i},'sendMarks')`)
 if(A&&stage==='sent')return btn('Review marks','verifyDialog('+i+')')
 if(A&&stage==='verified')return btn('Release to public',`advanceMarks(${i},'release')`)
 return ''
}
async function advanceMarks(i,action){
 const user=D.people[i].id
 await api(action,{level:L,user,revision:score(user,L)?.revision??0})
 await go('level',L)
}
function verifyDialog(i){
 const user=D.people[i],s=score(user.id,L)
 const details=(s.parts||[]).map(p=>'<article>Question '+esc(p.n)+' · '+esc(p.points)+' / '+esc(p.max)+'</article>').join('')
 form('Verify marks', '<p>'+esc(user.name)+' · '+esc(level().name)+'</p><p>Sent by '+esc(D.users.find(x=>x.id===s.sentBy)?.name||'Assigned judge')+'</p>'+details+'<p>Total: <b>'+esc(s.points)+'</b></p>','Verify marks',()=>advanceMarks(i,'verifyMarks'))
}
async function review(i){let x=D.people[i],data={user:x.id,level:L,revision:score(x.id,L)?.revision??0},e=await api('review',data)
if(level().mode==='MCQ'){
let qs=D.questions.filter(q=>q.level===L),s=score(x.id,L)
return form(esc(x.code+' · '+x.name),'<p>Submitted '+date(e.submitted)+'</p>'+qs.map((original,i)=>{
let q=e.qs?.find(y=>y.id===original.id)||(!e.qs&&original)
if(!q)return ''
return '<article>Q'+(i+1)+' · '+esc(q.text)+'<p>Answer · '+esc(e.answers?.[q.id]??'—')+'<br>Key · '+esc(q.key??original.options[original.correct])+'</p>'+field('Marks out of '+(q.max??1),q.id,s?.parts?.find(p=>p.id===q.id)?.points??e.auto?.[q.id]??0,'number','required min=0 step=0.01 max='+(q.max??1))+'</article>'}).join(''),'Save draft',async marks=>{await api('mark',{...data,marks});await go('level',L)})}
form(esc(x.name),'<p>Submitted '+date(e.submitted)+'</p>'+(e.qs||[]).map(q=>{let a=e.answers?.[q.id];return '<article>'+esc(q.text)+(Array.isArray(a)?a.map(y=>`<p>${esc(y.prompt)}</p><img src="${/^data:image\/(jpeg|png|webp);base64,/.test(y.image)?esc(y.image):''}">`).join(''):'<p>'+esc(a)+'</p>')+'</article>'}).join('')+field('Draft points','points',score(x.id,L)?.points??e.auto??0,'number','required min=0 step=any'),'Save draft',async b=>{await api('mark',{...data,...b});await go('level',L)})}

async function attempt(i){
let l=D.levels[i]
const capture=!l.allow && l.mode==='MCQ' && navigator.mediaDevices?.getDisplayMedia
  ? navigator.mediaDevices.getDisplayMedia({video:true,audio:false}).catch(()=>null):null
let r
try{r=await api('start',{level:l.id})}catch(error){capture?.then(s=>s?.getTracks().forEach(t=>t.stop()));throw error}page='attempt';L=l.id
let end=r.remaining?Date.now()+r.remaining:null
root.innerHTML=`<main><section><div class="bar"><h2>${esc(l.name)}</h2><b id="clock"></b></div>${l.allow?'Leaving allowed.':"Tab exits are tracked. "+(l.mode==='MCQ'?btn('Share screen with admin','share()','light'):'')+' <span id="sharing"></span>'}<form id="quiz">${r.qs.map((q,j)=>`<article><p>${j+1}. ${esc(q.text)}</p>${l.mode==='MCQ'?q.options.map(o=>`<label class="choice"><input type="radio" name="${q.id}" value="${esc(o)}"> ${esc(o)}</label>`).join(''):Array.from({length:q.pairs},(_,k)=>`<label>Image ${k+1}<input type=file accept="image/*" ${l.mode==='Scan & upload'?'capture="environment"':''} name="${q.id+k}"></label>`+(l.mode==='Images + prompts'?field('Prompt '+(k+1),q.id+k+'p','','text',''):'')).join('')}</article>`).join('')}<br><button>${l.mode==='MCQ'?'Submit answers':'Preview submission'}</button></form></section></main>`
const quiz=$('quiz'),status=document.createElement('small')
quiz.prepend(status)
if(capture)capture.then(async s=>{
  if(!s)return
  if(page!=='attempt'||L!==l.id){s.getTracks().forEach(t=>t.stop());return}
  stop();stream=s;video.srcObject=s;await video.play()
  $('sharing').textContent='Sharing';s.getVideoTracks()[0].onended=()=>{stop();if($('sharing'))$('sharing').textContent='Stopped'}
})
const draft=r.draft||{},bindings=new Map()
let queue=Promise.resolve(),sent=false,failed=false
for(const q of r.qs){
  if(l.mode==='MCQ'){
    for(const input of quiz.querySelectorAll('input[type=radio]'))if(input.name===q.id){
      input.checked=draft[q.id]===input.value;bindings.set(input,{question:q.id})
    }
  }else for(let k=0;k<q.pairs;k++){
    const file=quiz.elements.namedItem(q.id+k),prompt=quiz.elements.namedItem(q.id+k+'p'),saved=draft[q.id]?.[k]
    bindings.set(file,{question:q.id,slot:k,field:'image'})
    if(saved?.image){let img=new Image();img.src=saved.image;img.width=100;file.after(img)}
    if(prompt){prompt.value=saved?.prompt||'';bindings.set(prompt,{question:q.id,slot:k,field:'prompt'})}
  }
}
quiz.addEventListener('input',event=>{
  const input=event.target,meta=bindings.get(input)
  if(!meta)return
  const raw=input.type==='file'?input.files[0]:input.value
  if(raw==null)return
  status.textContent='Saving…'
  queue=queue.then(async()=>{
    let value=raw
    if(meta.field==='image'){const img=await createImageBitmap(raw);value=snapshot(img,1200);img.close()}
    await api('draft',{level:l.id,...meta,value})
    if(!meta.field)draft[meta.question]=value
    else{const slots=draft[meta.question]??=[];const item=slots[meta.slot]??={};item[meta.field]=value}
    status.textContent='Saved'
  }).catch(error=>{failed=true;status.textContent='Save failed: '+error.message})
})
async function send(){if(sent)return;sent=true;try{await queue
if(failed){failed=false;throw Error('A change could not be saved. Re-select that answer before submitting.')}
const answers=structuredClone(draft)
if(l.mode!=='MCQ')for(const q of r.qs){
 answers[q.id]=(answers[q.id]||[]).filter(x=>x?.image)
 if(!answers[q.id].length||answers[q.id].some(x=>l.mode==='Images + prompts'&&!x.prompt?.trim()))throw Error('Complete each question before importing.')
}
if(l.mode!=='MCQ'){
  sent=false
  const preview=r.qs.map(q=>'<article><h3>'+esc(q.text)+'</h3>'+answers[q.id].map(item=>'<figure><img alt="Selected answer photo" src="'+item.image+'"><figcaption>'+esc(item.prompt)+'</figcaption></figure>').join('')+'</article>').join('')
  form('Review photos and prompts',preview,'Import and send to judge',async ()=>{
    if(sent)return
    sent=true
    try{await api('submit',{level:L,answers});await go('levels')}catch(err){sent=false;throw err}
  })
  return
}
await api('submit',{level:L,answers});await go('levels')}catch(err){sent=false;throw err}}
$('quiz').onsubmit=e=>{e.preventDefault();send()}
if(end)timer=setInterval(()=>{let s=Math.ceil((end-Date.now())/1000);$('clock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s<=0){clearInterval(timer);for(const el of quiz.elements)el.disabled=true;if(modal.open)modal.close();go('levels')}},200)
beat()}
function snapshot(img,w){let c=document.createElement('canvas');c.width=Math.min(w,img.videoWidth||img.width);c.height=c.width*(img.videoHeight||img.height)/(img.videoWidth||img.width);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.8)}
let video=document.createElement('video')
async function share(){if(stream){stop();$('sharing').textContent='Stopped';return}stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});video.srcObject=stream;await video.play();$('sharing').innerHTML=btn('Stop sharing','share()');stream.getVideoTracks()[0].onended=()=>{stop();if($('sharing'))$('sharing').textContent='Stopped'}}
async function beat(){if(C)await api('beat',{level:L,away:document.hidden,screen:stream&&video.videoWidth?snapshot(video,800):null})}
document.addEventListener('visibilitychange',beat)
async function monitor(){let rows=await api('monitor');if(!$('activity'))return;$('activity').innerHTML='<h2>Candidate activity</h2>'+ (rows.map(x=>{let l=D.levels.find(y=>y.id===x.level);return `<article>${esc(person(x.user)?.name)} · ${esc(l?.name||'Dashboard')} · ${l?.allow?'Monitoring disabled':Date.now()-x.time>12000?'Offline':x.away?'Away':'Online'} ${l&&!l.allow?' · Exits '+x.count:''}<br><small>${date(x.time)}</small>${x.screen&&/^data:image\/jpeg;base64,/.test(x.screen)?'<br><img src="'+esc(x.screen)+'">':''}</article>`}).join('')||'<p>No candidates connected.</p>')}
setInterval(()=>{beat();const dash=root.querySelector('.dash')
const sections=[['home','Overview'],['levels','Levels'],...(A?[['judges','Judges'],['candidates','Candidates'],['admins','Administrators']]:[]),...(!C?[['monitor','Live activity']]:[])]
const navigation=document.createElement('aside')
navigation.className='dashboard-nav'
navigation.innerHTML=sections.map(([key,label])=>btn(label,"go('"+key+"')",page===key?'':'light')).join('')+(A?btn('Quiz scores','openQuiz()','light'):'')
dash.prepend(navigation)
if(page==='monitor')monitor()},3000)
setInterval(async()=>{if(page==='board'&&!modal.open){let d=await api('state');if(page==='board'&&!modal.open&&JSON.stringify(d)!==JSON.stringify(D)){D=d;M=d.me;A=M?.role==='Admin';board()}}},1500)
go('board')

window.onhashchange=()=>{if(page==='board'){filter='';query='';board()}}

function template(){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\ufeffname,username,password,role,code\r\n'],{type:'text/csv;charset=utf-8'}))
 link.download='Mr-Talent-Profiles.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function bulk(){
 modal.innerHTML=`<div class="bar"><h2>Import profiles</h2>${btn('×','modal.close()','light')}</div>
 <p>Fill in one row per Candidate or Judge. Leave the code blank for judges. Candidates without a code get one automatically.</p>
 ${btn(icon('download')+'CSV template','template()','light')}
 <label class="upload">Choose a CSV file<input type="file" id="csvFile" accept=".csv,text/csv"></label>
 <small>Up to 500 new profiles · UTF-8 · 1 MB<br>Keep the file private. It contains passwords.</small>
 <div id="preview" role="status"></div><button id="importNow" disabled>Import profiles</button>`
 modal.showModal();icons()
 const input=$('csvFile'),preview=$('preview'),submit=$('importNow')
 let csv
 input.onchange=async()=>{
  submit.disabled=true;preview.textContent='';let file=input.files[0]
  if(!file)return
  input.disabled=true
  try{
   if(file.size>1000000)throw Error('Choose a file under 1 MB.')
   csv=await file.text()
   let rows=await api('previewCSV',{csv})
   preview.innerHTML='<h3>'+rows.length+' profiles ready</h3><div class="scroll">'+rows.map(x=>'<article><b>'+esc(x.name)+'</b> · '+esc(x.role)+' '+esc(x.code)+'<br><small>@'+esc(x.username)+'</small></article>').join('')+'</div>'
   submit.disabled=false
  }catch(e){preview.textContent=e.message}
  finally{input.disabled=false}
 }
 submit.onclick=async()=>{
  submit.disabled=input.disabled=true;submit.textContent='Importing…'
  try{let n=await api('importCSV',{csv});modal.close();await go('home');alert(n+' profiles created.')}
  catch(e){preview.textContent=e.message;submit.textContent='Import profiles';input.disabled=false}
 }
}
async function openQuiz(){
 filter='live';query=''
 history.replaceState(null,'','#quiz')
 await go('board')
}
function quizControls(x){
 const i=D.people.findIndex(y=>y.id===x.id)
 if(filter!=='live')return ''
 return '<div class="score-steps">'+[1,2,5,7,10].map(n=>btn('−'+n,'changeQuiz('+i+',-'+n+')','subtract')+btn('+'+n,'changeQuiz('+i+','+n+')','add')).join('')+btn('Edit score','editQuiz('+i+')','edit-score')+'</div>'
}
async function changeQuiz(i,delta,points){
 const user=D.people[i].id,previous=roundPoints()[user]??null
 try{
 const round=quizRoundId
 const value=await api('liveQuiz',{round,user,previous,points:points??((previous??0)+delta)})
 if(page==='board'&&quizRoundId===round){roundPoints()[user]=value;board()}
 }catch(err){await go('board');throw err}
}
async function editQuiz(i){
 const x=D.people[i],title=esc(x.code+' · '+x.name)
 const note='<p>Changes appear immediately on this quiz board only.</p>'
 if(filter==='live')return form(title,note+field('Quiz points','points',roundPoints()[x.id]??0,'number','step=0.01 required'),'Update live score',b=>changeQuiz(i,0,+b.points))
 const level=filter,user=x.id,e=await api('review',{level,user})
 const qs=e.qs||D.questions.filter(q=>q.level===level)
 if(!qs.length)return alert('Add quiz questions in Manage first.')
 const parts=score(user,level)?.breakdown||[]
 form(title,note+qs.map(q=>field(esc(q.text)+' / '+(q.max??1),q.id,parts.find(p=>p.id===q.id)?.points??0,'number','required step=0.01 min=0 max='+(q.max??1))).join(''),'Update live marks',async marks=>{
 await api('liveMarks',{level,user,marks});await go('board')
 })
}

function chooseCandidates(){
  const round=filter==='live'?currentRound():null
  form(round?esc(round.name)+' candidates':'Quiz board candidates',D.people.map(p=>tick(p.name,'ids',(round?.candidates||D.quizCandidates).includes(p.id),p.id)).join(''),'Save selection',async (_,fields)=>{
    await api('quizCandidates',{round:round?.id,ids:fields.getAll('ids')})
    await go('board')
  })
}

function removeButton(kind,id){
 return btn('Delete',`removeItem('${kind}','${id}')`,'danger')
}
async function removeItem(kind,id){
 if(!confirm('Delete this '+kind+' permanently? Any associated attempts and scores will also be removed.'))return
 await api('remove',{kind,id});await go(page,L)
}
function lateControl(level,entry){
 if(!entry)return 'Closed'
 if(entry.late==='requested')return 'Awaiting approval'
 const approved=entry.late==='approved'
 return btn(approved?'Submit saved answers':'Request late submission',`lateAction('${approved?'submit':'lateRequest'}','${level.id}')`,'light')
}
async function lateAction(action,level,user){
 await api(action,{level,user});await go(page,L)
}
function importMCQs(){
 form('Import multiple-choice questions','<a href="/mcq-template.csv" download>Download CSV template</a><p>Use two to four choices. Enter the correct choice number (1–4) and marks for each question.</p><label>Question file<input required type="file" name="file" accept=".csv,text/csv"></label>','Import questions',async (_,fields)=>{
 await api('importQuestions',{level:L,csv:await fields.get('file').text()});await go('level',L)
 })
}

function editBranding(){
 const branding=D.branding
 form('Edit website branding',
   field('Website name','title',branding.title)+field('Season','season',branding.season)+
   field('Footer text','footer',branding.footer)+
   '<label>Logo image<input name="logo" type="file" accept="image/png,image/jpeg,image/webp"></label>'+
   '<img class="brand-preview" src="'+esc(branding.logo)+'" alt="Current logo">',
   'Save branding',async (values,fields)=>{
     const file=fields.get('logo')
     let logo=''
     if(file?.size){
       if(file.size>2000000)throw Error('Choose an image under 2 MB.')
       logo=await new Promise((resolve,reject)=>{
         const reader=new FileReader()
         reader.onload=()=>resolve(reader.result)
         reader.onerror=reject
         reader.readAsDataURL(file)
       })
     }
     await api('branding',{title:values.title,season:values.season,footer:values.footer,logo})
     await go('board')
   })
}
