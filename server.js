const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const {WebSocketServer}=require("ws");
const FILE=process.env.DATA_FILE||path.join(__dirname,"data.json"),PUB=path.join(__dirname,"public");
let D={docs:{},acc:{},tok:{}};try{D=JSON.parse(fs.readFileSync(FILE,"utf8"))}catch(e){}
let st=null;const save=()=>{clearTimeout(st);st=setTimeout(()=>fs.writeFile(FILE,JSON.stringify(D),()=>{}),400)};
const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml"};
const srv=http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split("?")[0]);if(u==="/")u="/index.html";
  const f=path.join(PUB,path.normalize(u));if(!f.startsWith(PUB)){res.writeHead(403);return res.end()}
  fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);return res.end("404")}
    res.writeHead(200,{"Content-Type":MIME[path.extname(f)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(b)})});
const wss=new WebSocketServer({server:srv,path:"/ws",maxPayload:400000});
const OK=/^[\w@.+-]+(\/[\w@.+-]+)*$/;
function can(p,op,me){const s=p.split("/");
  if(s[0]==="users")return s.length===2&&(op==="get"||s[1]===me);
  if(s[0]==="contacts"&&s[2]==="items"&&s.length===4){if(s[1]===me)return true;
    return s[3]===me&&(op==="get"||(op==="set"&&!D.docs[p]))}
  if(s[0]==="chats"&&s[2]==="messages"&&s.length===4)return s[1].split("_").includes(me);
  return false}
const kids=p=>Object.keys(D.docs).filter(k=>k.startsWith(p+"/")&&!k.slice(p.length+1).includes("/"));
function snap(p,me){
  if(p==="users"){const v=new Set([me]);for(const k of Object.keys(D.docs)){const s=k.split("/");
    if(s[0]==="contacts"){if(s[1]===me)v.add(s[3]);if(s[3]===me)v.add(s[1])}}
    return [...v].filter(x=>D.docs["users/"+x]).map(x=>({id:x,data:D.docs["users/"+x]}))}
  return kids(p).map(k=>({id:k.split("/").pop(),data:D.docs[k]}))}
function push(ch){const par=ch.split("/").slice(0,-1).join("/");
  for(const c of wss.clients){if(!c.me)continue;for(const p of c.subs){
    if(p===par||(p==="users"&&(ch.startsWith("users/")||ch.startsWith("contacts/"))))
      c.send(JSON.stringify({k:"snap",path:p,docs:snap(p,c.me)}))}}}
const hash=(pw,salt)=>crypto.scryptSync(pw,salt,32).toString("hex");
wss.on("connection",ws=>{ws.subs=new Set();ws.me=null;
  const send=o=>ws.readyState===1&&ws.send(JSON.stringify(o));
  ws.on("message",raw=>{let m;try{m=JSON.parse(raw)}catch(e){return}
    const r=o=>send({id:m.id,...o});
    if(m.k==="login"){const ph=String(m.phone||""),pw=String(m.pass||"");
      if(!/^55\d{10,11}$/.test(ph)||pw.length<4||pw.length>100)return r({ok:false,err:"Número ou senha inválidos."});
      let a=D.acc[ph];
      if(!a){const salt=crypto.randomBytes(16).toString("hex");a=D.acc[ph]={salt,hash:hash(pw,salt)}}
      else if(!crypto.timingSafeEqual(Buffer.from(hash(pw,a.salt)),Buffer.from(a.hash)))return r({ok:false,err:"Senha incorreta."});
      const t=crypto.randomBytes(24).toString("hex");D.tok[t]=ph;ws.me=ph;save();return r({ok:true,token:t})}
    if(m.k==="resume"){const ph=D.tok[m.token];if(!ph)return r({ok:false,err:"expired"});ws.me=ph;return r({ok:true})}
    if(!ws.me)return r({ok:false,err:"auth"});
    const p=String(m.path||"");
    if(m.k==="sig"){for(const c of wss.clients)if(c.me===m.to&&c.readyState===1){c.send(JSON.stringify({k:"sig",from:ws.me,data:m.data}));return}
      return send({k:"sig",from:m.to,data:{t:"offline"}})}
    if(m.k==="sub"){if(p!=="users"&&!can(p+"/_","get",ws.me))return;ws.subs.add(p);return send({k:"snap",path:p,docs:snap(p,ws.me)})}
    if(m.k==="unsub"){ws.subs.delete(p);return}
    if(!OK.test(p))return r({ok:false,err:"path"});
    if(m.k==="get"){if(!can(p,"get",ws.me))return r({ok:false,err:"negado"});return r({ok:true,exists:!!D.docs[p],data:D.docs[p]})}
    if(m.k==="set"){if(!can(p,"set",ws.me)||typeof m.data!=="object"||!m.data)return r({ok:false,err:"negado"});
      if(JSON.stringify(m.data).length>120000)return r({ok:false,err:"grande"});
      if(p.startsWith("chats/")&&(m.data.from!==ws.me||typeof m.data.text!=="string"||m.data.text.length>4000))return r({ok:false,err:"negado"});
      D.docs[p]=m.data;save();push(p);return r({ok:true})}
    if(m.k==="del"){if(!can(p,"del",ws.me))return r({ok:false,err:"negado"});delete D.docs[p];save();push(p);return r({ok:true})}
  });
  ws.on("close",()=>{});
});
srv.listen(process.env.PORT||3000,()=>console.log("ZapVIP no ar"));
