const {parse}=require('csv-parse/sync')
module.exports=function readQuestions(csv){
  if(typeof csv!=='string'||csv.length>500000)throw Error('Choose a CSV under 500 KB.')
  const [header,...rows]=parse(csv,{bom:true,trim:true,skip_empty_lines:true})
  if(header?.join(',')!=='question,option1,option2,option3,option4,correct,marks')throw Error('Use the template headings.')
  if(!rows.length||rows.length>500)throw Error('Import 1 to 500 questions.')
  return rows.map(([text,a,b,c,d,key,marks],i)=>{
    const options=[a,b,c,d].filter(Boolean), correct=Number(key)-1,max=Number(marks)
    if(!text||!a||!b||(!c&&d)||new Set(options).size!==options.length||!Number.isInteger(correct)||!options[correct]||!Number.isFinite(max)||max<=0)throw Error('Check choices, correct option and marks on row '+(i+2))
    return {text,options,correct,max}
  })
}
