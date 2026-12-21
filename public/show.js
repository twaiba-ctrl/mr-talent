function selectFinalists(){
  const ranked=quizRanking(true)
  const initial=new Set(D.finalists.length?D.finalists:ranked.slice(0,10).map(p=>p.id))
  const rows=ranked.map(p=>tick('#'+p.rank+' · '+p.name+' · '+p.total+' pts','finalist',initial.has(p.id),p.id)).join('')
  form('Select ten finalists','<p>Choose from Quiz overall. The finale uses their quiz totals.</p>'+rows+'<p id="selectionCount" role="status"></p>','Save finalists',async (_,fields)=>{
    await api('finalists',{ids:fields.getAll('finalist')})
    await go('board')
  })
  const refresh=()=>{
    const count=modal.querySelectorAll('input:checked').length
    $('selectionCount').textContent=count+' of 10 selected'
    modal.querySelector('form button').disabled=count!==10
  }
  modal.querySelector('form').onchange=refresh
  refresh()
}

function scoreScenes(){
  const scenes=D.levels.map(level=>{
    const released=new Set(D.scores.filter(s=>s.level===level.id&&s.public!=null).map(s=>s.user))
    return {title:level.name,caption:'Released level marks',rows:ranking(level.id).filter(p=>released.has(p.id))}
  }).filter(scene=>scene.rows.length)
  const selected=new Set(D.finalists)
  const rows=quizRanking(true).filter(p=>selected.has(p.id))
  scenes.push({title:'Quiz overall finalists',caption:'Combined quiz-round points',rows:rows.length===10?rows:[],
    empty:'The ten finalists have not yet been confirmed.'})
  return scenes
}

function watchScores(){
  const scenes=scoreScenes()
  let index=0,playing=true,timeout
  modal.classList.add('score-show')
  modal.showModal()
  function render(){
    clearTimeout(timeout)
    const scene=scenes[index], low=Math.min(0,...scene.rows.map(p=>p.total)), high=Math.max(0,...scene.rows.map(p=>p.total))
    const scale=100/(high-low||1),zero=-low*scale
    const bars=scene.rows.map(p=>{
      const start=p.total<0?zero+p.total*scale:zero
      return '<li><span>'+esc(p.name)+'</span><div class="plot"><i class="baseline" style="left:'+zero+'%"></i><i class="bar-fill '+(p.total<0?'negative':'')+'" style="left:'+start+'%;width:'+Math.abs(p.total)*scale+'%"></i></div><b>'+esc(p.total)+'</b></li>'
    }).join('')
    modal.innerHTML='<div class="bar"><small>'+esc(scene.caption)+'</small>'+btn('Close','modal.close()','light')+'</div><h2>'+esc(scene.title)+'</h2>'+(bars?'<ol>'+bars+'</ol>':'<p>'+esc(scene.empty)+'</p>')+'<div class="tools"><button id="prevScene">Previous</button><button id="playScene"></button><button id="nextScene">Next</button></div>'
    modal.scrollTop=0
    $('prevScene').disabled=index===0
    $('nextScene').disabled=index===scenes.length-1
    $('prevScene').onclick=()=>{index--;render()}
    $('nextScene').onclick=()=>{index++;render()}
    const last=index===scenes.length-1
    $('playScene').textContent=last?'Replay':playing?'Pause':'Play'
    $('playScene').onclick=()=>{if(last){index=0;playing=true}else playing=!playing;render()}
    if(playing&&!last)timeout=setTimeout(()=>{index++;render()},6500)
  }
  modal.addEventListener('close',()=>{clearTimeout(timeout);modal.classList.remove('score-show')},{once:true})
  render()
}
