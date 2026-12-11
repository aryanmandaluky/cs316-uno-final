const express = require('express');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname,'public')));
const file = path.join(__dirname,'data/accounts.json');
const accounts = JSON.parse(fs.readFileSync(file));
const sessions = new Map(), games = new Map(), waiting = new Map();
const colors = ['red','yellow','green','blue'];
const shop = [{id:'purple',name:'Purple card back',price:100},{id:'gold',name:'Gold card back',price:200},{id:'ocean',name:'Ocean table',price:150},{id:'dark',name:'Dark table',price:250}];
function save(){fs.writeFileSync(file+'.tmp',JSON.stringify(accounts,null,2));fs.renameSync(file+'.tmp',file);}
function hash(p,s){return crypto.scryptSync(p,s,64).toString('hex');}
function token(u){const t=crypto.randomBytes(24).toString('hex');sessions.set(t,u);return t;}
function fail(res,msg){return res.status(400).json({error:msg});}
function ranks(){return Object.keys(accounts).sort((a,b)=>accounts[b].wins-accounts[a].wins||a.localeCompare(b)).map((u,i)=>({username:u,wins:accounts[u].wins,rank:i+1}));}
function profile(u){const {salt,password,...a}=accounts[u];return {...a,username:u,rank:ranks().find(x=>x.username===u).rank};}
app.post('/api/register',(req,res)=>{const {username:u,password:p,back}=req.body;if(typeof u!=='string'||! /^[a-zA-Z0-9_]{1,30}$/.test(u)||typeof p!=='string'||!p.trim()||p.length>200||!['classic','blue','green'].includes(back))return fail(res,'Enter a valid username, password and card back.');if(Object.hasOwn(accounts,u)||u in Object.prototype)return fail(res,'Username already exists.');const salt=crypto.randomBytes(16).toString('hex');accounts[u]={salt,password:hash(p,salt),wins:0,losses:0,coins:0,back,starter:back,theme:'classic',owned:[back]};save();res.json({token:token(u)});});
app.post('/api/login',(req,res)=>{const {username:u,password:p}=req.body;if(typeof u!=='string'||typeof p!=='string'||p.length>200||!Object.hasOwn(accounts,u)||accounts[u].password!==hash(p,accounts[u].salt))return fail(res,'Incorrect username or password.');res.json({token:token(u)});});
app.use('/api',(req,res,next)=>{req.user=sessions.get(req.headers.authorization);if(!req.user)return res.status(401).json({error:'Please log in.'});next();});
app.get('/api/profile',(q,r)=>r.json(profile(q.user)));
app.get('/api/ranks',(q,r)=>r.json(ranks()));
app.get('/api/shop',(q,r)=>r.json(shop));
app.post('/api/buy',(q,r)=>{const a=accounts[q.user], item=shop.find(x=>x.id===q.body.id);if(!item||a.owned.includes(item.id))return fail(r,'Item unavailable or already owned.');if(a.coins<item.price)return fail(r,'Not enough coins.');a.coins-=item.price;a.owned.push(item.id);save();r.json(profile(q.user));});
app.post('/api/equip',(q,r)=>{const a=accounts[q.user],id=q.body.id;if(!a.owned.includes(id))return fail(r,'You do not own this item.');const k=['ocean','dark'].includes(id)?'theme':'back';a[k]=a[k]===id?(k==='theme'?'classic':a.starter):id;save();r.json(profile(q.user));});
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function deck(){let d=[],id=0;for(const c of colors){for(const v of ['0','1','2','3','4','5','6','7','8','9','Skip','Reverse','+2'])for(let n=0;n<(v==='0'?1:2);n++)d.push({id:id++,c,v});}for(let i=0;i<4;i++)for(const v of ['Wild','+4'])d.push({id:id++,c:'wild',v});return shuffle(d);}
function create(a,b){const d=deck(),hands=[d.splice(0,7),d.splice(0,7)],top=d.splice(d.findIndex(x=>/^\d$/.test(x.v)),1)[0];const g={players:[a,b],hands,d,pile:[top],color:top.c,turn:0,drawn:null,declared:[false,false],catchable:null,status:'playing',winner:null,last:[Date.now(),Date.now()],seq:0,event:{kind:'deal',actor:0},mode:b===null?'cpu':'pvp'};games.set(a,g);if(b)games.set(b,g);return g;}
function draw(g,i,n){let got=[];while(n--){if(!g.d.length){const top=g.pile.pop();g.d=shuffle(g.pile);g.pile=[top];}if(!g.d.length)break;const c=g.d.pop();g.hands[i].push(c);got.push(c);}return got;}
function finish(g,w,status='finished'){if(g.status!=='playing')return;g.status=status;g.winner=w;if(status==='finished'){g.players.forEach((u,i)=>{if(!u)return;if(i===w){accounts[u].wins++;accounts[u].coins+=100;}else accounts[u].losses++;});save();}}
function legal(g,c){return c.c==='wild'||c.c===g.color||c.v===g.pile.at(-1).v;}
function event(g,kind,actor,card){g.event={kind,actor,card};g.seq++;}
function action(g,i,a){if(g.status!=='playing')throw Error('Game ended.');if(a.type==='uno'){if(g.hands[i].length!==1)throw Error('You need one card.');g.declared[i]=true;if(g.catchable===i)g.catchable=null;return;}if(a.type==='catch'){if(g.catchable!==1-i)throw Error('No missed UNO to catch.');draw(g,1-i,2);g.catchable=null;event(g,'draw',1-i);return;}if(g.turn!==i)throw Error('Not your turn.');if(g.catchable===1-i)g.catchable=null;
if(a.type==='play'){const h=g.hands[i],c=h.find(x=>x.id===a.id);if(!c||!legal(g,c)||(g.drawn!==null&&g.drawn!==c.id))throw Error('Card cannot be played.');if(c.c==='wild'&&!colors.includes(a.color))throw Error('Choose a color.');h.splice(h.indexOf(c),1);g.pile.push(c);g.color=c.c==='wild'?a.color:c.c;g.drawn=null;event(g,'play',i,c);if(!h.length){finish(g,i);return;}g.declared[i]=false;if(h.length===1)g.catchable=i;else if(g.catchable===i)g.catchable=null;if(c.v==='+2'||c.v==='+4'){draw(g,1-i,c.v==='+2'?2:4);g.declared[1-i]=false;if(g.catchable===1-i)g.catchable=null;}else if(!['Skip','Reverse'].includes(c.v))g.turn=1-i;
}else if(a.type==='draw'){if(g.drawn!==null||g.hands[i].some(c=>legal(g,c)))throw Error('Play a matching card first.');const c=draw(g,i,1)[0];g.declared[i]=false;if(g.catchable===i)g.catchable=null;event(g,'draw',i,c);if(c&&legal(g,c))g.drawn=c.id;else g.turn=1-i;}else if(a.type==='pass'){if(g.drawn===null)throw Error('Draw first.');g.drawn=null;g.turn=1-i;}else throw Error('Unknown action.');}
function cpu(g){if(g.mode!=='cpu'||g.status!=='playing'||g.turn!==1||g.cpuPending)return;g.cpuPending=true;setTimeout(()=>{g.cpuPending=false;if(g.status!=='playing'||g.turn!==1)return;try{if(g.catchable===0)action(g,1,{type:'catch'});let c=g.hands[1].find(x=>legal(g,x)&&(g.drawn===null||g.drawn===x.id));if(c)action(g,1,{type:'play',id:c.id,color:colors[Math.floor(Math.random()*4)]});else action(g,1,{type:g.drawn===null?'draw':'pass'});if(g.hands[1].length===1)action(g,1,{type:'uno'});}catch(e){}cpu(g);},850);}
function view(g,u){const i=g.players.indexOf(u);return {mode:g.mode,hand:g.hands[i],opponent:g.players[1-i]||'Computer',count:g.hands[1-i].length,top:g.pile.at(-1),color:g.color,myTurn:g.turn===i,drawn:g.drawn,status:g.status,result:g.status==='disrupted'?'Battle disconnected. No wins or losses recorded.':g.status==='finished'?(g.winner===i?'You won! +100 coins':'You lost!'):'',catchable:g.catchable===1-i,declared:g.declared[i],seq:g.seq,event:{...g.event,actor:g.event.actor===i?'me':'other',card:g.event.kind==='draw'&&g.event.actor!==i?undefined:g.event.card}};}
function leave(u){waiting.delete(u);const g=games.get(u);if(g){if(g.status==='playing')finish(g,1-g.players.indexOf(u));games.delete(u);}}
app.post('/api/start',(q,r)=>{const u=q.user;if(games.get(u)?.status==='playing')return fail(r,'You already have an active game.');games.delete(u);waiting.delete(u);if(q.body.mode==='cpu'){create(u,null);return r.json({ok:true});}if(q.body.mode!=='pvp')return fail(r,'Invalid mode.');const other=[...waiting.keys()].find(x=>x!==u&&Date.now()-waiting.get(x)<12000);if(other){waiting.delete(other);create(other,u);}else waiting.set(u,Date.now());r.json({ok:true});});
app.get('/api/game',(q,r)=>{const u=q.user,g=games.get(u);if(!g){if(waiting.has(u)){waiting.set(u,Date.now());return r.json({status:'waiting'});}return r.json({status:'none'});}g.last[g.players.indexOf(u)]=Date.now();r.json(view(g,u));});
app.post('/api/action',(q,r)=>{const g=games.get(q.user);if(!g)return fail(r,'No active game.');try{action(g,g.players.indexOf(q.user),q.body);cpu(g);r.json(view(g,q.user));}catch(e){fail(r,e.message);}});
app.post('/api/leave',(q,r)=>{leave(q.user);r.json({ok:true});});
app.post('/api/logout',(q,r)=>{leave(q.user);sessions.delete(q.headers.authorization);r.json({ok:true});});
setInterval(()=>{const now=Date.now();for(const [u,t] of waiting)if(now-t>12000)waiting.delete(u);for(const g of new Set(games.values()))if(g.mode==='pvp'&&g.status==='playing'&&g.last.some(t=>now-t>12000))finish(g,null,'disrupted');},1000);
app.listen(process.env.PORT||3000,'0.0.0.0');
