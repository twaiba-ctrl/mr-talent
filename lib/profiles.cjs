const {parse}=require('csv-parse/sync')
module.exports=function profiles(csv,users){
  if(typeof csv!=='string'||csv.length>1000000)throw Error('Choose a CSV under 1 MB.')
  let records
  try{records=parse(csv,{bom:true,record_delimiter:['\r\n','\n','\r'],skip_empty_lines:true,relax_column_count:true})}
  catch(err){throw Error('Invalid CSV near line '+err.lines+'. Check quotation marks.')}
  const header=records.shift()?.map(v=>v.trim().toLowerCase())||[]
  if(header.length!==5||!['name','username','password','role','code'].every(k=>header.includes(k)))
    throw Error('Use the five column headings from the template.')
  const candidates=users.filter(u=>u.role==='Candidate')
  const codes=new Set(candidates.map((u,i)=>u.code||'C'+(i+1)))
  const names=new Set(users.map(u=>u.username.toLowerCase()))
  let next=candidates.length+1
  let rows=[]
  records.forEach((cells,i)=>{
    if(cells.every(c=>!c.trim()))return
    const fail=message=>{throw Error('Row '+(i+2)+' · '+message)}
    if(cells.length!==5)fail('Expected five columns.')
    let {name,username,password,role,code}=Object.fromEntries(header.map((key,j)=>[key,key==='password'?cells[j]:cells[j].trim()]))
    if(!name||!username||!password.trim())fail('Enter name, username and password.')
    if(names.has(username.toLowerCase()))fail('Username already in use.')
    names.add(username.toLowerCase())
    role=['Candidate','Judge'].find(r=>r.toLowerCase()===role.toLowerCase())
    if(!role)fail('Role must be Candidate or Judge.')
    code=code.toUpperCase()
    if(role==='Judge'&&code)fail('Leave judge codes blank.')
    if(code&&(codes.has(code)||code.length>10))fail('Use a unique code up to 10 characters.')
    if(code)codes.add(code)
    rows.push({name,username,password,role,code})
  })
  if(!rows.length||rows.length>500)throw Error('Include 1 to 500 profiles per file.')
  for(let row of rows)if(row.role==='Candidate'&&!row.code){
    while(codes.has('C'+next))next++
    row.code='C'+next++
  }
  return rows
}

