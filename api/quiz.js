const { Pool } = require('pg')
const run = require('../lib/actions.cjs')
let pool

module.exports = async function quiz(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return res.status(405).json({error:'Use a JSON POST request'})
  }
  let client
  try {
    if (!pool) {
      const connection = new URL(process.env.DATABASE_URL)
      connection.searchParams.delete('sslmode')
      pool = new Pool({connectionString:connection.href, max:2, connectionTimeoutMillis:10000,
        ssl:{rejectUnauthorized:true, ca:process.env.DATABASE_CA?.replace(/\\n/g,'\n')}})
    }
    client = await pool.connect()
    await client.query('BEGIN')
    const {rows:[row]} = await client.query('SELECT data,runtime FROM mr_talent_private.quiz WHERE id=1 FOR UPDATE')
    if (!row) throw Error('Missing initial import')
    const b = req.body
    const sessions = new Map(row.runtime.sessions), live = new Map(row.runtime.live), tries = new Map(row.runtime.tries)
    const now = Date.now()
    for (const [key,v] of sessions) if (v.end <= now) sessions.delete(key)
    for (const [key,v] of tries) if (v.end <= now) tries.delete(key)
    for (const [key,v] of live) if (now-v.time>86400000) live.delete(key)
    let dirty = false, result, status = 200
    try {
      result = await run({req,res,b,d:row.data,sessions,live,tries,save:()=>{dirty=true}})
    } catch (err) {
      dirty=false
      status=400
      result={error:err.message}
    }
    const runtime = JSON.stringify({sessions:[...sessions],live:[...live],tries:[...tries]})
    if (dirty) await client.query('UPDATE mr_talent_private.quiz SET data=$1,runtime=$2 WHERE id=1',[JSON.stringify(row.data),runtime])
    else if (['login','logout','beat','user'].includes(b?.action)) await client.query('UPDATE mr_talent_private.quiz SET runtime=$1 WHERE id=1',[runtime])
    await client.query('COMMIT')
    return res.status(status).json(result)
  } catch (err) {
    if(client) await client.query('ROLLBACK').catch(()=>{})
    console.error('Quiz database request failed',err.code || err.name)
    return res.status(503).json({error:'Database unavailable. Check the private import and Vercel database settings.'})
  } finally {client?.release()}
}
