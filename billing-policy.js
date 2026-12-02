/* 订阅说明：原型只展示流程，不提交真实付款或退款。 */
(()=>{'use strict';
const SOURCES={reference:'https://www.reelitai.net/membership-agreement',terms:'https://www.reelitai.net/terms',refund:'https://support.google.com/googleplay/answer/2479637?hl=zh-Hans',manage:'https://support.google.com/googleplay/answer/7018481?hl=zh-Hans'};
const H=(title,meaning)=>`data-help-title="${title}" data-help="${meaning}" data-help-status="已确认"`;
const planCopy={
 week:{name:'周卡',cycle:'7 天 · 每 7 天自动续订',initial:'每期生效时到账，有效至本期结束。'},
 month:{name:'月卡',cycle:'1 个月 · 每月自动续订',initial:'每期生效时到账，有效至本期结束。'},
 year:{name:'年卡',cycle:'1 年 · 每年自动续订',initial:'首月生效时到账，有效至下一会员月开始。'}
};
const pages={
 'new-billing-policy':{title:'订阅说明',sections:[
  ['会员权益与用券',
   '会员有效期内可直接使用 VIP 模板和壁纸。通用免广告券可用于抵扣符合条件的保存、去水印和设置壁纸激励广告。',
   '每日券在套餐生效当天发放首批，之后按印度时间每日 00:00 发放，次日 00:00 到期。同一账号每天最多发一批。套餐卡片显示的是整个周期内预计发放的张数，可用余额请查看「我的券」。'],
  ['付款、续费与取消',
   '通过 Google Play 付款。价格、币种、续订日期和取消时间以 Google Play 结账或订阅页面显示为准。',
   '首次开通或到期后重新开通，从付款确认生效时开始。已确认付款的接续套餐按新周期开始时间生效，基础券随新周期发放。提前续费奖励在符合条件且付款确认后到账，有效至新套餐结束。',
   '使用购买时的 Google 账号，在 Google Play 的「订阅」中取消自动续订。当期会员仍可使用至已付周期结束。卸载 App 或注销账号前，如需停止后续续费，请先在 Google Play 取消。'],
  ['退款与权益',
   '通过 Google Play 购买的订单，请用付款时的 Google 账号在 Google Play 申请退款。申请条件及处理结果以 Google Play 为准。',
   'Google Play 确认撤销订阅后，FireVidu 更新该笔订单的会员权益，并收回该笔订单尚未使用的提前续费奖励券。其他订单和其他来源的券按各自的有效期继续使用。']
 ]},
 'new-service-terms':{title:'服务条款',sections:[
  ['会员订阅与数字权益','本说明适用于FireVidu会员订阅。价格、周期、赠券及续订条件会在确认购买前展示；周卡每期赠券、月卡及年卡每月赠券与每日赠券按各自有效期使用。'],
  ['付款与续订','Google Play购买遵循该渠道的付款与取消规则。取消未来续订后，可使用到已付周期结束。'],
  ['权益交付与账号','请使用购买对应的Google账号恢复和查询权益。付款确认后安排本单期限，提前续费的权益在对应周期开始时生效；付款待确认、失败或取消不增加权益。'],
 ]}
};
function renderPlans(){
 const benefits=window.MEMBER_BENEFITS;
 const config=window.MEMBER_CONFIG?.getPublished()||benefits.normalize();
 const plans=Object.entries(planCopy).map(([key,{name,cycle,initial}])=>{
  const {initialCount,monthlyCount,dailyCount,renewalBonus}=benefits.forPlan(config,key);
  const rows=[
   [initialCount,'基础券',initial],
   [monthlyCount,'第二个月起每月发放','按开通日发放，有效至下一会员月开始或本期结束。'],
   [dailyCount,'每日券',key==='week'?'每期最多发 7 批。':'会员有效期内按日发放。'],
   [renewalBonus,'提前续费奖励','发放条件和有效期见下方说明。']
  ].filter(([count])=>count>0);
  return `<article class="billing-policy-plan" data-billing-plan="${key}">
   <h3>${name}</h3><p class="billing-policy-cycle">${cycle}</p>
   <dl>${rows.map(([count,label,detail])=>`<div><dt>${label}</dt><dd>${count} 张</dd><dd class="billing-policy-plan-detail">${detail}</dd></div>`).join('')}</dl>
  </article>`;
 }).join('');
 return `<section><h2>套餐与发券</h2><p>以下为当前在售套餐的通用免广告券权益，已购买的套餐按购买时的规则执行。</p><div class="billing-policy-plans">${plans}</div></section>`;
}
function open(kind='policy'){go(kind==='terms'?'new-service-terms':'new-billing-policy');}
function render(key,root){
 const page=pages[key];if(!page){root.classList.remove('billing-policy');return false;}
 root.classList.remove('wireframe','vip-access');root.classList.add('billing-policy');root.onclick=null;root.oninput=null;root.onchange=null;
 document.querySelector('#phone').dataset.height='812';
 const sections=page.sections.map(([title,...paragraphs])=>`<section><h2>${title}</h2>${paragraphs.map(copy=>`<p>${copy}</p>`).join('')}</section>`).join('');
 root.innerHTML=`<section class="billing-policy-screen">
  <div class="billing-policy-status"><span>9:41</span><span aria-hidden="true">▂▄▆ ▰</span></div>
  <header><button type="button" data-billing="back" aria-label="返回">‹</button><h1 ${H(page.title,'查看套餐权益、发券、续订和退款规则。')}>${page.title}</h1></header>
  <main>
   ${key==='new-billing-policy'?renderPlans():''}
   ${sections}
   ${key==='new-service-terms'?'<button type="button" class="billing-policy-text-link" data-billing="policy">订阅说明 ›</button>':''}
   <div class="billing-policy-actions"><a href="${SOURCES.manage}" target="_blank" rel="noopener noreferrer" ${H('管理 Google Play 订阅','打开 Google Play 官方管理说明。')}>管理订阅</a></div>
  </main>
  <div class="billing-policy-home" aria-hidden="true"></div>
 </section>`;
 root.onclick=event=>{const action=event.target.closest('[data-billing]')?.dataset.billing;if(action==='back')back();else if(action==='policy')open();};
 status('本地展示订阅说明。');return true;
}
function enhance(key,root){
 if(!['new-member','new-member-active','new-member-sync'].includes(key))return;
 const body=root.querySelector('.confirmed-body')||(key==='new-member-sync'?root:null);if(!body||body.querySelector('.billing-policy-entry'))return;
 const entry=document.createElement('div');entry.className='billing-policy-entry';
 if(body===root)entry.classList.add('billing-policy-entry-standalone');
 entry.innerHTML=`<button type="button" data-billing="policy" ${H('订阅说明','查看各套餐的发券、到期、续订和退款规则。')}>订阅说明</button><a href="${SOURCES.manage}" target="_blank" rel="noopener noreferrer" ${H('管理订阅','在 Google Play 官方说明中了解如何管理订阅。')}>管理订阅</a>`;
 entry.querySelector('button').onclick=event=>{event.stopPropagation();open();};body.appendChild(entry);
}
for(const [key,page] of Object.entries(pages))titles[key]=page.title;
window.BILLING_POLICY={open,render,enhance,sources:SOURCES};
})();
