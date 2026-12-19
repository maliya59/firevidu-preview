/* 顶部版本选择器：只切换本机原型地址，不提交任何线上请求。 */
(()=>{'use strict';
 const currentVersion='V2.6.3';
 const shareUrl='https://maliya59.github.io/firevidu-preview/';
 const localVersions=[
  {label:'V2.6.3 当前本地版',url:'http://127.0.0.1:8786/index.html',port:'8786'},
  {label:'V2.6.2 本地版',url:'http://127.0.0.1:8788/index.html',port:'8788'},
  {label:'V2.6.1 本地版',url:'http://127.0.0.1:8787/index.html',port:'8787'},
  {label:'V1 本地版',url:'http://127.0.0.1:8784/index.html',port:'8784'},
  {label:'分享版（公网）',url:shareUrl,share:true}
 ];
 function install(){
  const tag=document.querySelector('.local-tag');
  if(!tag||tag.dataset.versionSelectorInstalled)return;
  tag.dataset.versionSelectorInstalled='true';
  const select=document.createElement('select');
  select.className='version-switcher';
  select.setAttribute('aria-label','选择原型版本');
  select.title='选择原型版本';
  const share=Boolean(window.SHARE_PREVIEW);
  const versions=share?localVersions.filter(item=>item.share):localVersions;
  const current=location.port|| (location.protocol==='https:'?'443':'80');
  select.innerHTML=versions.map(item=>`<option value="${item.url}">${item.label}</option>`).join('');
  const same=versions.find(item=>item.share===share && (item.share?location.hostname==='maliya59.github.io':item.port===current));
  select.value=same?.url||versions[0].url;
  if(share)select.disabled=true;
  select.addEventListener('change',()=>{
   const next=select.value;
   if(next===location.href||next===location.origin+location.pathname) return;
   window.location.assign(next);
  });
  tag.replaceWith(select);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
