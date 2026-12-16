const http=require('http'),fs=require('fs'),path=require('path');
const root=__dirname,port=Number(process.env.PORT||3000);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.md':'text/markdown; charset=utf-8'};
http.createServer((req,res)=>{
  const clean=decodeURIComponent((req.url||'/').split('?')[0]);
  const reqPath=clean==='/'?'/index.html':clean;
  const file=path.join(root,path.normalize(reqPath).replace(/^([.][.][/\\])+/,''));
  fs.stat(file,(e,st)=>{
    const target=!e&&st.isFile()?file:path.join(root,'index.html');
    fs.readFile(target,(err,data)=>{
      if(err){res.writeHead(500);res.end('Unavailable');return;}
      res.writeHead(200,{'Content-Type':types[path.extname(target).toLowerCase()]||'application/octet-stream','Cache-Control':'no-cache'});
      res.end(data);
    });
  });
}).listen(port,'0.0.0.0',()=>console.log('Listening on http://localhost:'+port));
