'use strict';
/* Barcode scanner. The camera picture is read on the phone by ZXing: nothing leaves it. */
const Scan=(()=>{
 // EAN and UPC for products, DataMatrix for the ones that carry a batch, the others for labels made at home.
 const FORMATS=['EAN13','EAN8','UPCA','UPCE','Code128','Code39','ITF','DataMatrix'];
 let ready=null,stream=null,frame=0,run=0,then=null,back='';
 const box=()=>$('#scan'),video=()=>$('#scan video');
 function engine(){
  return ready||(ready=(async()=>{
   if(!window.ZXingWASM)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='zxing/reader.js';s.onload=ok;s.onerror=()=>no(Error('scan'));document.head.append(s);});
   await ZXingWASM.prepareZXingModule({overrides:{locateFile:f=>new URL('zxing/'+f,document.baseURI).href},fireImmediately:true});
  })().catch(e=>{ready=null;throw e;}));
 }
 async function read(image,hard=false){
  await engine();const l=await ZXingWASM.readBarcodes(image,{formats:FORMATS,tryHarder:hard,tryRotate:true,tryInvert:hard,tryDownscale:hard,maxNumberOfSymbols:4});
  // A box can show several codes. The one of the product comes first.
  const all=l.filter(r=>r.isValid&&r.text).map(r=>L.code(r.text)).filter(c=>c&&L.validCode(c));return all.find(L.gtin)||all[0]||'';
 }
 function say(text,bad=false){const p=$('#scan .hint');if(p){p.textContent=text;p.classList.toggle('bad',bad);}}
 function open(title,onCode){
  close();then=onCode;back=document.activeElement&&document.activeElement.dataset.act||'';const b=box(),id=++run;
  b.innerHTML=`<video playsinline muted autoplay aria-hidden="true"></video><div class="aim" aria-hidden="true"><i></i></div>
  <div class="over"><div class="bar"><h2 id="scan-title">${esc(title)}</h2>${tool('scan-torch','torch','Allumer la lampe','torch')}${tool('scan-close','close','Fermer le scanner')}</div>
  <div class="low"><p class="hint" role="status">Ouverture de la caméra…</p><form id="typed" hidden novalidate><div class="box"><input id="typed-code" inputmode="numeric" maxlength="48" autocomplete="off" enterkeyhint="done" placeholder="Numéro sous les barres" aria-label="Code-barres">${tool('scan-ok','check','Valider le code','gold')}</div></form>
  <div class="ways">${button('scan-type',icon('keys',20)+'Saisir le code','way')}<label class="way">${icon('photo',20)}Lire une photo<input type="file" accept="image/*" id="scan-photo"></label></div></div></div>`;
  b.hidden=false;$('.torch',b).hidden=true;$('#app').inert=$('#veil').inert=true;b.focus({preventScroll:true});
  $('#typed').addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();typed();});
  $('#scan-photo').addEventListener('change',function(){const f=this.files[0];this.value='';if(f)photo(f);});
  engine().catch(()=>say('Le lecteur n’a pas pu se charger. Saisis le code à la main.',true));camera(id);
 }
 async function camera(id){
  try{
   if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(Error('none'),{name:'NotFoundError'});
   const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
   if(id!==run){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;const v=video(),t=s.getVideoTracks()[0],can=t.getCapabilities?t.getCapabilities():{},want=[];
   if(can.focusMode&&can.focusMode.includes('continuous'))want.push({focusMode:'continuous'});
   // Recent phones cannot focus from very near: a slight zoom lets the box stay further away.
   if(can.zoom&&can.zoom.max>=2)want.push({zoom:Math.max(can.zoom.min,Math.min(can.zoom.max,1.6))});
   for(const c of want)t.applyConstraints({advanced:[c]}).catch(()=>{});
   $('#scan .torch').hidden=!can.torch;t.addEventListener('ended',()=>{if(id===run)say('La caméra s’est arrêtée. Ferme le scanner, puis ouvre-le de nouveau.',true);});
   v.srcObject=s;await v.play().catch(()=>{});box().classList.add('on');say('Place le code-barres dans le cadre.');look(id);
  }catch(e){
   if(id!==run)return;
   say(e.name==='NotAllowedError'||e.name==='SecurityError'?'La caméra est bloquée. Autorise-la dans les réglages du téléphone, ou saisis le code.':e.name==='NotReadableError'?'La caméra est déjà utilisée par une autre application.':'Aucune caméra disponible. Lis une photo ou saisis le code.',true);
  }
 }
 /** Reads the middle of the picture, again and again, until the same code is seen twice. */
 async function look(id){
  const v=video(),c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});let last='',n=0;
  while(id===run){
   const w=v.videoWidth,h=v.videoHeight;
   if(w&&!document.hidden){
    // The part of the picture that the frame shows, with a margin. The video covers the screen, so its sides are cut.
    const z=Math.max(v.clientWidth/w,v.clientHeight/h),cw=Math.min(w,v.clientWidth/z),ch=Math.min(h,v.clientHeight/z*.62),k=Math.min(1,1280/Math.max(cw,ch));
    c.width=Math.round(cw*k);c.height=Math.round(ch*k);g.drawImage(v,(w-cw)/2,(h-ch)/2,cw,ch,0,0,c.width,c.height);
    try{const s=await read(g.getImageData(0,0,c.width,c.height),++n%4===0);if(id!==run)return;if(s&&s===last)return found(s);if(s)last=s;}
    catch(e){console.error(e);if(id===run)say('Le lecteur n’a pas pu se charger. Saisis le code à la main.',true);return;}
   }
   await new Promise(ok=>{frame=setTimeout(ok,60);});
  }
 }
 async function photo(file){
  const id=run;say('Lecture de la photo…');
  try{const s=await read(file,true);if(id!==run)return;if(s)found(s);else say('Aucun code-barres lisible sur cette photo. Prends-la de plus près, bien à plat.',true);}
  catch(e){if(id===run)say('Cette photo ne peut pas être lue.',true);}
 }
 function type(){const f=$('#typed');f.hidden=false;$('#scan .ways').hidden=true;say('Saisis les chiffres imprimés sous les barres.');$('#typed-code').focus();}
 function typed(){const s=L.code($('#typed-code').value),bad=s?L.badCode(s):'Saisis le code.';if(bad){say(bad,true);$('#typed-code').focus();}else found(s,false);}
 function found(s,buzz=true){
  if(buzz){const h=plugin('Haptics');if(h)h.notification({type:'SUCCESS'}).catch(()=>{});else if(navigator.vibrate)navigator.vibrate(60);}
  const f=then;close();try{f(s);}catch(e){fail(e);}
 }
 async function torch(){
  const t=stream&&stream.getVideoTracks()[0],b=$('#scan .torch');if(!t)return;const on=b.getAttribute('aria-pressed')!=='true';
  try{await t.applyConstraints({advanced:[{torch:on}]});b.setAttribute('aria-pressed',on);}catch(e){b.hidden=true;}
 }
 function close(){
  const b=box();run++;clearTimeout(frame);then=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;if(b.hidden)return;
  b.hidden=true;b.classList.remove('on');b.textContent='';$('#veil').inert=false;$('#app').inert=!$('#veil').hidden;if(back)refocus(back);
 }
 return {open,close,type,typed,torch,read,get shown(){return !box().hidden;}};
})();
