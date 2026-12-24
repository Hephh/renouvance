/* Serves www on this computer. Usage: node tools/serve.cjs [port] */
const http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..','www');
const TYPES={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
module.exports=(port=0)=>new Promise(ok=>{const s=http.createServer((q,r)=>{const f=path.join(root,path.normalize('/'+decodeURIComponent(q.url.split('?')[0])).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':TYPES[path.extname(f)]||'text/plain'});r.end(e?'':b);});}).listen(port,'127.0.0.1',()=>ok({url:`http://localhost:${s.address().port}/`,close:()=>{s.closeAllConnections();s.close();}}));});
if(require.main===module)module.exports(Number(process.argv[2])||8080).then(s=>console.log(s.url));
