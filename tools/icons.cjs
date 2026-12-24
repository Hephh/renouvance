/* Draws every icon and launch image from the logo. Usage: node tools/icons.cjs (needs Playwright). */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'www/art.js'),'utf8'),pick=n=>new RegExp(`${n}='([^']*)'`).exec(src)[1];
const seal=pick('SEAL'),word=pick('WORD'),letter=pick('LETTER'),BG='#172638',INK='#ddab96';
const art=(w,h,inner,bg=BG)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="color:${INK}">${bg?`<rect width="${w}" height="${h}" fill="${bg}"/>`:''}${inner}</svg>`;
/** The words of the seal would be unreadable at the size of an icon: only its rings and its letter are kept. */
const icon=(n,k,bg)=>{const c=n/2,u=n*k;return art(n,n,`<g fill="none" stroke="${INK}"><circle cx="${c}" cy="${c}" r="${u*.47}" stroke-width="${u*.018}"/><circle cx="${c}" cy="${c}" r="${u*.435}" stroke-width="${u*.011}"/></g><path fill="${INK}" fill-rule="evenodd" transform="translate(${c-u*.272} ${c-u*.292}) scale(${u*.0171})" d="${letter}"/>`,bg);};
const splash=(w,h)=>{const u=Math.min(w,h)*.36;return art(w,h,`<g transform="translate(${w/2-u/2} ${h/2-u*.72}) scale(${u/100})">${seal}</g><path fill="${INK}" fill-rule="evenodd" transform="translate(${w/2-u*.74} ${h/2+u*.5}) scale(${u*.01139})" d="${word}"/>`);};
const A='android/app/src/main/res/',jobs=[['www/icons/icon-180.png',180,180,icon(180,.82)],['www/icons/icon-192.png',192,192,icon(192,.82)],['www/icons/icon-512.png',512,512,icon(512,.82)],['www/icons/icon-mask.png',512,512,icon(512,.66)]];
if(fs.existsSync(path.join(root,'ios')))jobs.push(['ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',1024,1024,icon(1024,.82)],...['splash-2732x2732','splash-2732x2732-1','splash-2732x2732-2'].map(n=>[`ios/App/App/Assets.xcassets/Splash.imageset/${n}.png`,2732,2732,splash(2732,2732)]));
if(fs.existsSync(path.join(root,'android'))){
 for(const [d,n] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){jobs.push([`${A}mipmap-${d}/ic_launcher.png`,n,n,icon(n,.82)],[`${A}mipmap-${d}/ic_launcher_round.png`,n,n,icon(n,.82)],[`${A}mipmap-${d}/ic_launcher_foreground.png`,n*2.25,n*2.25,icon(n*2.25,.5,null)]);}
 for(const f of fs.readdirSync(path.join(root,A)))for(const p of [path.join(A,f,'splash.png')])if(fs.existsSync(path.join(root,p))){const b=fs.readFileSync(path.join(root,p)),w=b.readUInt32BE(16),h=b.readUInt32BE(20);jobs.push([p,w,h,splash(w,h)]);}
}
(async()=>{const b=await chromium.launch(),p=await b.newPage();for(const [f,w,h,s] of jobs){await p.setViewportSize({width:w,height:h});await p.setContent(`<style>*{margin:0}svg{display:block}</style>${s}`);await p.screenshot({path:path.join(root,f),omitBackground:true});}await b.close();console.log(jobs.length+' images');})();
