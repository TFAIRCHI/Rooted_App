// Synthetic presentation-only fixture, private Docker network, no grant/session mutation.
import http from 'node:http';
http.createServer(async(req,res)=>{
  if(req.url==='/v1/admin/design-preview' && (req.headers.cookie??'').includes('g02_r3_presentation=fictional-local-only')) {
    res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({fixture:true}));return;
  }
  try {const upstream=await fetch('http://rooted-api'+req.url,{headers:{cookie:req.headers.cookie??'',accept:'application/json'}});res.writeHead(upstream.status,{'content-type':upstream.headers.get('content-type')??'application/json','cache-control':'no-store'});res.end(Buffer.from(await upstream.arrayBuffer()));}
  catch {res.writeHead(503);res.end();}
}).listen(4080,'0.0.0.0');
