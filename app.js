'use strict';
const D=window.UI_DATA, $=s=>document.querySelector(s), NS='http://www.w3.org/2000/svg';
const titles={splash:'开屏广告',home:'首页',search:'搜索结果','no-search':'无搜索结果','detail-image':'图片模板详情','detail-video':'视频模板详情',creating:'正在制作',complete:'制作完成','save-image':'保存效果','save-video':'保存效果 · 视频','confirm-video':'保存效果二次确认',saved:'保存成功',works:'作品',empty:'作品 · 缺省页','work-image':'图片作品详情','work-video':'视频作品详情',profile:'我的','profile-in':'我的 · 登录之后',about:'关于我们','ad-image':'插页广告 · 图片','ad-video':'插页广告 · 视频',categories:'全部分类',language:'选择语言',login:'登录弹窗','invite-share':'推荐给朋友 · 分享',logout:'退出登录','edit-profile':'编辑资料',delete:'删除作品','exit-creating':'退出制作确认','stop-creating':'取消制作确认',failed:'制作未成功',watermark:'去水印解锁','exit-save':'退出保存确认','work-share':'作品分享'};
const groups=[['首页与模板',['splash','language','home','categories','search','no-search','detail-image','detail-video']],['制作与保存',['ad-image','ad-video','creating','exit-creating','stop-creating','failed','complete','save-image','watermark','save-video','confirm-video','exit-save','saved','work-share']],['作品',['works','empty','delete','work-image','work-video']],['个人中心',['profile','login','profile-in','invite-share','logout','edit-profile','about']]];
const modalKeys=new Set(['language','categories','login','invite-share','logout','edit-profile','delete','exit-creating','stop-creating','failed','watermark','exit-save','work-share']);
let state={screen:'splash',modal:null,type:'image',quality:'hd',logged:false,name:'谷歌名称',search:'',uploaded:0,watermark:false,unlocks:{},deleted:[],language:null,languagePromptSeen:false};
try{const saved=JSON.parse(localStorage.getItem('firevidu-ui-demo')||'null');if(saved)Object.assign(state,saved,{screen:'splash',modal:null});}catch{}
let adPresentation='interstitial',trialAd=null;
let stack=[],timer=null,adNext=null,modalReturn=null,deleteTarget=0,profileInput=null,searchInput=null;
function persist(){try{localStorage.setItem('firevidu-ui-demo',JSON.stringify({...state,screen:'home',modal:null}));}catch{}}
function status(s){$('#demo-status').textContent=s;}
function entries(k){return(D.layers[k]||[]).filter(x=>x.visible);}
function find(k,text){return entries(k).find(x=>x.type==='text'&&x.text.trim()===text);}
function node(root,id){return root.querySelector('[id="'+id+'"]');}
function setText(root,l,value){if(!l)return;const el=node(root,l.id);if(!el)return;const tsp=el.querySelector('tspan');if(tsp){tsp.textContent=value;let next=tsp.nextElementSibling;while(next){const n=next.nextElementSibling;next.remove();next=n;}}else el.textContent=value;}
function hide(root,l){if(l){const el=node(root,l.id);if(el)el.style.visibility='hidden';}}
function region(root,k,label,x,y,w,h,fn){const b=document.createElement('button');b.className='hotspot';b.type='button';b.setAttribute('aria-label',label);b.dataset.action=label;b.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;b.onclick=e=>{e.stopPropagation();fn(e)};root.appendChild(b);return b;}
function controlBox(k,l){const cx=l.x+l.w/2,cy=l.y+l.h/2;return entries(k).filter(r=>['rectangle','group'].includes(r.type)&&r.w>=l.w&&r.w<=360&&r.h>=30&&r.h<=66&&cx>=r.x&&cx<=r.x+r.w&&cy>=r.y&&cy<=r.y+r.h).sort((a,b)=>a.w*a.h-b.w*b.h)[0];}
function bind(root,k,text,fn,pad=8){const l=find(k,text);if(!l)return;const box=controlBox(k,l);if(box)return region(root,k,text,box.x,box.y,box.w,box.h,fn);return region(root,k,text,l.x-pad,l.y-pad,l.w+pad*2,l.h+pad*2,fn);}
function nativeGroup(root,k,name,fn){for(const l of entries(k).filter(x=>x.type==='group'&&x.nativeName===name))region(root,k,name,l.x,l.y,l.w,l.h,fn);}
function input(root,k,l,label,value,onchange){if(!l)return null;hide(root,l);const el=document.createElement('input');el.className='text-input';el.setAttribute('aria-label',label);el.value=value;el.style.cssText=`left:${l.x}px;top:${l.y}px;width:${l.w}px;height:${Math.max(22,l.h)}px`;el.oninput=()=>onchange(el.value);if(label==='昵称'){el.style.width='275px';}if(label==='搜索模板'){el.style.width='240px';}root.appendChild(el);return el;}
function fit(){const h=Number($('#phone').dataset.height||812),available=$('#stage').getBoundingClientRect(),s=Math.min(1,(available.height-12)/h,(available.width-24)/375);$('#phone').style.height=h+'px';$('#phone').style.transform=`scale(${s})`;$('#phone-wrap').style.width=375*s+'px';$('#phone-wrap').style.height=h*s+'px';}
function stopTimer(){if(timer){clearInterval(timer);clearTimeout(timer);timer=null;}}
function go(k,record=true){if(window.AD_REVIEW?.beforeGo(k,record))return;const retry=window.NEW_UI?.preparedRetry;if(retry&&k!==retry.screen){if(window.NEW_UI.requestPreparedRetryExit(()=>go(k,record)))return;window.NEW_UI.clearPreparedRetry();}if(!['ad-image','ad-video'].includes(k))trialAd=null;window.TEMPLATE_METRICS?.onNavigate(k,record,state.screen);document.querySelector('.demo-toast')?.remove();window.WALLPAPER_V2?.onNavigate(k);stopTimer();closeModal(false);if(record&&state.screen!==k)stack.push(state.screen);state.screen=k;render();persist();}
function back(){
 if(state.modal){closeModal();return;}
 if(window.NEW_UI?.exitPreparedRetry())return;
 while(stack.length){
  let previous=stack.pop();
  if(previous==='profile'||previous==='profile-in')previous=state.logged?'profile-in':'profile';
  if(previous===state.screen)continue;
  go(previous,false);
  return;
 }
 go('home',false);
}
// Completing or abandoning a flow removes its intermediate screens from Back history.
function trimHistoryFrom(screen){
 const index=stack.lastIndexOf(screen);
 if(index>=0)stack.length=index;
}
function returnToScreen(screen,previous=screen){
 if(screen==='home')stack.length=0;
 else trimHistoryFrom(previous);
 go(screen,false);
}
function profile(){go(state.logged?'profile-in':'profile');}
function nav(root,k){const es=entries(k);for(const label of ['首页','作品','我的']){const l=es.find(x=>x.type==='text'&&x.text===label&&x.y>650);if(l)region(root,k,'底部导航 · '+label,Math.max(0,l.x-25),l.y-35,100,74,()=>label==='首页'?go('home'):label==='作品'?go(state.deleted.length>=3?'empty':'works'):profile());}}
function attachBack(root,k){for(const l of entries(k).filter(x=>x.type==='group'&&(x.nativeName==='返回'||(k==='about'&&x.nativeName==='返回备份'))))region(root,k,'返回',l.x-5,l.y-5,l.w+10,l.h+10,()=>{if(k==='creating')openModal('exit-creating');else if(k==='confirm-video')returnToScreen('save-video');else if(k==='save-video')openModal('exit-save');else if(k==='save-image')openModal('exit-save');else back();});}
function ads(root,k){for(const l of entries(k).filter(x=>x.type==='group'&&/关闭|删除/.test(x.nativeName)&&x.w<=24&&x.y>600))region(root,k,'关闭横幅广告',l.x-4,l.y-4,l.w+8,l.h+8,()=>hideBanner(root,k));}
function hideBanner(root,k){
 const layers=entries(k),labels=layers.filter(x=>x.type==='text'&&/横幅广告\s*Banner/i.test(x.text));
 for(const label of labels){
  const group=layers.filter(x=>x.type==='group'&&x.w>=300&&x.h<=75&&label.x>=x.x&&label.y>=x.y&&label.x+label.w<=x.x+x.w&&label.y+label.h<=x.y+x.h).sort((a,b)=>a.w*a.h-b.w*b.h)[0];
  if(group)hide(root,group);
 }
 for(const close of root.querySelectorAll('[data-action="关闭横幅广告"]'))close.hidden=true;
 status('已关闭本页横幅广告（本地演示）');
}
function start(type,metadata){if(window.NEW_UI?.requestPreparedRetryExit(()=>start(type,metadata)))return;window.NEW_UI?.clearPreparedRetry();window.RETRY_PHOTOS?.reset();window.VIP_ACCESS?.selectTemplate(metadata||{id:'ordinary-'+type,type,vip:false});window.TEMPLATE_METRICS?.start(metadata);state.type=type;state.watermark=false;state.quality='hd';state.uploaded=0;state.imagePhotoSlots=[];state.unlocks={};go(type==='video'?'detail-video':'detail-image');}
function adAllowed(name){const audience=window.NEW_UI?.member.active&&state.logged?'member':'regular';return window.AD_CONFIG?window.AD_CONFIG.isEnabled(name,audience):window.ADMIN_UI?.adEnabled(name,audience)!==false;}
function startCreating(){if(!['detail-image','detail-video'].includes(state.screen))return;if(!window.NEW_UI?.hasPreparedRetry()&&(!state.uploaded||(state.screen==='detail-image'&&!imagePhotoSlots().includes(1)))){toast(state.type==='video'?'请先上传照片，再开始预览':'请先上传照片，再开始制作');return;}if(window.NEW_UI?.beginPreparedRetry(()=>startCreatingCore(true)))return;const proceed=({skipInterstitial=false}={})=>startCreatingCore(skipInterstitial);if(window.VIP_ACCESS?.beforeCreate(proceed))return;return proceed();}
function startCreatingCore(skipInterstitial=false){if(!state.uploaded){toast(state.type==='video'?'请先上传照片，再开始预览':'请先上传照片，再开始制作');return;}window.TEMPLATE_METRICS?.create();if(state.type==='video'){state.videoSaving=false;go('save-video');return;}if(skipInterstitial||!adAllowed('制作同款开始制作插页广告')){go('creating');return;}adPresentation='interstitial';window.AD_REVIEW?.setPlayback('interstitial','detail-image');adNext='creating';go('ad-image');}
function playAd(done,base=state.screen,adType='rewarded',trial=null,returnToBase=true){
 adPresentation=adType;
 trialAd=trial&&{...trial,ready:adType==='interstitial'};
 window.AD_REVIEW?.setPlayback(adType,base);
 const ad=state.type==='video'?'ad-video':'ad-image';
 adNext=trial||!returnToBase?done:()=>{go(base,false);done();};
 go(ad,false);
}
function renderTrialAd(root){
 const current=trialAd;
 const panel=document.createElement('section');
 panel.className='review-playing-ad trial-playing-ad';
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-modal','true');
 panel.setAttribute('aria-label',current.label);
 const title=document.createElement('strong');
 title.textContent=current.label;
 const status=document.createElement('small');
 status.setAttribute('aria-live','polite');
 const control=document.createElement('button');
 control.type='button';
 control.dataset.trialAdControl='';
 function drawControls(){
  status.textContent=current.ready&&adPresentation==='rewarded'?'观看完成':'本地广告模拟';
  control.textContent=current.ready?'关闭广告':'取消观看';
 }
 control.onclick=()=>{
  if(trialAd!==current)return;
  if(current.ready){finishAd();return;}
  stopTimer();
  trialAd=null;
  adNext=null;
  current.cancel();
 };
 drawControls();
 panel.append(title,status,control);
 root.append(panel);
 control.focus({preventScroll:true});
 if(!current.ready)timer=setTimeout(()=>{
  if(trialAd!==current)return;
  current.ready=true;
  if(current.autoAdvance)finishAd();
  else drawControls();
 },1800);
}
function pickQuality(q){const proceed=()=>pickQualityCore(q);if(window.VIP_ACCESS?.beforeResultAction(proceed))return;return proceed();}
function pickQualityCore(q){window.TEMPLATE_METRICS?.beginSave();state.quality=q;window.INVITE_UI?.noteSaveUnlock(q==='standard'?'free':null);if(state.type==='image')state.imageSaveOrigin=state.screen;go(state.type==='video'?'confirm-video':'save-image');}
function finishSave(){const proceed=()=>finishSaveCore();if(window.VIP_ACCESS?.beforeResultAction(proceed))return;return proceed();}
function finishSaveCore(){
 if(state.type==='video'){
  trimHistoryFrom('save-video');
  stack.push('save-video');
  state.videoSaving=true;
  go('creating',false);
 }else{
  returnToScreen(state.imageSaveOrigin||'complete');
  window.TEMPLATE_METRICS?.saved();toast('作品已保存至相册');window.TEMPLATE_METRICS?.decorate();
 }
}
function saveNow(){const proceed=()=>saveNowCore();if(window.VIP_ACCESS?.beforeResultAction(proceed))return;return proceed();}
function saveNowCore(){const q=state.quality;const key=q+'-'+state.type;if(q==='standard'||state.unlocks[key]){finishSave();return}let remaining=q==='uhd'?2:1;function one(){playAd(()=>{remaining--;if(remaining>0)one();else{window.INVITE_UI?.noteSaveUnlock('ad');state.unlocks[key]=true;finishSave();}},state.screen)}one();}
function toast(message){document.querySelector('.demo-toast')?.remove();const el=document.createElement('div');el.className='demo-toast';el.setAttribute('role','status');el.textContent=message;$('#phone').appendChild(el);setTimeout(()=>el.remove(),2400);status(message+'（本地演示）');}
function updateWatermark(root,k){if(!state.watermark)return;for(const l of entries(k).filter(x=>x.type==='bitmap'&&/编组 46|水印/.test(x.nativeName)))hide(root,l);const wm=find(k,'去水印');if(wm)setText(root,wm,'已去水印');}
function imagePhotoSlots(){
 // Older saved demos placed photos into slot 1 and then slot 2.
 return state.imagePhotoSlots||[1,2].slice(0,state.uploaded||0);
}
function drawDemoPhoto(root,k,number){
 const box=k==='detail-image'?{x:25,y:number===1?462:565,w:47,h:63}:{x:133,y:565,w:108,h:108};
 const ref=entries(k).find(layer=>layer.type==='bitmap'&&layer.w>10&&layer.w<200);
 if(!ref)return;
 const original=node(root,ref.id);
 const img=original?.matches('image')?original:original?.querySelector('image');
 const src=img?.getAttribute('href')||img?.getAttribute('xlink:href');
 if(!src)return;
 root.querySelector('.new-photo[data-slot="'+number+'"]')?.remove();
 const photo=document.createElement('img');photo.className='new-photo';photo.dataset.slot=number;
 photo.alt='已上传的演示照片';photo.src=src;
 photo.style.cssText=`left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px`;
 root.appendChild(photo);
}
function upload(root,k,number=1){
 if(k==='detail-image'){
  state.imagePhotoSlots=[...new Set([...imagePhotoSlots(),number])];
  state.uploaded=state.imagePhotoSlots.length;
 }else state.uploaded=Math.min((state.uploaded||0)+1,9);
 drawDemoPhoto(root,k,number);persist();
 if(window.NEW_UI?.hasPreparedRetry()){status('照片已确认，请点击开始制作；本次不显示插页广告。');return;}
 if(k==='detail-image'){status('照片已选择，请点击开始制作。');return;}
 startCreating();
}
function updateDirectory(){
 if(!state.modal&&state.logged&&['home','profile-in','new-invite'].includes(state.screen))queueMicrotask(()=>window.INVITE_UI?.notifyRewards());
 const languageNote=$('#language-selection-note');
 if(languageNote)languageNote.hidden=state.modal!=='language';
 const isWallpaperHistory=state.screen==='new-wallpaper-history-detail'||
  (['works','empty'].includes(state.screen)&&window.WALLPAPER_V2?.activeWorksTab==='wallpapers');
 const wallpaperHistoryNote=$('#wallpaper-history-rule-note');
 if(wallpaperHistoryNote)wallpaperHistoryNote.hidden=state.modal==='language'||!isWallpaperHistory;
 const vipWallpaperNote=$('#vip-wallpaper-rule-note');
 if(vipWallpaperNote)vipWallpaperNote.hidden=state.modal==='language'||isWallpaperHistory||!$('#screen .wp-v2-preview-body')||window.VIP_ACCESS?.getWallpaper().vip!==true;
 const framingNote=$('#wallpaper-framing-note');
 if(framingNote){
  const generating=state.screen==='new-wallpaper-custom-generating';
  framingNote.hidden=state.modal==='language'||!['new-wallpaper-custom','new-wallpaper-custom-generating','new-wallpaper-custom-result'].includes(state.screen);
  framingNote.querySelector('[data-framing-copy]').hidden=generating;
 }
 document.querySelectorAll('nav button').forEach(el=>el.classList.toggle('active',el.dataset.key===(state.modal||state.screen)));$('#scene-title').textContent=['ad-image','ad-video'].includes(state.screen)?(adPresentation==='rewarded'?'激励广告':'插页广告'):titles[state.modal||state.screen];}
function render(){const k=state.screen,root=$('#screen');window.INVITE_UI?.clearPage();root.classList.remove('wallpaper-search-page');if(window.WALLPAPER_RANKING?.renderSearch(k,root)){updateDirectory();fit();return;}if(k==='splash'&&!adAllowed('启动页开屏广告')){openHomeAfterSplash();return;}if(k==='creating'&&!adAllowed('正在制作激励广告')){state.unlocks['hd-'+state.type]=true;window.INVITE_UI?.noteSaveUnlock('free','hd');}if(window.INVITE_UI?.render(k,root)){updateDirectory();fit();return;}if(window.BILLING_POLICY?.render(k,root)){updateDirectory();fit();return;}if(window.WALLPAPER_V2?.render(k,root)){updateDirectory();fit();return;}if(window.VIP_ACCESS?.render(k,root)){updateDirectory();fit();return;}if(window.NEW_UI?.render(k,root)){window.VIP_CATALOG?.enhance(k,root);window.BILLING_POLICY?.enhance(k,root);window.WALLPAPER_V2?.enhance(k,root);updateDirectory();fit();return;}root.innerHTML=D.svg[k]||'';$('#phone').dataset.height=D.scenes.find(x=>x.key===k)?.height||812;attachBack(root,k);nav(root,k);ads(root,k);updateWatermark(root,k);status('按原稿演示 · 登录、广告与制作均为本地模拟');
 if(['home','search','no-search'].includes(k)){
  const l=entries(k).find(x=>x.type==='text'&&/搜索内容|已经输入/.test(x.text));searchInput=input(root,k,l,'搜索模板',state.search,v=>state.search=v);if(searchInput){searchInput.classList.add('search-input');searchInput.placeholder='搜索内容搜索内容';searchInput.onkeydown=e=>{if(e.key==='Enter')search();};}
  if(k!=='home')region(root,k,'搜索',321,48,45,36,search);
  if(k==='home'){region(root,k,'更多分类',326,96,34,34,()=>openModal('categories'));region(root,k,'图片模板 · 人物',15,184,165,265,()=>start('image'));region(root,k,'图片模板 · 头像',195,184,165,265,()=>start('image'));region(root,k,'视频模板 · KING',15,459,165,266,()=>start('video'));for(const label of ['全部','精选','个人形象','亲友关系','庆典祝福'])bind(root,k,label,()=>{document.querySelectorAll('.select-ring').forEach(x=>x.remove());const l=find(k,label);if(l){const el=document.createElement('span');el.className='select-ring';el.style.cssText=`left:${l.x-3}px;top:${l.y-2}px;width:${l.w+6}px;height:${l.h+4}px`;root.appendChild(el);}});}
  if(k==='search'){region(root,k,'搜索结果 · 图片模板一',15,130,165,267,()=>start('image'));region(root,k,'搜索结果 · 图片模板二',195,130,165,267,()=>start('image'));region(root,k,'搜索结果 · 视频模板',15,420,165,258,()=>start('video',window.VIP_ACCESS?.currentTemplate));}
 }
 if(['detail-image','detail-video'].includes(k)){state.type=k==='detail-video'?'video':'image';if(k==='detail-image'){
  if(!window.NEW_UI?.hasPreparedRetry())for(const number of imagePhotoSlots())drawDemoPhoto(root,k,number);
  region(root,k,'上传图片1',15,447,345,93,()=>upload(root,k,1));region(root,k,'上传图片2',15,550,345,93,()=>upload(root,k,2));
 }else{region(root,k,'上传图片',133,565,108,108,()=>upload(root,k));for(const x of [15,133,251])region(root,k,'编辑已选照片',x,447,108,108,()=>upload(root,k));}bind(root,k,'开始制作',startCreating,20);}
 if(k==='creating'){bind(root,k,'取消制作',()=>openModal('stop-creating'),14);bind(root,k,'Cancel',()=>openModal('stop-creating'),14);bind(root,k,'解锁高清',()=>playAd(()=>{state.unlocks['hd-'+state.type]=true;window.INVITE_UI?.noteSaveUnlock('ad','hd');go('creating',false)}),10);bind(root,k,'高清解锁',()=>playAd(()=>{state.unlocks['hd-'+state.type]=true;window.INVITE_UI?.noteSaveUnlock('ad','hd');go('creating',false)}),10);bind(root,k,'立即解锁',()=>playAd(()=>{state.unlocks['hd-'+state.type]=true;window.INVITE_UI?.noteSaveUnlock('ad','hd');go('creating',false)}),10);const unlocked=find(k,'已解锁'),lockText=find(k,'解锁高清');const unlockedGroup=entries(k).find(l=>l.nativeName==='编组 19备份 8'),lockGroup=entries(k).find(l=>l.nativeName==='编组 19备份 6'&&l.x===30);const pill=(group,text)=>node(root,group?.id)||node(root,text?.id)?.parentElement?.parentElement,unlockedEl=pill(unlockedGroup,unlocked),lockEl=pill(lockGroup,lockText);if(state.unlocks['hd-'+state.type]){if(lockEl)lockEl.style.visibility='hidden';if(unlockedEl){unlockedEl.style.visibility='visible';unlockedEl.setAttribute('transform','translate(30, 437)');}root.querySelector('[data-action="解锁高清"]')?.remove();}else{if(unlockedEl)unlockedEl.style.visibility='hidden';if(lockEl)lockEl.style.visibility='visible';}bind(root,k,'了解广告',()=>status('当前为本地广告演示，不打开真实广告落地页'));let p=0;const l=find(k,'78%');timer=setInterval(()=>{if(state.modal)return;p+=4;if(l)setText(root,l,Math.min(100,p)+'%');const bar=entries(k).find(x=>x.type==='rectangle'&&x.h===4&&x.w>190&&x.w<250);const be=bar&&node(root,bar.id);if(be)be.setAttribute('width',259*Math.min(p,100)/100);if(p>=100){stopTimer();if(state.type==='video'&&state.videoSaving){state.videoSaving=false;window.TEMPLATE_METRICS?.saved();go('saved',false);}else go('complete',false);}},240);}
 if(['complete','save-video','work-image'].includes(k)){if(k==='work-image')state.type='image';bind(root,k,'高清保存',()=>pickQuality('hd'),15);bind(root,k,'超清保存',()=>pickQuality('uhd'),15);bind(root,k,'普通保存',()=>pickQuality('standard'),15);bind(root,k,'再次制作',()=>start(state.type,window.VIP_ACCESS?.currentTemplate),10);bind(root,k,'更多',()=>openModal('work-share'),14);for(const name of ['WhatsApp','Instagram','Facebook'])bind(root,k,name,()=>openModal('work-share'),14);if(k==='work-image'){region(root,k,'分享作品',294,51,30,30,()=>openModal('work-share'));region(root,k,'删除作品',330,51,30,30,()=>openModal('delete'));}if(k==='save-video'){const row=entries(k).find(l=>l.type==='group'&&l.y>690&&l.w>350);if(row)region(root,k,'编辑视频照片',row.x,row.y,row.w,row.h,()=>{go('detail-video');});}}
 if(['save-image','confirm-video'].includes(k)){bind(root,k,'确认保存',saveNow,18);bind(root,k,'去水印',()=>openModal('watermark'),18);const desc=entries(k).find(l=>l.type==='text'&&/观看1条广告/.test(l.text));const label=state.quality==='standard'?'限时免广告':state.unlocks[state.quality+'-'+state.type]?'已解锁，本次免广告':state.quality==='uhd'?'观看2条广告，解锁超清权益':'观看1条广告，解锁高清权益';setText(root,desc,label);const qt=entries(k).find(l=>l.type==='text'&&/画质 · 图片效果预览/.test(l.text));setText(root,qt,(state.quality==='standard'?'普通':state.quality==='uhd'?'超清':'高清')+'画质 · 图片效果预览');}
 if(['complete','save-video','save-image','confirm-video','work-image'].includes(k)){const l=entries(k).find(l=>l.type==='group'&&/编组 2备份/.test(l.nativeName)&&l.w===30&&l.h===30);if(l)region(root,k,'右上角去水印',l.x,l.y,l.w,l.h,()=>openModal('watermark'));}
 if(k==='saved'){bind(root,k,'返回首页',()=>returnToScreen('home'),20);bind(root,k,'更多',()=>openModal('work-share'),15);for(const name of ['WhatsApp','Instagram','Facebook'])bind(root,k,name,()=>openModal('work-share'),15);}
 if(k==='work-video'){state.type='video';bind(root,k,'再次制作',()=>start('video',window.VIP_ACCESS?.currentTemplate),20);region(root,k,'分享作品',294,51,30,30,()=>openModal('work-share'));region(root,k,'删除作品',330,51,30,30,()=>openModal('delete'));}
 if(k==='works'){
  setText(root,find(k,'共3个作品'),'共'+Math.max(0,3-state.deleted.length)+'个作品');
  const cards=[{x:15,y:133,t:'image'},{x:195,y:133,t:'image'},{x:15,y:409,t:'video'}];cards.forEach((c,i)=>{if(state.deleted.includes(i)){for(const l of entries(k).filter(l=>l.x>=c.x-1&&l.x<c.x+166&&l.y>=c.y-1&&l.y<c.y+270))hide(root,l);return}region(root,k,'打开'+(c.t==='video'?'视频':'图片')+'作品'+(i+1),c.x,c.y,165,266,()=>{state.type=c.t;window.VIP_ACCESS?.selectTemplate({id:'historical-'+i,type:c.t,vip:false});deleteTarget=i;go(c.t==='video'?'work-video':'work-image');});region(root,k,'删除作品'+(i+1),c.x+138,c.y+4,26,26,()=>{deleteTarget=i;openModal('delete');});});
 }
 if(k==='empty')bind(root,k,'去创作',()=>go('home'),16);
 if(['profile','profile-in'].includes(k)){
  if(k==='profile-in')setText(root,find(k,'谷歌名称'),state.name);
  region(root,k,k==='profile'?'登录 FireVidu':'编辑资料',20,95,335,92,()=>openModal(k==='profile'?'login':'edit-profile'));
  for(const [t,action] of [['选择语言',()=>openModal('language')],['推荐给朋友',()=>openModal('invite-share')],['关于我们',()=>go('about')],['退出登录',()=>openModal('logout')]]){const l=find(k,t);if(l)region(root,k,t,20,l.y-17,335,60,action);}
  for(const t of ['服务条款','隐私政策']){const l=find(k,t);if(l)region(root,k,t,20,l.y-17,335,60,()=>t==='服务条款'&&window.BILLING_POLICY?window.BILLING_POLICY.open('terms'):status(t+'：原入口已保留，等待提供目标内容'));}
 }
 if(['ad-image','ad-video'].includes(k)){for(const l of entries(k).filter(l=>l.type==='text'&&/插页广告/.test(l.text)))setText(root,l,l.text.replace(/插页广告/g,adPresentation==='rewarded'?'激励广告':'插页广告'));}
 if(['ad-image','ad-video'].includes(k)&&trialAd)renderTrialAd(root);
 else if(['splash','ad-image','ad-video'].includes(k)){region(root,k,'演示广告完成',0,0,375,812,finishAd);timer=setTimeout(finishAd,k==='splash'?1600:1800);}
 window.NEW_UI?.enhance(k,root);window.VIP_CATALOG?.enhance(k,root);window.BILLING_POLICY?.enhance(k,root);window.WALLPAPER_V2?.enhance(k,root);updateDirectory();fit();window.TEMPLATE_METRICS?.onListRender(k);window.TEMPLATE_METRICS?.decorate();
}
const LANGUAGE_OPTIONS = ['English', '简体中文'];
function preferredSystemLanguage(){
 const [language, scriptOrRegion] = (navigator.language || '').toLowerCase().split('-');
 const simplifiedChinese = language === 'zh' && !['hant', 'tw', 'hk', 'mo'].includes(scriptOrRegion);
 return LANGUAGE_OPTIONS[simplifiedChinese ? 1 : 0];
}
function openHomeAfterSplash(){
 go('home',false);
 if(state.languagePromptSeen)return;
 if(!LANGUAGE_OPTIONS.includes(state.language))state.language = preferredSystemLanguage();
 state.languagePromptSeen = true;
 persist();
 openModal('language');
}
function search(){state.search=(searchInput?.value||state.search||'').trim();go(!state.search||/模板|人物|照片|king|头像|写真|视频|图片/i.test(state.search)?'search':'no-search');}
function finishAd(){if(!['splash','ad-image','ad-video'].includes(state.screen))return;stopTimer();if(state.screen==='splash'){openHomeAfterSplash();return}const target=adNext;adNext=null;trialAd=null;if(typeof target==='function')target();else go(target||'creating',false);}
function closeModal(refresh=true){
 if(state.modal==='login'&&!state.logged)window.NEW_UI?.cancelLoginIntent();
 state.modal=null;$('#modal-host').innerHTML='';if(refresh){updateDirectory();fit();}profileInput=null;}
function openModal(k){if(k==='work-share'&&window.VIP_ACCESS?.beforeResultAction(()=>openModalCore(k)))return;return openModalCore(k);}
function openModalCore(k){if(k==='watermark'&&window.NEW_UI){window.NEW_UI.unlockWatermark();return;}if(!modalKeys.has(k))return;if(k==='watermark'&&state.watermark){status('当前作品已去水印，本次无需再次解锁');return;}state.modal=k;const host=$('#modal-host');host.innerHTML='';const mask=document.createElement('div');mask.className='modal-mask';mask.onclick=()=>closeModal();host.appendChild(mask);const sheet=document.createElement('div');sheet.className='modal-sheet';const info=D.scenes.find(s=>s.key===k),w=info.width,h=info.height,ph=Number($('#phone').dataset.height);let x=(375-w)/2,y=(ph-h)/2;if(['categories','login','invite-share','edit-profile','work-share'].includes(k)){x=(375-w)/2;y=ph-h;}sheet.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;sheet.innerHTML=D.svg[k];host.appendChild(sheet);updateWatermark(sheet,k);if(['categories','login','invite-share','edit-profile','work-share'].includes(k)){const indicator=entries(state.screen).find(l=>l.type==='rectangle'&&/Home Indicator/.test(l.nativeName));if(indicator){const bar=document.createElement('div');bar.className='overlay-mark';bar.style.cssText=`left:${indicator.x}px;top:${ph-16}px;width:${indicator.w}px;height:${indicator.h}px;background:#fff;border-radius:3px;z-index:12;pointer-events:none`;host.appendChild(bar);}}nativeGroup(sheet,k,'关闭',()=>closeModal());
 const close=()=>closeModal();
 if(k==='language'){
  const currentLanguage=LANGUAGE_OPTIONS.includes(state.language)?state.language:preferredSystemLanguage();
  let selected=LANGUAGE_OPTIONS.indexOf(currentLanguage);
  const checked=entries(k).find(l=>l.type==='group'&&l.nativeName==='选择');hide(sheet,checked);
  hide(sheet,entries(k).find(l=>l.type==='rectangle'&&l.nativeName==='矩形备份 2'));
  const rows=[entries(k).find(l=>l.type==='rectangle'&&l.x===15&&l.y===70),entries(k).find(l=>l.type==='rectangle'&&l.x===15&&l.y===130)];
  for(const [i,label] of LANGUAGE_OPTIONS.entries()){
   const row=rows[i];region(sheet,k,label,row.x,row.y,row.w,row.h,()=>{selected=i;paintLanguage();});
   const dot=document.createElement('span');dot.className='language-radio';dot.dataset.index=i;dot.style.cssText=`left:259px;top:${84.5+i*60}px`;sheet.appendChild(dot);
  }
  function paintLanguage(){rows.forEach((r,i)=>{const e=node(sheet,r.id),shape=e?.matches('rect,path')?e:e?.querySelector('rect,path');if(shape){shape.style.fill=i===selected?'#3b304e':'#2a2336';shape.style.stroke=i===selected?'#dcc8f5':'#493d57';}const dot=sheet.querySelector('.language-radio[data-index="'+i+'"]');dot.classList.toggle('checked',i===selected);sheet.querySelector('[data-action="'+LANGUAGE_OPTIONS[i]+'"]').setAttribute('aria-pressed',String(i===selected));});}
  paintLanguage();bind(sheet,k,'Continue',()=>{state.language=LANGUAGE_OPTIONS[selected];persist();close();status('已保存语言偏好 · '+state.language)},12);bind(sheet,k,'Not now',close,12);
 }
 if(k==='categories'){region(sheet,k,'关闭分类',342,10,25,28,close);for(const label of ['全部','精选','庆典祝福','社交表达','亲友关系','宗教祈福','个人形象','节日文化','创意风格'])bind(sheet,k,label,()=>{window.VIP_CATALOG?.selectCategory(label);close();go('home');},16);}
 if(k==='login'){region(sheet,k,'关闭登录弹窗',330,10,30,30,close);bind(sheet,k,'Continue with Google',()=>{state.logged=true;persist();close();if(!window.NEW_UI?.afterLogin())go('profile-in',state.screen!=='profile')},20);}
 if(k==='logout'){bind(sheet,k,'取消',close,20);bind(sheet,k,'确认退出',()=>{state.logged=false;persist();close();stack.length=0;go('profile',false)},20);}
 if(k==='delete'){bind(sheet,k,'取消',close,20);bind(sheet,k,'删除',()=>{if(!state.deleted.includes(deleteTarget))state.deleted.push(deleteTarget);persist();close();returnToScreen(state.deleted.length>=3?'empty':'works','works')},20);}
 if(k==='edit-profile'){
  region(sheet,k,'关闭编辑资料',334,10,30,30,close);const l=find(k,'用户昵称');profileInput=input(sheet,k,l,'昵称',state.name,v=>{});if(profileInput)profileInput.maxLength=20;
  bind(sheet,k,'取消',close,15);bind(sheet,k,'保存',()=>{const v=profileInput?.value.trim();if(v){state.name=v;persist();close();go('profile-in',false);}else profileInput?.focus();},20);region(sheet,k,'清空昵称',319,200,26,26,()=>{if(profileInput){profileInput.value='';profileInput.focus();}});bind(sheet,k,'更换头像',()=>status('更换头像入口已保留，本地演示沿用原稿头像'),12);
 }
 if(['invite-share','work-share'].includes(k)){
  region(sheet,k,'关闭分享',w-40,12,28,28,close);
  for(const text of ['WhatsApp','Instagram','Facebook','Telegram','Snapchat','更多']){const l=find(k,text);if(l)region(sheet,k,'分享至 '+text,Math.max(0,l.x-7),Math.max(0,l.y-51),Math.min(l.w+14,w-l.x+7),l.h+60,()=>status('已演示选择 '+text+' 分享渠道'));}
  const copyLine=entries(k).find(l=>l.type==='text'&&l.text.startsWith('下载 FireVidu'));
  if(copyLine)region(sheet,k,'复制分享文案',15,copyLine.y-12,w-30,54,()=>{try{navigator.clipboard?.writeText(copyLine.text)?.catch(()=>{});}catch{}status('已复制原稿分享文案；未设置真实下载地址');});
 }
 if(['exit-creating','stop-creating','exit-save'].includes(k)){bind(sheet,k,'取消',close,20);for(const label of ['确认退出','取消制作'])bind(sheet,k,label,()=>{window.TEMPLATE_METRICS?.confirmExit();const destination=state.screen==='save-video'?'detail-video':'home';close();returnToScreen(destination);},20);}
 if(k==='failed')bind(sheet,k,'再试一次',()=>{close();go('creating');},20);
 if(k==='watermark'){bind(sheet,k,'暂不解锁',close,16);bind(sheet,k,'观看广告解锁',()=>{const base=state.screen;close();playAd(()=>{state.watermark=true;persist();go(base,false)},base)},16);}
 window.NEW_UI?.enhanceModal(k,sheet);window.VIP_ACCESS?.enhanceModal?.(k,sheet);updateDirectory();
}
function selectDemo(k){if(window.NEW_UI?.requestPreparedRetryExit(()=>selectDemo(k)))return;stopTimer();trialAd=null;closeModal(false);if(['detail-video','save-video','confirm-video','work-video','ad-video','saved'].includes(k))state.type='video';if(['detail-image','complete','save-image','work-image','ad-image'].includes(k))state.type='image';if(k==='works')state.deleted=[];if(k==='profile')state.logged=false;if(k==='profile-in')state.logged=true;if(modalKeys.has(k)){const base=['login','invite-share','logout','edit-profile'].includes(k)?(k==='login'?'profile':'profile-in'):k==='categories'||k==='language'?'home':k==='delete'?'works':['exit-creating','stop-creating','failed'].includes(k)?'creating':k==='work-share'?'complete':'save-image';if(base==='profile-in')state.logged=true;go(base);openModal(k);}else{if(k==='ad-image'||k==='ad-video'){adPresentation='interstitial';window.AD_REVIEW?.setPlayback('interstitial',k);adNext='creating';}go(k);}document.body.classList.remove('directory-open');}
for(const [label,keys] of groups){const s=document.createElement('div');s.className='section';s.textContent=label;$('#screen-list').appendChild(s);for(const k of keys){const b=document.createElement('button');b.dataset.key=k;b.textContent=titles[k];b.onclick=()=>selectDemo(k);$('#screen-list').appendChild(b);}}
function closeMobileDirectory(){
 if(!document.body.classList.contains('directory-open'))return;
 document.body.classList.remove('directory-open');
 $('#toggle-directory').focus({preventScroll:true});
}
$('.directory-backdrop')?.addEventListener('click',closeMobileDirectory);
$('#screen-list').addEventListener('click',event=>{
 if(event.target.closest('button[data-key]'))closeMobileDirectory();
},true);
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&innerWidth<=800&&document.body.dataset.workspace!=='admin'&&document.body.classList.contains('directory-open')&&!document.querySelector('.field-help-popup')){
  event.preventDefault();
  event.stopImmediatePropagation();
  closeMobileDirectory();
 }
},true);
$('#toggle-directory').onclick=()=>{if(innerWidth<=800)document.body.classList.toggle('directory-open');else document.body.classList.toggle('directory-hidden');requestAnimationFrame(fit)};
$('#reset').onclick=()=>{stopTimer();trialAd=null;adNext=null;closeModal(false);state={screen:'splash',modal:null,type:'image',quality:'hd',logged:false,name:'谷歌名称',search:'',uploaded:0,watermark:false,unlocks:{},deleted:[],language:null,languagePromptSeen:false};stack=[];try{localStorage.removeItem('firevidu-ui-demo')}catch{}render()};
window.addEventListener('resize',fit);
window.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||event.defaultPrevented||document.body.dataset.workspace==='admin')return;
 if(state.modal){closeModal();return;}
 const control=$('#screen [data-trial-ad-control]')||$('#screen [data-escape-dismiss]')||$('#screen [data-action="返回"]');
 if(control)control.click();
 else back();
});
window.__DEMO__={get state(){return state},go,openModal,selectDemo,entries,source:D.scenes};render();
