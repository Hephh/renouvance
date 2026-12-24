/* Shows a drawn EAN-13 to a false camera, then to the photo button. Usage: node tools/test-scan.cjs (needs Playwright). */
const {chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('node:assert/strict'),serve=require('./serve.cjs');
const CODE='3760123450010',dir=fs.mkdtempSync(path.join(os.tmpdir(),'scan-'));
function bars(s){const A=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],set=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][s[0]],inv=x=>x.replace(/./g,c=>1-c),rev=x=>[...x].reverse().join('');
 return '101'+[...s.slice(1,7)].map((n,i)=>set[i]==='L'?A[n]:rev(inv(A[n]))).join('')+'01010'+[...s.slice(7)].map(n=>inv(A[n])).join('')+'101';}
/** A small code, slightly turned, grey on grey, as a hand holds a box. */
function picture(w,h){const b=bars(CODE),y=Buffer.alloc(w*h,150),k=w/1280*3.4,a=.12,cx=w/2,cy=h*.44;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=((i-cx)*Math.cos(a)+(j-cy)*Math.sin(a))/k+b.length/2,v=(-(i-cx)*Math.sin(a)+(j-cy)*Math.cos(a))/k;if(Math.abs(v)<26&&u>-12&&u<b.length+12)y[j*w+i]=b[Math.floor(u)]==='1'&&Math.abs(v)<22?45:205;}return y;}
(async()=>{
 const w=1280,h=720,y=picture(w,h),f=path.join(dir,'cam.y4m');fs.writeFileSync(f,Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\n`),...Array(3).fill(Buffer.concat([Buffer.from('FRAME\n'),y,Buffer.alloc(w*h/2,128)]))]));
 const srv=await serve(),b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+f]});
 try{
  const c=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,permissions:['camera']}),p=await c.newPage();p.setDefaultTimeout(15000);const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>m.type()==='error'&&errors.push(m.text()));
  await p.goto(srv.url);const t=Date.now();await p.click('.press[data-act=scan]');if(process.argv[2]){await p.waitForSelector('#scan.on',{timeout:8000}).catch(()=>{});await p.screenshot({path:process.argv[2]});}
  await p.waitForSelector('#code');assert.equal(await p.inputValue('#code'),CODE);console.log('Caméra : lu en '+(Date.now()-t)+' ms, moteur compris.');
  assert.equal(await p.evaluate(()=>document.querySelector('#scan').hidden&&!document.querySelector('video')),true);
  await p.fill('#name','Produit test');await p.fill('#price','19,90');await p.click('#sheet button[type=submit]');await p.waitForSelector('text=Ajouter du stock');await p.click('[data-act=close]');await p.waitForTimeout(300);
  await p.click('#nav [data-act=scan]');await p.waitForSelector('#have');assert.match(await p.textContent('.heading'),/Produit test/);console.log('Le même code retrouve le produit et demande la quantité.');
  const image=await p.evaluate(async([a,w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);const y=atob(a);for(let i=0;i<w*h;i++){d.data.fill(y.charCodeAt(i),i*4,i*4+3);d.data[i*4+3]=255;}g.putImageData(d,0,0);return c.toDataURL('image/jpeg',.7).split(',')[1];},[y.toString('base64'),w,h]);
  assert.equal(await p.evaluate(async s=>Scan.read(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]),true),image),CODE);console.log('Photo JPEG : lue.');assert.deepEqual(errors,[]);
 }finally{await b.close();srv.close();fs.rmSync(dir,{recursive:true});}
})().catch(e=>{console.error(e);process.exit(1);});
