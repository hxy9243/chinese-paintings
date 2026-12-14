// Shared by both the React viewer and the standalone Three.js paintings.
const paths={
 sound:'M11 4 6 9H3v6h3l5 5z M15 9q3 3 0 6 M18 5q7 7 0 14',
 muted:'M11 4 6 9H3v6h3l5 5z M16 10l5 5m0-5-5 5',
 color:'M20.7 14.1C23.8 7.2 16 1.3 9.6 3.1 1 5.4.4 17.8 9 20.6c3.4 1.1 5-.7 4-3.1-.8-2 .9-3 3.2-2.4 2.1.4 3.8.3 4.5-1Z M7 12h.35M10 8h.35M15 8.5h.35M8.5 16h.35',
 fly:'m2 11 19-8-6.8 18-3.6-7.4z M10.6 13.6 21 3',
 camera:'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2 M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 sliders:'M3 7h3m6 0h9M3 17h9m6 0h3 M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 collapse:'m6 16 6-6 6 6 M5 5h14',back:'M20 12H4m7-7-7 7 7 7',close:'M6 6l12 12M18 6 6 18',
 seal:'M3 17 9 6l7 12m-4-7 3-4 6 11H3m5 3h12 M20 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 down:'m6 9 6 6 6-6',play:'M7 4v16l13-8z',stop:'M6 6h12v12H6z',
};
function icon(name){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function button(id,label,glyph,caption=''){
 const el=document.createElement('button');
 el.type='button';el.id=id;el.title=label;el.setAttribute('aria-label',label);
 el.innerHTML=icon(glyph);
 if(caption){const span=document.createElement('span');span.textContent=caption;el.append(span);}
 return el;
}
export function captureColors(canvas){
 if(!document.documentElement.classList.contains('gallery-mono'))return canvas;
 const copy=document.createElement('canvas');
 copy.width=canvas.width;copy.height=canvas.height;
 const ctx=copy.getContext('2d');ctx.filter='grayscale(1)';ctx.drawImage(canvas,0,0);
 return copy;
}
export function mountControls(options){
 const {title,settings,lang='en'}=options;
 const t=(en,zh)=>lang==='zh'?zh:en;
 const root=document.createElement('div');
 root.className='gallery-tools';
 root.innerHTML='<a class="gallery-back" href="/">'+icon('back')+'<strong lang="zh-Hans"></strong></a><div class="gallery-bar" role="group"></div><section id="gallery-views" class="gallery-panel" hidden></section>';
 const back=root.querySelector('a'),bar=root.querySelector('.gallery-bar'),views=root.querySelector('#gallery-views');
 back.querySelector('strong').textContent=title;
 back.title=t('All paintings','全部画作');
 back.setAttribute('aria-label',title+' · '+back.title);
 bar.setAttribute('aria-label',t('Painting controls','画作控制'));
 const audio=button('sound',t('Sound','声音'),'muted',t('Sound','声音'));
 const color=button('color',t('Color','彩色'),'color',t('Color','彩色'));
 const fly=button('flights',t('Flights and views','飞览与视角'),'fly',t('Fly','飞览'));
 fly.insertAdjacentHTML('beforeend',icon('down'));
 const camera=button('save',t('Save picture','保存截图'),'camera');
 const custom=button('controls',t('Customize','自定义'),'sliders',t('Customize','自定义'));
 const fold=button('collapse',t('Collapse controls','收起工具栏'),'collapse');
 const restore=button('restore',t('Show controls','展开工具栏'),'seal');
 bar.append(audio,color,fly,camera,custom,fold);root.append(restore);
 document.body.append(root);
 const life=new AbortController(),listen=(el,type,fn,capture=false)=>el.addEventListener(type,fn,{signal:life.signal,capture});
 const panels=[[fly,views,t('Flights & views','飞览与视角')],[custom,settings,t('Customize','自定义')]];
 const swatches=new Map();
 if(options.colors){
  const colors=document.createElement('section');
  colors.id='gallery-colors';
  panels.push([color,colors,t('Color & ink','设色与笔墨')]);
  color.insertAdjacentHTML('beforeend',icon('down'));
  for(const {id,label,tones,select} of options.colors){
   const choice=document.createElement('button');
   choice.type='button';choice.textContent=label;
   choice.className='gallery-swatch';choice.dataset.color=id;
   const strip=document.createElement('span');strip.setAttribute('aria-hidden','true');
   for(const pigment of tones){
    const chip=document.createElement('i');
    chip.style.backgroundColor=pigment;strip.append(chip);
   }
   choice.prepend(strip);
   choice.onclick=()=>{select();close(true);};
   colors.append(choice);swatches.set(id,choice);
  }
  root.append(colors);
 }
 const headings=[];
 for(const [trigger,panel,label] of panels){
  trigger.setAttribute('aria-controls',panel.id);
  const heading=document.createElement('div');
  heading.className='gallery-heading';heading.textContent=label;
  const x=button('close-'+panel.id,t('Close','关闭'),'close');
  x.onclick=()=>close(true);heading.append(x);panel.prepend(heading);headings.push(heading);
  panel.classList.add('gallery-panel');
  panel.setAttribute('aria-label',label);
  trigger.onclick=()=>show(panel.hidden?panel:null,true);
 }
 function show(next,focus=false){
  for(const [trigger,panel] of panels){
   panel.hidden=panel!==next;trigger.setAttribute('aria-expanded',String(!panel.hidden));
  }
  if(next===settings)options.onCustomize?.();
  if(next&&focus){next.scrollTop=0;next.querySelector('button')?.focus({preventScroll:true});}
 }
 function close(focus=false){
  const active=panels.find(([,p])=>!p.hidden);
  show(null);if(focus)active?.[0].focus({preventScroll:true});
 }
 const html=document.documentElement;
 function collapse(hidden){
  close();html.classList.toggle('gallery-quiet',hidden);
  back.hidden=bar.hidden=hidden;restore.hidden=!hidden;
  options.onCollapse?.(hidden);
  (hidden?restore:fold).focus({preventScroll:true});
 }
 fold.onclick=()=>collapse(true);restore.onclick=()=>collapse(false);
 const quiet=html.classList.contains('gallery-quiet');
 bar.hidden=back.hidden=quiet;restore.hidden=!quiet;show(null);
 for(const group of options.groups){
  const label=document.createElement('div');label.className='gallery-subhead';label.textContent=group.title;
  const list=document.createElement('div');list.className=group.tours?'gallery-tours':'gallery-places';
  for(const [name,run,duration] of group.items){
   const b=document.createElement('button');b.type='button';b.textContent=name;
   if(group.tours)b.insertAdjacentHTML('afterbegin',icon('play'));
   if(duration){const time=document.createElement('small');time.textContent=duration;b.append(time);}
   b.onclick=()=>{close(true);run();};list.append(b);
  }
  views.append(label,list);
 }
 function sync({sound,ready=true,saving=false,colorId}){
  if(options.colors){
   color.disabled=!ready;
   if(colorId){
    html.classList.toggle('gallery-mono',colorId==='mono');
    for(const [id,button] of swatches)button.setAttribute('aria-pressed',String(id===colorId));
    color.title=swatches.get(colorId)?.textContent??t('Custom colors','自定设色');
   }
  }
  audio.setAttribute('aria-pressed',String(sound));
  audio.innerHTML=icon(sound?'sound':'muted')+'<span>'+t('Sound','声音')+'</span>';
  audio.title=sound?t('Mute sound','关闭声音'):t('Enable sound','开启声音');
  for(const b of [fly,custom,camera])b.disabled=!ready;
  camera.disabled||=saving;
 }
 function setColor(enabled){
  html.classList.toggle('gallery-mono',!enabled);
  color.setAttribute('aria-pressed',String(enabled));
  color.title=enabled?t('Switch to monochrome','切换为水墨'):t('Restore color','恢复彩色');
 }
 if(!options.colors){
  setColor(!html.classList.contains('gallery-mono'));
  color.onclick=()=>setColor(html.classList.contains('gallery-mono'));
 }
 audio.onclick=()=>options.onSound();
 camera.onclick=()=>options.onSave();
 listen(document,'pointerdown',e=>{
  if(!root.contains(e.target)&&!settings.contains(e.target))close();
 },true);
 listen(document,'keydown',e=>{
  if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open],.modal[style*="grid"]'))return;
  if(e.key==='Escape'&&panels.some(([,p])=>!p.hidden)){
   close(true);e.preventDefault();e.stopImmediatePropagation();
  }else if(e.key.toLowerCase()==='h'&&!e.target.matches('input:not([type=range],[type=checkbox]),select,textarea,[contenteditable]')){
   collapse(!bar.hidden);e.preventDefault();
  }
 },true);
 // The forms can live in a React tree before the floating bar in tab order.
 listen(document,'keydown',e=>{
  if(e.key!=='Tab')return;
  const active=panels.find(([,p])=>!p.hidden);if(!active)return;
  const items=[...active[1].querySelectorAll('button:not(:disabled),select,input:not(:disabled),a[href],summary')].filter(b=>b.getClientRects().length);
  if(e.target===(e.shiftKey?items[0]:items.at(-1))){e.preventDefault();close(true);}
 });
 sync({sound:false});
 return {sync,close,collapse,fly,destroy(){life.abort();root.remove();headings.forEach(el=>el.remove());}};
}
