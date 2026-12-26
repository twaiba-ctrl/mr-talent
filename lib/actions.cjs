const {randomUUID:id,scryptSync}=require('node:crypto')
function check(ok,msg='Access denied'){if(!ok)throw Error(msg)}
function hash(p,s=id()){return s+':'+scryptSync(p,s,64).toString('hex')}
module.exports=async function run({req,res,b,d,sessions,live,tries,save}){
let a=b.action,t=req.headers.cookie?.match(/\bsid=([\w-]+)/)?.[1],session=sessions.get(t),now=Date.now(),{users,levels,questions,entries,scores}=d
let u=users.find(x=>x.id===session?.uid&&session.end>now),admin=u?.role==='Admin',candidate=u?.role==='Candidate',judge=u?.role==='Judge'
const out=x=>x,safe=({hash,...x})=>x,find=(arr,key)=>arr.find(x=>x.id===key),can=l=>admin||judge&&l?.judges.includes(u.id)
if(a==='login'){
let ip=req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress,r=tries.get(ip)
if(!r||r.end<now)tries.set(ip,r={n:0,end:now+60000})
check(++r.n<=15,'Try again in one minute')
let x=users.find(x=>x.username===b.username)
check(x&&hash(b.password,x.hash.split(':')[0])===x.hash,'Incorrect username or password')
let token=id();sessions.set(token,{uid:x.id,end:now+28800000});res.setHeader('Set-Cookie','sid='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/');return out(true)}
if(a==='logout'){sessions.delete(t);if(u)live.delete(u.id);return out(true)}
const selected = new Set(d.quizCandidates || [])
const assigned = level => judge && level?.judges.includes(u.id)
const rounds=d.quizRounds||[]
const targetRound=rounds.find(round=>round.id===b.round)
if(a==='finalists'){
  check(admin)
  const eligible=new Set([...selected,...rounds.flatMap(r=>r.candidates)])
  check(Array.isArray(b.ids)&&b.ids.length===10&&new Set(b.ids).size===10&&
    b.ids.every(uid=>eligible.has(uid)&&users.some(x=>x.id===uid&&x.role==='Candidate')),
    'Select ten different candidates from Quiz overall.')
  d.finalists=[...b.ids];save();return true
}
if(a==='createRound'){
  check(admin)
  const name=typeof b.name==='string'?b.name.trim():''
  check(name && name.length<=80,'Enter a round name of up to 80 characters')
  check(!['Round 1',...rounds.map(r=>r.name)].some(n=>n.toLowerCase()===name.toLowerCase()),'Choose a different round name')
  const round={id:id(),name,candidates:[...selected],points:{}}
  d.quizRounds=[...rounds,round]
  save();return round.id
}
if(a==='quizCandidates'){
  check(admin && Array.isArray(b.ids) && b.ids.every(uid=>users.some(x=>x.id===uid && x.role==='Candidate')))
  if(b.round){check(targetRound,'Round unavailable');targetRound.candidates=[...new Set(b.ids)]}
  else d.quizCandidates=[...new Set(b.ids)]
  save()
  return true
}
if(a==='branding'){
  check(admin)
  const {title,season,footer,logo}=b
  check([title,season,footer].every(v=>typeof v==='string'&&v.trim()&&v.length<=160),'Enter valid text')
  check(!logo || typeof logo==='string'&&logo.length<2800000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo),'Choose a PNG, JPEG or WebP under 2 MB')
  d.branding={title:title.trim(),season:season.trim(),footer:footer.trim(),logo:logo||d.branding?.logo||'/season-03.png'}
  save();return true
}
if(a==='state')return out({branding:d.branding||{title:'Mr. Talent',season:'Season 03',footer:'CP Moidheen Haji Memorial · Maniyoor, Paral',logo:'/season-03.png'},finalists:d.finalists||[],quizRounds:rounds.map(r=>({id:r.id,name:r.name,candidates:r.candidates,points:Object.fromEntries(r.candidates.filter(uid=>Object.hasOwn(r.points,uid)).map(uid=>[uid,r.points[uid]]))})),quizCandidates:[...selected],liveQuiz:Object.fromEntries(Object.entries(d.liveQuiz||{}).filter(([uid])=>selected.has(uid))),me:u&&safe(u),people:users.filter(x=>x.role==='Candidate').map(({id,name,code},i)=>({id,name,code:code||"C"+(i+1)})),levels:levels.map(l=>can(l)?l:{id:l.id,name:l.name,open:l.open,allow:l.allow,mode:l.mode,minutes:l.minutes,endsAt:l.endsAt}),scores:scores.filter(s=>can(find(levels,s.level)) || s.public!=null).map(s=>can(find(levels,s.level))?s:{level:s.level,user:s.user,public:s.public}),users:admin?users.map(safe):[],questionIds:admin?questions.map(({id,level})=>({id,level})):[],questions:questions.filter(q=>assigned(find(levels,q.level))),entries:entries.filter(e=>can(find(levels,e.level))||candidate&&e.user===u.id).map(({answers,draft,qs,auto,...e})=>e)})
check(u,'Sign in again')
let l=find(levels,b.level),e=entries.find(x=>x.level===b.level&&x.user===u.id)
const deadline = Math.min(l?.endsAt || Infinity,e?.end || Infinity)
if(a==='remove'){
  check(admin)
  if(b.kind==='profile'){
    const profile=find(users,b.id)
    check(profile && profile.role!=='Admin')
    d.users=users.filter(x=>x!==profile)
    d.entries=entries.filter(x=>x.user!==b.id)
    d.scores=scores.filter(x=>x.user!==b.id)
    d.quizCandidates=(d.quizCandidates||[]).filter(x=>x!==b.id)
    for(const r of rounds){r.candidates=r.candidates.filter(uid=>uid!==b.id);delete r.points[b.id]}
    d.finalists=(d.finalists||[]).filter(uid=>uid!==b.id)
    if(d.liveQuiz)delete d.liveQuiz[b.id]
    for(const level of levels)level.judges=level.judges.filter(x=>x!==b.id)
    for(const [key,value] of sessions)if(value.uid===b.id)sessions.delete(key)
    live.delete(b.id)
  }else if(b.kind==='level'){
    check(find(levels,b.id))
    d.levels=levels.filter(x=>x.id!==b.id)
    for(const key of ['questions','entries','scores'])d[key]=d[key].filter(x=>x.level!==b.id)
  }else{
    check(b.kind==='question' && find(questions,b.id))
    check(!entries.some(x=>x.qs.some(q=>q.id===b.id)),'This question belongs to an existing attempt.')
    d.questions=questions.filter(q=>q.id!==b.id)
  }
  save();return true
}
if(a==='importQuestions'){
  check(assigned(l) && l.mode==='MCQ')
  const rows=require('./mcq.cjs')(b.csv)
  questions.push(...rows.map(row=>({...row,id:id(),level:l.id})))
  save();return rows.length
}
if(a==='draft'){
  check(candidate && l?.open && e && !e.submitted && now<deadline,'Attempt closed')
  const q=find(e.qs,b.question)
  check(q)
  const draft=e.draft??={}
  if(l.mode==='MCQ'){check(q.options.includes(b.value));draft[q.id]=b.value}
  else{
    check(Number.isInteger(b.slot)&&b.slot>=0&&b.slot<q.pairs)
    const slots=draft[q.id]??=[]
    const slot=slots[b.slot]??={}
    if(b.field==='image'){check(typeof b.value==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.value));slot.image=b.value}
    else{check(b.field==='prompt'&&typeof b.value==='string');slot.prompt=b.value}
  }
  check(Buffer.byteLength(JSON.stringify(draft))<3800000,'Attempt images are too large. Choose smaller photos.')
  save();return true
}
if(a==='lateRequest'||a==='lateApprove'){
  const target=a==='lateApprove'?entries.find(x=>x.level===l?.id&&x.user===b.user):e
  check(target && !target.submitted && now>=Math.min(l?.endsAt||Infinity,target.end||Infinity))
  if(a==='lateRequest'){check(candidate && !target.late);target.late='requested'}
  else{check(admin && target.late==='requested');target.late='approved'}
  save();return true
}
if(a==='liveQuiz'){
check(admin&&find(users,b.user)?.role==='Candidate')
check(b.round?targetRound?.candidates.includes(b.user):selected.has(b.user),'Candidate is not in this round')
const live=targetRound?targetRound.points:(d.liveQuiz??={})
const previous=live[b.user]??null
check(previous===b.previous,'Score changed. Refresh the board and try again.')
check(typeof b.points==='number'&&Number.isFinite(b.points)&&Math.abs(b.points)<=1000000,'Enter valid quiz points')
live[b.user]=Math.round(b.points*100)/100
try{save()}catch(err){if(previous===null)delete live[b.user];else live[b.user]=previous;throw err}
return out(live[b.user])
}
if(admin&&['previewCSV','importCSV'].includes(a)){
const validate=()=>require('./profiles.cjs')(b.csv,users)
let rows=validate()
if(a==='previewCSV')return out(rows.map(({password,...profile})=>profile))
const derive=require('node:util').promisify(require('node:crypto').scrypt)
const batch=[]
for(let {password,...profile} of rows){
let salt=id()
batch.push({...profile,id:id(),hash:salt+':'+(await derive(password,salt,64)).toString('hex')})
}
check(sessions.get(t)===session&&session.end>Date.now())
check(JSON.stringify(validate())===JSON.stringify(rows),'Profiles changed. Preview the file again.')
users.push(...batch)
try{save()}catch(err){users.splice(-batch.length);throw err}
return out(batch.length)
}else if(a==='user'&&admin){
let x=find(users,b.id)
check(b.name.trim()&&b.username.trim()&&!users.some(y=>y!==x&&y.username===b.username),'Check name and unique username')
check(x||['Judge','Candidate'].includes(b.role)&&b.password,'Choose a role and password')
let obj={name:b.name,username:b.username}
if((x?.role||b.role)==='Candidate'){
let list=users.filter(y=>y.role==='Candidate'),i=x?list.indexOf(x):list.length
obj.code=b.code?.trim().toUpperCase()||x?.code||'C'+(i+1)
check(obj.code.length<=10&&!list.some((y,j)=>y!==x&&(y.code||'C'+(j+1))===obj.code),'Choose a unique candidate code')}
if(b.password){obj.hash=hash(b.password);for(let [key,v] of sessions)if(v.uid===x?.id&&key!==t)sessions.delete(key)}
if(x)Object.assign(x,obj);else users.push({...obj,id:id(),role:b.role})
}else if(a==='level'&&admin){
check(b.name.trim()&&+b.minutes>=0&&Number.isFinite(+b.minutes))
check(!l||b.mode===l.mode||!questions.some(q=>q.level===l.id),'Mode locked while questions exist')
check(!b.endsAt || Number.isFinite(b.endsAt),'Invalid closing time')
let obj={endsAt:b.endsAt||null,name:b.name,mode:b.mode,minutes:+b.minutes,allow:!!b.allow,open:!!b.open,shuffle:!!b.shuffle,judges:b.judges}
if(l)Object.assign(l,obj);else levels.push({...obj,id:id()})
}else if(a==='beat'&&candidate){
let old=live.get(u.id),away=l&&!l.allow&&b.away
live.set(u.id,{user:u.id,level:l?.id,time:now,away:!!away,count:l&&!l.allow?(old?.level===l.id?old.count:0)+Number(away&&!old?.away):0,screen:l&&!l.allow?b.screen:null});return out(true)
}else if(a==='monitor'&&(admin||judge))return out([...live.values()].filter(x=>can(find(levels,x.level))).map(x=>({...x,screen:admin&&now-x.time<10000?x.screen:null})))
else if(assigned(l)&&a==='question'){
let q=find(questions,b.id)
check(!q||q.level===l.id)
check(b.text.trim()&&(l.mode!=='MCQ'||b.options.length>=2&&b.options[+b.correct]),'Check question and choices')
check(l.mode==='MCQ'?Number.isFinite(+(b.max??1))&&+(b.max??1)>0&&new Set(b.options).size===b.options.length:Number.isInteger(+b.pairs)&&+b.pairs>=1&&+b.pairs<=10,'Check marks, image limit or duplicate choices')
let obj={max:+(b.max??1),level:l.id,text:b.text,options:b.options,correct:+b.correct,pairs:+b.pairs}
if(q)Object.assign(q,obj);else questions.push({...obj,id:id()})
}else if(l&&candidate&&l.open&&a==='start'){
check(now<deadline,'Level has ended')
if(!e){
let qs=structuredClone(questions.filter(q=>q.level===l.id))
check(qs.length,'No questions yet')
for(let q of qs)q.key=q.options[q.correct];if(l.shuffle){qs.sort(()=>Math.random()-.5);for(let q of qs)q.options.sort(()=>Math.random()-.5)}
entries.push(e={level:l.id,user:u.id,start:now,end:l.minutes?now+l.minutes*60000:null,qs});save()}
check(!e.submitted&&(!e.end||now<e.end),'Attempt finished')
return out({qs:e.qs.map(({correct,key,...q})=>q),draft:e.draft||{},remaining:Math.min(l.endsAt||Infinity,e.end||Infinity)-now})
}else if(a==='submit'&&candidate&&l&&e&&!e.submitted){
const late=now>=deadline
check(late?e.late==='approved':l.open,'Attempt closed')
if(late){
  b.answers=structuredClone(e.draft||{})
  if(l.mode!=='MCQ')for(const q of e.qs)b.answers[q.id]=(b.answers[q.id]||[]).filter(x=>x?.image)
}
if(!late&&l.mode!=='MCQ')for(let q of e.qs){let arr=b.answers[q.id];check(Array.isArray(arr)&&arr.length&&arr.length<=q.pairs&&arr.every(y=>/^data:image\/jpeg;base64,/.test(y.image)&&(l.mode!=='Images + prompts'||y.prompt?.trim())),'Add at least one image per question and fill its prompt')}
e.answers=b.answers;delete e.draft;e.submitted=now
if(l.mode==='MCQ')e.auto=Object.fromEntries(e.qs.map(q=>[q.id,b.answers[q.id]&&b.answers[q.id]===(q.key??find(questions,q.id)?.options[q.correct])?q.max??1:0]))
}else if(assigned(l)&&a==='review')return out(entries.find(x=>x.level===l.id&&x.user===b.user&&x.submitted)||{})
else if(['mark','sendMarks','verifyMarks','release'].includes(a)){
  check(l && find(users,b.user)?.role==='Candidate')
  const marking=a==='mark'||a==='sendMarks'
  check(marking?assigned(l):admin)
  check(entries.some(x=>x.user===b.user&&x.level===l.id&&x.submitted),'Candidate has no submitted attempt')
  let s=scores.find(x=>x.user===b.user&&x.level===l.id)
  check((s?.revision??0)===(b.revision??0),'Marks changed. Reopen the level before continuing.')
  if(a!=='mark'){
    check(s,'Save a draft first')
    if(a==='sendMarks'){
      check(!s.stage||s.stage==='draft','Save a new draft before sending')
      s.stage='sent';s.sentBy=u.id
    }else if(a==='verifyMarks'){
      check(s.stage==='sent','Judge must send the marks first')
      s.stage='verified';s.verifiedBy=u.id
    }else{
      check(s.stage==='verified','Admin verification required')
      s.public=s.points;s.breakdown=structuredClone(s.parts);s.stage='released'
    }
    s.revision=(s.revision??0)+1
  }else{
let parts
if(l.mode==='MCQ'){
let qs=entries.find(y=>y.level===l.id&&y.user===b.user)?.qs||questions.filter(q=>q.level===l.id)
check(qs.length,'Add questions first')
parts=qs.map(q=>{let points=+b.marks?.[q.id];check(Number.isFinite(points)&&points>=0&&points<=(q.max??1),'Check marks');return {id:q.id,n:questions.filter(y=>y.level===l.id).findIndex(y=>y.id===q.id)+1,points,max:q.max??1}}).sort((a,b)=>a.n-b.n)
b.points=+parts.reduce((v,p)=>v+p.points,0).toFixed(6)}
check(Number.isFinite(+b.points)&&+b.points>=0)
if(!s){s={user:b.user,level:l.id};scores.push(s)}
Object.assign(s,{points:+b.points,parts,stage:'draft',revision:(s.revision??0)+1});delete s.sentBy;delete s.verifiedBy}
}else check(false)
save();return out(true)
}
