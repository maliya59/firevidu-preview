/* Existing backend replica. All interactions below modify this local demonstration only. */
(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nativeScreens=[{key:'templates',title:'模版管理',icon:'grid'},{key:'create',title:'创建模板',icon:'plus'},{key:'video-files',title:'视频文件',icon:'grid'},{key:'categories',title:'分类管理',icon:'flag'},{key:'ads',title:'广告配置',icon:'ads'},{key:'languages',title:'语言配置',icon:'bubble'}];
let root,content,current='templates',drawer=null,page=1,pageSize=10,collapsed=false,filters={name:'',category:'',featured:'',status:'',output:''};
let rows=[['皇家婚礼','个人形象','婚礼',2,false],['洒红节缤纷狂欢','个人形象','写真',1,false],['克里希纳节祝福','个人形象','写真',1,false],['紫色花语幻境','创意风格','相框',1,false],['浪漫红心相框','创意风格','相框',1,false],['欢乐儿童节','个人形象','写真',1,false],['玫瑰幻境','创意风格','相框',1,false],['粉色生日全家福','创意风格','相框',1,false],['男性职业证件照','创意风格','相框',1,true],['女性职业证件照','个人形象','写真',1,true]].map((r,i)=>({id:i+1,name:r[0],main:r[1],sub:r[2],refs:r[3],featured:r[4],status:true,output:'静态图片',desc:i===0?'化身皇室新人，定格浪漫婚礼瞬间':'',cover:i<4?'assets/admin-template-'+(i+1)+'.png':'',entries:i===0?['左侧男性','右侧女性']:['上传入口名称']}));
rows.push({id:11,name:'绽放幻想',main:'个人形象',sub:'写真',refs:1,featured:true,status:true,output:'静态图片',desc:'',cover:'',entries:['上传入口名称']},{id:12,name:'你和我',main:'个人形象',sub:'写真',refs:0,featured:false,status:true,output:'动态文件',desc:'你和我',cover:'',entries:[],selectionMode:'batch',min:1,max:3});
let extraScreens=[],customRenderers={},observed={};
function icon(name){const paths={grid:'<path d="M2 2h6v6H2zM11 2h6v6h-6zM2 11h6v6H2zM11 11h6v6h-6z"/>',plus:'<circle cx="10" cy="10" r="9"/><path d="M10 5v10M5 10h10" stroke="white" stroke-width="1.4"/>',flag:'<path d="M3 1h2v18H3zM5 3h13l-4 5 4 5H5z"/>',ads:'<path d="M2 3h16v3H2zM2 14h16v3H2zM2 8h9v4H2zM13 7l5 3-5 3z"/>',bubble:'<path d="M2 2h16v13H9l-5 4v-4H2z"/><circle cx="6" cy="8" r="1" fill="white"/><circle cx="10" cy="8" r="1" fill="white"/><circle cx="14" cy="8" r="1" fill="white"/>',user:'<circle cx="10" cy="5" r="4"/><path d="M2 19c0-6 3-9 8-9s8 3 8 9z"/>',system:'<path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z" fill="none" stroke="currentColor" stroke-width="2"/>'};return `<svg viewBox="0 0 20 20" width="17" height="17" fill="currentColor" aria-hidden="true">${paths[name]||paths.grid}</svg>`;}
const help=(text)=>`data-help="${esc(text)}"`;
const btn=(text,action,cls='',meaning='')=>`<button type="button" class="admin-btn ${cls}" data-admin-action="${esc(action)}" ${help(meaning||text)}>${text}</button>`;
function templateVip(r){return r._creating?Boolean(r.vip):window.VIP_FLAGS?window.VIP_FLAGS.isVip('template',r.id,Boolean(r.vip)):Boolean(r.vip);}
function templateFeatured(r){return r._creating?Boolean(r.featured):window.VIP_FLAGS?window.VIP_FLAGS.isFeatured('template',r.id,Boolean(r.featured)):Boolean(r.featured);}
function templateVipField(r,creation=false){const checked=creation?Boolean(templateVipDraft[createType]):templateVip(r);return `<label class="admin-vip-inline admin-featured-toggle" style="width:auto;text-align:left" data-help-title="VIP专享" ${help('开启后标记为VIP内容；普通用户先登录，额外观看两次激励广告后可体验本次制作，模板和壁纸合计每日两次。VIP与精选相互独立，可同时开启。')}><input type="checkbox" role="switch" class="admin-resource-switch" aria-label="VIP专享" ${creation?'data-admin-create-vip':'data-edit="vip"'} ${checked?'checked':''}>VIP专享</label>`;}

function templateFlagBadges(r){const featured=templateFeatured(r),vip=templateVip(r);return featured||vip?`<span class="resource-flag-badges" data-resource-flags>${featured?'<small class="featured" data-resource-flag="featured">精选</small>':''}${vip?'<small class="resource-flag-badge" data-resource-flag="vip">VIP</small>':''}</span>`:'';}
const select=(name,options,meaning,cls='')=>`<select aria-label="${esc(name)}" data-filter="${name}" class="${cls}" ${help(meaning)}><option value="">请选择</option>${options.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
function toast(message){root?.querySelector('.admin-toast')?.remove();const d=document.createElement('div');d.className='admin-toast';d.textContent=message;root.appendChild(d);setTimeout(()=>d.remove(),2500);}
function mount(el){root=el;root.classList.add('admin-replica');root.innerHTML=`<aside class="admin-side"><div class="admin-logo"><span>⚙</span>管理系统</div><nav class="admin-menu" aria-label="后台菜单"></nav><div class="admin-side-bottom">☷</div></aside><header class="admin-top"><button data-admin-action="collapse" aria-label="隐藏侧栏">☷</button><span class="admin-breadcrumb">模版管理</span><div class="right"><button class="admin-theme" aria-label="切换到暗色模式" data-admin-action="theme"></button><span>Hello, 周卓</span></div></header><main class="admin-main"><div class="admin-card" id="admin-content"></div></main>`;content=root.querySelector('#admin-content');root.addEventListener('click',handle);new MutationObserver(updateEntryButtons).observe(root,{childList:true,subtree:true});renderMenu();go(current);return root;}
function renderMenu(){
 const menu=root.querySelector('.admin-menu');
 const nativeItem=s=>{const children=extraScreens.filter(child=>!child.hidden&&child.parent===s.key),selected=s.key===current||children.some(child=>child.key===current);return `<div class="admin-native-menu-group"><button data-admin-go="${s.key}" class="${selected?'active':''}" ${help('进入'+s.title+'页面')}><span class="admin-icon">${icon(s.icon)}</span>${s.title}${s.key==='video-files'?window.VIDEO_FILES.mark('上传配置文件、下载资源包、删除视频及批量同步'):''}</button>${children.length?`<div class="admin-secondary-menu" role="group" aria-label="${esc(s.title)}二级菜单">${children.map(child=>`<button data-admin-go="${child.key}" class="${child.key===current?'active':''}"><span aria-hidden="true">└</span>${esc(child.title)}</button>`).join('')}</div>`:''}</div>`;};
 const extraItem=s=>{
  const children=extraScreens.filter(child=>!child.hidden&&child.parent===s.key),selected=s.key===current||children.some(child=>child.key===current);
  return `<div class="admin-extra-menu-group"><button data-admin-go="${s.key}" class="${selected?'active':''}" style="background:${selected?'#e5e5e5':'#f7f7f7'};color:#555" ${help('进入'+s.title+'页面')}><span class="admin-icon">□</span>${esc(s.title)}</button>${children.length?`<div class="admin-secondary-menu" role="group" aria-label="${esc(s.title)}二级菜单">${children.map(child=>`<button data-admin-go="${child.key}" class="${child.key===current?'active':''}" ${help('进入'+s.title+'下的'+child.title+'二级页面')}><span aria-hidden="true">└</span>${esc(child.title)}</button>`).join('')}</div>`:''}</div>`;
 };
 const order=['templates','admin-new-wallpapers','create','video-files','categories','admin-new-member-orders','admin-new-coupon-records','ads','admin-new-feedback','languages'];
 const topLevel=[...nativeScreens,...extraScreens.filter(s=>!s.hidden&&!s.parent)];
 topLevel.sort((a,b)=>(order.includes(a.key)?order.indexOf(a.key):order.length)-(order.includes(b.key)?order.indexOf(b.key):order.length));
 menu.innerHTML=topLevel.map(s=>nativeScreens.some(item=>item.key===s.key)?nativeItem(s):extraItem(s)).join('');
}
function go(key,skipGuard=false){if(!root)return;if(!skipGuard&&window.WALLPAPER_EDITOR?.guardExit(()=>go(key,true)))return;if(!skipGuard&&window.MEMBER_CONFIG?.guardExit(()=>go(key,true)))return;content.classList.remove('member-config','member-orders');if(key!=='create')content.classList.remove('admin-wallpaper-creation');current=key;closeOverlays();const s=[...nativeScreens,...extraScreens,...Object.values(observed.menus||{}).flat().flatMap(x=>x.children||[x])].find(s=>s.key===key);root.querySelector('.admin-breadcrumb').textContent=key==='admin-new-member'?'会员与订单查询 / 会员价格配置':key==='admin-template-stats'?'模版管理 / 模板数据统计':key==='admin-wallpaper-stats'?'壁纸管理 / 壁纸数据统计':s?.title||key;renderMenu();if(customRenderers[key]){customRenderers[key](content);return;}if(window.ADMIN_NEW?.screens?.some(x=>x.key===key)){window.ADMIN_NEW.render(key,content);return;}({templates:renderTemplates,create:renderCreate,'video-files':()=>window.VIDEO_FILES.renderList(content,videoOccupied),categories:renderCategories,ads:renderAds,languages:renderLanguages}[key]||(()=>{content.innerHTML=`<h2>${esc(s?.title||key)}</h2><div class="admin-blank">此页面内容待依据现有后台补齐</div>`;}))();root.dispatchEvent(new CustomEvent('admin:screen',{detail:{key,title:s?.title}}));}
function renderTemplates(){content.innerHTML=`<h2>模版管理</h2><div class="admin-filters"><label class="admin-field">模版搜索<input aria-label="模版搜索" data-filter="name" placeholder="⌕ 请输入模版名称" value="${esc(filters.name)}" ${help('按模版名称查找模版')}></label><label class="admin-field">模版分类${select('category',['个人形象 / 婚礼','个人形象 / 写真','创意风格 / 相框'],'根据主分类和二级分类筛选模版')}</label><label class="admin-field">是否精选${select('featured',['是','否'],'筛选是否加入精选的模版')}</label><label class="admin-field">上架状态${select('status',['已上架','未上架'],'筛选模版当前上架状态')}</label><label class="admin-field">输出形式${select('output',['静态图片','动态视频'],'区分图片模版和视频模版')}</label>${btn('⌕ 搜索','search','blue','根据当前条件筛选模版')}${btn('↻ 重置','reset','','清除筛选条件')}</div><table class="admin-table" aria-label="模版列表"><colgroup><col style="width:22%"><col style="width:13%"><col style="width:21%"><col style="width:9%"><col style="width:10%"><col style="width:9%"><col style="width:16%"></colgroup><thead><tr>${['模版','主分类/二级分类','辅助分类','参考图片','输出形式','状态','操作'].map(t=>`<th ${help({'模版':'模版封面与名称','主分类/二级分类':'模版所属主分类及其下的二级分类','辅助分类':'除主分类之外关联的分类','参考图片':'该模版需要用户上传的参考图片数量','输出形式':'模版输出为静态图片或动态视频','状态':'模版当前是否对 App 用户展示','操作':'预览、编辑或调整本地模版上架状态'}[t])}>${t}</th>`).join('')}</tr></thead><tbody id="admin-template-rows"></tbody></table><div class="admin-pagination"></div>`;for(const s of content.querySelectorAll('select[data-filter]'))s.value=filters[s.dataset.filter]||'';window.VIP_FLAGS?.enhanceTemplateFilters(content,filters);drawRows();}
function drawRows(){for(const row of rows){row.vip=templateVip(row);row.featured=templateFeatured(row);}let result=rows.map(templateWithVideo).filter(r=>!r.deleted&&(!filters.name||r.name.includes(filters.name))&&(!filters.category||filters.category===r.main+' / '+r.sub)&&(!filters.featured||r.featured===(filters.featured==='是'))&&(!filters.status||r.status===(filters.status==='已上架'))&&(!filters.output||(r.output===filters.output||(r.output==='动态文件'&&filters.output==='动态视频'))));result=window.VIP_FLAGS?.filterTemplates(result,filters.vip||'')||result;const totalPages=Math.max(1,Math.ceil(result.length/pageSize));page=Math.min(Math.max(1,page),totalPages);const body=content.querySelector('#admin-template-rows');body.innerHTML=result.slice((page-1)*pageSize,page*pageSize).map(r=>`<tr><td><div class="admin-template" ${help('模版的预览封面与展示名称')}>${r.cover?`<img src="${r.cover}" alt="${esc(r.name)}">`:'<span class="admin-thumb">模版封面</span>'}<span>${esc(r.name)}${templateFlagBadges(r)}</span></div></td><td>${esc(r.main)}<br><span class="admin-muted">${esc(r.sub)}</span></td><td>—</td><td>${r.output==='动态文件'?window.VIDEO_FILES.range(r):r.refs+'张'}</td><td>${r.output}</td><td><span class="admin-tag ${r.status?'':'gray'}">${r.status?'已上架':'未上架'}</span></td><td>${btn('预览','preview:'+r.id,'link','查看模版原素材、参考素材及生成效果')}${btn('编辑','edit:'+r.id,'link','编辑模版信息和制作要求')}${btn(r.status?'下架':'上架','toggle:'+r.id,'link red','仅在本地演示切换模版上架状态')}</td></tr>`).join('')||'<tr><td colspan="7" style="height:200px">暂无数据</td></tr>';const pager=content.querySelector('.admin-pagination');if(pager)pager.innerHTML=`<span>共 ${result.length} 条</span><select aria-label="每页条数" data-admin-page-size><option value="10" ${pageSize===10?'selected':''}>10条/页</option><option value="20" ${pageSize===20?'selected':''}>20条/页</option></select><button data-admin-action="prev-page" aria-label="上一页" ${page<=1?'disabled':''}>‹</button>${Array.from({length:totalPages},(_,i)=>`<button data-admin-action="page-${i+1}" class="${page===i+1?'active':''}">${i+1}</button>`).join('')}<button data-admin-action="next-page" aria-label="下一页" ${page>=totalPages?'disabled':''}>›</button><span>前往</span><input aria-label="页" data-admin-page type="number" min="1" max="${totalPages}" value="${page}"><span>页</span>`;}
function closeOverlays(){if(root){delete root.dataset.templateCreateMode;delete root._editCover;}root?.querySelectorAll('.admin-shade,.admin-drawer,.admin-translation,.admin-modal,.admin-confirm-mask,.admin-create-cancel-mask').forEach(e=>e.remove());drawer=null;}
function openDrawer(title,body,footer,head=''){closeOverlays();root.insertAdjacentHTML('beforeend',`<div class="admin-shade" data-admin-action="close-drawer"></div><section class="admin-drawer" role="dialog" aria-label="${esc(title)}"><header class="admin-drawer-head">${title}<div class="right">${head}<button class="admin-close" data-admin-action="close-drawer" aria-label="关闭此对话框">×</button></div></header><div class="admin-drawer-body">${body}</div><footer class="admin-drawer-footer">${footer}</footer></section>`);drawer=root.querySelector('.admin-drawer');}
function editBody(r){if(r.output==='动态文件')return videoEditBody(r);return `<h3>发布前预览</h3><div class="admin-edit-top"><div class="admin-preview-phone" aria-label="App 预览"><div style="font-weight:600;margin-bottom:12px">制作同款</div><div class="admin-phone-photo">${r.cover?`<img src="${esc(r.cover)}" alt="模版封面" style="width:100%;height:100%;object-fit:cover">`:'模版封面'}</div><strong>${esc(r.name)}</strong><p>${esc(r.desc)}</p><div style="background:#333;color:#fff;padding:6px;border-radius:4px;margin-top:24px">开始制作</div></div><div class="admin-form"><div class="admin-form-row"><label>模版封面</label><div class="grow" style="gap:10px">${r.cover?`<img class="admin-thumb" src="${r.cover}" alt="模版封面">`:''}<div class="admin-thumb admin-missing-cover" ${help('现场有第二张封面；尚未取得对应素材，不使用重复图片冒充')}>封面2</div><button class="admin-upload" data-admin-action="local-upload" aria-label="上传模版封面" ${help('上传用于 App 展示的模版封面')}>+</button></div></div><div class="admin-form-row"><label class="required">模版名称</label><div class="grow"><input type="text" maxlength="15" value="${esc(r.name)}" data-edit="name" ${help('App 中显示的模版名称，最多15字')}><span class="admin-count">${r.name.length}/15</span></div></div><div class="admin-form-row"><label class="required">模版说明</label><div class="grow"><input type="text" maxlength="30" value="${esc(r.desc)}" data-edit="desc" ${help('App 模版详情中显示的简短说明，最多30字')}><span class="admin-count">${r.desc.length}/30</span></div></div><div class="admin-form-row"><label>主分类/二级分类</label><select data-edit="category" ${help('选择模版所属的主分类和二级分类')}><option>${esc(r.main+' / '+r.sub)}</option><option>个人形象 / 写真</option><option>创意风格 / 相框</option></select><label class="admin-featured-toggle" style="width:auto;text-align:left" data-help-title="是否精选" ${help('控制模板的精选展示顺序；VIP专享与精选相互独立，可以同时开启。')}><input type="checkbox" role="switch" class="admin-resource-switch" aria-label="是否精选" data-edit="featured" ${templateFeatured(r)?'checked':''}> 加入精选</label>${templateVipField(r)}</div><div class="admin-check-group" ${help('辅助分类为可选多选项')}><strong>辅助分类（选填，可多选）</strong><strong>个人形象</strong><label><input type="checkbox">写真</label><label><input type="checkbox">婚礼</label><strong>创意风格</strong><label><input type="checkbox">相框</label></div></div></div><div class="admin-form"><section class="admin-form-box"><h3>1 用户参考图数量及要求</h3><div class="admin-reference-items">${r.entries.map((name,i)=>referenceRow(name,i,r.referenceImages?.[i])).join('')}</div><div style="display:flex;justify-content:flex-end;gap:12px">${btn('移除最后一项','remove-reference','','移除最后一个用户参考图入口，仅修改本地表单')}${btn('+增加一项用户参考图','add-reference','blue','新增一个用户参考图入口，仅修改本地表单')}</div></section><section class="admin-form-box"><h3>2 需要替换的位置及内容</h3><textarea data-edit="replace" ${help('制作时需要替换的人物、位置及对应参考图关系')}>${esc(r.replace||'使用用户上传的两张参考照片，分别提取两位人物的独立身份特征，按照上传顺序进行一对一替换。\n用户参考图1：对应画面左侧人物。\n用户参考图2：对应画面右侧人物。')}</textarea></section><section class="admin-form-box"><h3>3 需要保留原样的内容</h3><textarea data-edit="keep" ${help('制作过程中应保持不变的背景、构图、服装及视觉元素')}>${esc(r.keep||'完整保留原始模板的印度婚礼场景、背景装饰、整体构图、色彩氛围及视觉设计。')}</textarea></section></div>`;}
function videoAsset(row){
 if(row.videoKey)return window.VIDEO_FILES.get(row.videoKey);
 if(row.deleted)return null;
 return window.VIDEO_FILES.legacy(row,null,'legacy-template-'+row.id);
}
function templateWithVideo(row){
 if(row.output!=='动态文件')return row;
 const asset=videoAsset(row);
 if(!asset)return row;
 return {...row, name:asset.name, min:asset.min, max:asset.max, videoId:asset.videoId, selectionMode:'batch', entries:[], refs:0};
}
function videoOccupied(key, ownDraftId=null){
 return rows.some(row=>!row.deleted&&row.output==='动态文件'&&(row.videoKey||'legacy-template-'+row.id)===key)
  || templateDrafts.some(draft=>draft.kind==='video'&&!draft.example&&draft.id!==ownDraftId&&draft.form.videoKey===key);
}
function videoEditBody(row){
 const asset=videoAsset(row), r=templateWithVideo(row);
 const auxiliaryCategory=name=>`<label><input type="checkbox" name="video-aux-category" value="${name}" ${r.auxiliaryCategories?.includes(name)?'checked':''}>${name}</label>`;
 return `<h3>发布前预览</h3><div class="admin-form admin-video-form">
 <section class="admin-form-box video-source-fields">
  <h3>视频资料</h3>
  <div class="admin-form-row"><label for="template-video-name">模板名称</label><input id="template-video-name" readonly value="${esc(r.name)}"></div>
  <div class="admin-form-row"><label>视频文件</label><div class="grow">${window.VIDEO_FILES.media(asset)}<span>${esc(asset?.fileName||'原视频未保存')}</span></div></div>
  <div class="admin-form-row"><label for="template-video-id">视频 ID</label><input id="template-video-id" readonly value="${esc(asset?.videoId)}"></div>
  <div class="admin-form-row"><label for="template-video-min">最少选择张数</label><input id="template-video-min" readonly value="${r.min}"><label for="template-video-max">最多选择张数</label><input id="template-video-max" readonly value="${r.max}"></div>
  <p class="admin-muted">以上资料请到「视频文件」修改。用户统一批量选择图片。</p>
 </section>
 <div class="admin-form-row"><label class="required">模版说明</label><div class="grow"><input maxlength="30" value="${esc(r.desc)}" data-edit="desc" ${help('App 模版详情显示的说明，最多30字')}><span class="admin-count">${r.desc.length}/30</span></div></div><div class="admin-form-row"><label>主分类/二级分类</label><select data-edit="category" ${help('视频模板所属的一级和二级分类')}><option>${esc(r.main+' / '+r.sub)}</option><option>个人形象 / 婚礼</option><option>创意风格 / 相框</option></select><label class="admin-featured-toggle" style="width:auto;text-align:left" data-help-title="是否精选" ${help('控制模板的精选展示顺序；VIP专享与精选相互独立，可以同时开启。')}><input type="checkbox" role="switch" class="admin-resource-switch" aria-label="是否精选" data-edit="featured" ${templateFeatured(r)?'checked':''}> 加入精选</label>${templateVipField(r)}</div><div class="admin-check-group"><strong>辅助分类（选填，可多选）</strong><strong>个人形象</strong>${['写真','婚礼'].map(auxiliaryCategory).join('')}<strong>创意风格</strong>${auxiliaryCategory('相框')}</div></div>`;
}

function referenceRow(name,i,image){return `<div class="admin-form-row"><label>上传入口名称</label><div class="grow"><input type="text" value="${esc(name)}" data-entry="${i}" maxlength="15" ${help('App 中该张用户参考图上传入口显示的名称')}><span class="admin-count">${name.length}/15</span></div><button class="admin-upload" data-admin-action="reference-upload" aria-label="参考图${i+1}">${image?`<img src="${esc(image)}" alt="" style="width:100%;height:100%;object-fit:cover">`:'+'}</button></div>`;}
function edit(id){const r=rows.find(x=>x.id===id)||rows[0];root.dataset.editId=r.id;openDrawer('编辑模版',editBody(r),btn('删除模版','local-delete','danger','演示删除确认，不会改动线上模版')+btn('确认修改模版','save-edit','blue','保存本地演示中的模版修改，不提交线上后台'),btn('翻译检查','translation','','检查并维护各语言的模版名称、说明及上传入口文案'));if(r.output==='动态文件')window.VIDEO_FILES.hydrate(drawer);}
function preview(id){const r=templateWithVideo(rows.find(x=>x.id===id)||rows[0]);root.dataset.editId=r.id;const body=`<h3>${esc(r.name)}　<span class="admin-tag">${r.status?'已上架':'未上架'}</span> <span class="admin-tag gray">${r.output}</span></h3><div class="admin-preview-grid"><section class="admin-preview-block"><h3>预览素材</h3><div class="admin-muted">请上传参考图后生成预览</div><div class="admin-preview-upload" role="button" tabindex="0" aria-label="选择预览参考图" data-admin-action="preview-reference" ${help('用于后台测试生成效果的用户参考图，支持JPG、PNG、WebP，不超过10MB')}><span>☁</span>上传新增参考图<br>支持 JPG、PNG、WebP，不超过 10MB</div><p class="admin-muted">已上传 0 / 0 张参考图</p><button class="admin-btn blue" disabled style="width:100%">↻ 重新预览</button><p class="admin-muted" style="text-align:center;font-size:12px">替换素材后，可重新生成预览结果</p></section><section class="admin-preview-block"><h3 style="display:flex;justify-content:space-between">效果对比<span class="admin-tag orange">已生成</span></h3><hr style="border:0;border-top:1px solid #e4e7ed;margin:16px 0"><div class="admin-preview-results"><div>原模版<div class="photo">${r.cover?`<img src="${r.cover}" alt="原模版" style="max-width:100%;height:100%;object-fit:contain;image-rendering:auto">`:'原模版预览'}</div></div><div>生成结果<div class="photo">生成结果</div></div></div></section></div><section class="admin-form-box"><h3>本次预览的制作要求</h3><strong>1 用户参考图数量及要求</strong><p>需上传 ${r.output==='动态文件'?window.VIDEO_FILES.range(r):r.refs+' 张'}用户参考图，不包含模版原始参考图。</p><strong>2 需要替换的位置及内容</strong><p>使用用户上传的参考照片，按上传顺序对应模板人物进行替换。</p><strong>3 需要保留原样的内容</strong><p>完整保留原始模板的场景、背景装饰、整体构图、色彩氛围及视觉设计。</p></section>`;openDrawer('模版预览',body,btn('修改配置','edit:'+r.id)+btn('完成预览','close-drawer','blue'));}
let templateTranslationSaved={1:{'英语':['Royal Wedding','Transform into the royal newlyweds and capture the romantic wedding moment','Male on the Left','Female on the Right']}};let templateTranslationDraft={},translationOrder=['英语'];
try{const stored=JSON.parse(localStorage.getItem('firevidu-admin-template-translations-v1')||'null');if(stored)templateTranslationSaved={...templateTranslationSaved,...stored};}catch(e){}
function translationFields(row){const r=templateWithVideo(row);return [['模版名称',r.name||''],['模版说明',r.desc||''],...(r.entries||[]).map((x,i)=>['上传入口名称 · 参考图'+(i+1),x])];}
function ensureTranslationDraft(r){const original=translationFields(r).map(x=>x[1]);templateTranslationSaved[r.id]??={};templateTranslationSaved[r.id]['中文']??=[...original];templateTranslationDraft[r.id]??={};for(const l of ['英语','中文','印地语'])templateTranslationDraft[r.id][l]??=[...(templateTranslationSaved[r.id][l]||original.map(()=>''))];}
function translationDirty(id,lang){return JSON.stringify(templateTranslationDraft[id]?.[lang])!==JSON.stringify(templateTranslationSaved[id]?.[lang]||templateTranslationDraft[id]?.[lang]?.map(()=>''))||(['英语','印地语'].includes(lang)&&templateTranslationSaved[id]?._sources?.[lang]!==templateSignature(editingTemplate()));}
function translation(){const r=editingTemplate();ensureTranslationDraft(r);translationOrder=['英语'];root.querySelector('.admin-translation')?.remove();root.insertAdjacentHTML('beforeend',`<section class="admin-translation" role="dialog" aria-label="翻译检查"><header><span>翻译检查</span><button class="admin-close" data-admin-action="close-translation" aria-label="关闭翻译检查">×</button></header><main><p class="admin-muted">勾选语言，逐项对照、编辑并保存文案</p><div class="admin-checkline">对照语言<label><input type="checkbox" checked data-translation-lang="英语">英语</label><label><input type="checkbox" data-translation-lang="中文">中文</label><label><input type="checkbox" data-translation-lang="印地语">印地语</label></div><p class="admin-muted" style="font-size:12px">译文按勾选顺序向下排列；取消勾选仅隐藏，不删除已保存文案。</p><div id="admin-translation-table"></div></main><footer>${btn('全部翻译','translate-all','blue','本地演示不请求真实翻译服务')}${btn('取消','close-translation')}</footer></section>`);renderTranslationTable(r);}
function renderTranslationTable(r){ensureTranslationDraft(r);const langs=translationOrder,fields=translationFields(r);root.querySelector('#admin-translation-table').innerHTML=`<table class="admin-table"><thead><tr><th style="width:160px">字段</th><th>中文原文</th>${langs.map(l=>`<th>${l} <span data-template-language-status="${l}" style="font-size:12px;color:#67c23a">${templateTranslationSaved[r.id][l]?'已保存':''}</span><br><small class="admin-muted">再次修改后请重新保存</small></th>`).join('')}</tr></thead><tbody>${fields.map(([name,value],i)=>`<tr><td>${name}</td><td><textarea readonly ${help('原始中文文案，只读对照')}>${esc(value)}</textarea></td>${langs.map(l=>`<td><textarea aria-label="${l} ${name}" data-template-translation-lang="${l}" data-template-translation-index="${i}" ${help('维护'+l+'的'+name)}>${esc(templateTranslationDraft[r.id][l][i]||'')}</textarea></td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td></td><td></td>${langs.map(l=>`<td>${btn('翻译为'+l,'translate-language','', '本地演示不请求真实翻译服务')}<button class="admin-btn blue" data-admin-action="save-template-language" data-save-template-lang="${l}" ${translationDirty(r.id,l)?'':'disabled'} ${help('保存当前填写的'+l+'文案到此浏览器本地演示')}>保存${l}文案</button></td>`).join('')}</tr></tfoot></table>`;for(const l of langs)updateTemplateTranslationStatus(r.id,l);}
function updateTemplateTranslationStatus(id,lang){const dirty=translationDirty(id,lang),status=root.querySelector('[data-template-language-status="'+lang+'"]'),button=root.querySelector('[data-save-template-lang="'+lang+'"]');if(status){status.textContent=dirty?'未保存':templateTranslationSaved[id]?.[lang]?'已保存':'';status.style.color=dirty?'#e6a23c':'#67c23a';}if(button)button.disabled=!dirty;}
function saveTemplateLanguage(lang){const id=+root.dataset.editId;templateTranslationSaved[id]??={};templateTranslationSaved[id][lang]=[...templateTranslationDraft[id][lang]];templateTranslationSaved[id]._sources||={};templateTranslationSaved[id]._sources[lang]=templateSignature(editingTemplate());try{localStorage.setItem('firevidu-admin-template-translations-v1',JSON.stringify(templateTranslationSaved));}catch(e){}updateTemplateTranslationStatus(id,lang);toast(lang+'文案已保存到本地演示');}

const TEMPLATE_DRAFTS='firevidu-template-drafts-v2',TEMPLATE_RECORDS='firevidu-template-records-v2';
const previewTemplates=window.SHARE_PREVIEW?.sessionOnly?window.VIDEO_FILES:undefined;
let creatingTemplate=null,activeTemplateDraftId=null;
let templateDrafts=[{id:'example-template-static',kind:'image',file:{name:'粘土模板.png',type:'image/png',url:'assets/admin-template-1.png'},form:{id:989900001,name:'粘土风格人像',desc:'粘土风格照片',main:'个人形象',sub:'写真',refs:1,featured:false,vip:false,status:false,output:'静态图片',cover:'assets/admin-template-1.png',entries:['照片']},example:true},{id:'example-template-video',kind:'video',file:{name:'视频模板示例.mp4',type:'video/mp4',url:'uploads/a95696585a05445db52584333ebf6ef9.mp4'},form:{id:989900002,name:'动态视频模板草稿',desc:'',main:'个人形象',sub:'写真',refs:0,featured:false,vip:false,status:false,output:'动态文件',cover:'',entries:[],selectionMode:'batch',min:1,max:3},example:true}],templateRecords={};
try{const saved=previewTemplates?previewTemplates.templateDrafts:JSON.parse(localStorage.getItem(TEMPLATE_DRAFTS)||'null');if(Array.isArray(saved))templateDrafts=saved;}catch{}
try{const saved=previewTemplates?previewTemplates.templateRecords:JSON.parse(localStorage.getItem(TEMPLATE_RECORDS)||'null');if(saved&&typeof saved==='object')templateRecords=saved;}catch{}
function mergeTemplateRecords(){for(const item of Object.values(templateRecords)){const index=rows.findIndex(row=>row.id===item.id);if(index<0)rows.push(item);else rows[index]={...rows[index],...item};}}
// Keep the video usage check current when another tab changes a draft or template.
if(!previewTemplates)window.addEventListener('storage',event=>{
 if(!event.newValue || (event.key!==TEMPLATE_RECORDS && event.key!==TEMPLATE_DRAFTS))return;
 let updated;
 try{updated=JSON.parse(event.newValue);}catch{return;}
 if(event.key===TEMPLATE_DRAFTS && Array.isArray(updated))templateDrafts=updated;
 if(event.key===TEMPLATE_RECORDS && updated && typeof updated==='object'){
  templateRecords=updated;
  mergeTemplateRecords();
 }
 if(current==='video-files')window.VIDEO_FILES.refreshList();
});
function saveTemplateRecord(row){
 const records={...templateRecords};
 for(const item of rows)records[item.id]=item;
 records[row.id]=row;
 try{if(previewTemplates)previewTemplates.templateRecords=records;else localStorage.setItem(TEMPLATE_RECORDS,JSON.stringify(records));}
 catch{toast('无法保存到本浏览器，请检查可用空间后重试');return false;}
 const index=rows.findIndex(item=>item.id===row.id);
 if(index<0)rows.push(row);else rows[index]=row;
 templateRecords=records;
 if(typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('template-catalog-change'));return true;
}
function saveDraftStorage(next){
 try{if(previewTemplates)previewTemplates.templateDrafts=next;else localStorage.setItem(TEMPLATE_DRAFTS,JSON.stringify(next));}
 catch{toast('无法保存草稿，请检查浏览器可用空间后重试');return false;}
 templateDrafts=next;return true;
}
function collectTemplateForm(base){const row={...base,entries:[...(base.entries||[])]};if(root?._editCover)row.cover=root._editCover;const panel=root?.querySelector('.admin-drawer');if(!panel)return row;for(const input of panel.querySelectorAll('[data-edit]')){const key=input.dataset.edit;if(key==='vip'||key==='featured')row[key]=input.checked;else if(key==='category')[row.main,row.sub]=input.value.split(' / ');else row[key]=input.value;}if(row.output==='动态文件'){row.selectionMode='batch';row.entries=[];row.refs=0;row.auxiliaryCategories=[...panel.querySelectorAll('[name="video-aux-category"]:checked')].map(input=>input.value);delete row.videoEntries;}else{row.entries=[...panel.querySelectorAll('[data-entry]')].map(input=>input.value);row.referenceImages=[...panel.querySelectorAll('[data-admin-action=reference-upload]')].map(button=>button.querySelector('img')?.getAttribute('src')||'');row.refs=row.entries.length;}return row;}
function editingTemplate(){const id=+root?.dataset.editId;return templateWithVideo(collectTemplateForm(creatingTemplate?.id===id?creatingTemplate:rows.find(row=>row.id===id)||rows[0]));}
function templateSignature(row){return JSON.stringify(translationFields(row).map(field=>String(field[1]||'').trim()));}
function templateReady(record){const row=templateWithVideo(record);if(!String(row?.name||'').trim())return false;const fields=translationFields(row),saved=templateTranslationSaved[row.id]||{},signature=templateSignature(row);return ['英语','印地语'].every(lang=>Array.isArray(saved[lang])&&fields.every((field,index)=>!String(field[1]||'').trim()||String(saved[lang][index]||'').trim())&&saved._sources?.[lang]===signature);}
function fillTemplateTranslations(language){const row=editingTemplate();ensureTranslationDraft(row);const languages=language?[language]:['英语','印地语'];for(const lang of languages){templateTranslationDraft[row.id][lang]=translationFields(row).map(field=>String(field[1]||'').trim()?(lang==='中文'?field[1]:'已翻译'):'');if(!translationOrder.includes(lang))translationOrder.push(lang);}renderTranslationTable(row);toast('已翻译，请保存译文；可继续手动修改。');}
function templateDraftBox(){return `<section class="admin-create-upload"><h3>模板草稿箱 <span class="admin-muted">${templateDrafts.length}</span></h3>${templateDrafts.length?templateDrafts.map(draft=>`<div class="admin-draft-row"><div class="admin-draft-thumb">${draft.form.cover?`<img src="${esc(draft.form.cover)}" alt="草稿预览">`:draft.kind==='video'?'视频':'图片'}</div><div><strong>${esc(draft.form.name||draft.file?.name||'未命名模板')}</strong><p class="admin-muted">${draft.kind==='video'?'动态模板':'静态模板'} · ${draft.example?'示例草稿':'已保存草稿'}</p></div><div class="admin-actions"><button type="button" class="admin-btn link" data-admin-action="continue-draft" data-template-draft="${esc(draft.id)}">继续编辑</button><button type="button" class="admin-btn link red" data-admin-action="delete-draft" data-template-draft="${esc(draft.id)}">删除草稿</button></div></div>`).join(''):'<p class="admin-muted">暂无模板草稿</p>'}</section>`;}
function saveTemplateDraft(){saveTemplateVipDraft();if(!createFile){toast('请先上传素材后保存草稿');return;}const form=root.dataset.templateCreateMode==='1'?editingTemplate():creatingTemplate||{...(createType==='video'?rows.find(row=>row.output==='动态文件')||rows[0]:rows[0]),id:Date.now(),name:createFile.name.replace(/\.[^.]+$/,''),desc:'',referenceImages:[],cover:createType==='image'?createFile.url||'':'',status:false,vip:Boolean(templateVipDraft[createType]),featured:Boolean(templateFeaturedDraft[createType]),entries:createType==='video'?[]:['照片'],output:createType==='video'?'动态文件':'静态图片'};if(createType==='video'){
 const key=createFile.videoKey;
 if(!key || !window.VIDEO_FILES.available(key)){toast('该视频已不可用，请重新选择');return;}
 if(videoOccupied(key,activeTemplateDraftId)){toast('该视频已被其他模板使用，请重新选择');return;}
 form.videoKey=key;
 Object.assign(form,templateWithVideo(form));
 }const id=activeTemplateDraftId||'template-draft-'+Date.now();const saved={id,kind:createType,file:{...createFile},form:{...form,status:false,_creating:undefined},updatedAt:Date.now()};const index=templateDrafts.findIndex(draft=>draft.id===id);const drafts=[...templateDrafts];if(index<0)drafts.unshift(saved);else drafts[index]=saved;if(!saveDraftStorage(drafts))return;activeTemplateDraftId=null;creatingTemplate=null;closeOverlays();createFile=null;renderCreate();toast('草稿已保存，可在草稿箱继续编辑。');}
function continueTemplateDraft(id){const draft=templateDrafts.find(item=>item.id===id);if(!draft){toast('草稿不存在，请刷新后重试');return;}createType=draft.kind;createFile={...draft.file};if(createType==='video'){const asset=window.VIDEO_FILES.get(draft.form.videoKey)||window.VIDEO_FILES.legacy(draft.form,draft.file,'legacy-draft-'+draft.id);if(!asset||!window.VIDEO_FILES.available(asset.key)){creatingTemplate=null;createFile=null;activeTemplateDraftId=null;renderCreate();toast('请重新选择视频文件');return;}createFile={name:asset.name,videoKey:asset.key};}creatingTemplate={...draft.form,id:draft.example?Date.now():draft.form.id,entries:[...(draft.form.entries||[])],_creating:true};activeTemplateDraftId=draft.example?null:id;if(createType==='video')creatingTemplate.videoKey=createFile.videoKey;templateVipDraft[createType]=Boolean(draft.form.vip);templateFeaturedDraft[createType]=Boolean(draft.form.featured);createNext();}
function cancelTemplateCreation(){if(root.querySelector('.admin-create-cancel-mask'))return;root.insertAdjacentHTML('beforeend',`<div class="admin-create-cancel-mask"><section role="dialog" aria-modal="true" aria-label="取消创建"><h3>取消创建？</h3><p>退出将放弃本次未保存的内容。</p><div><button type="button" data-admin-action="continue-create">继续编辑</button><button type="button" data-admin-action="discard-create">放弃并取消创建</button></div></section></div>`);root.querySelector('[data-admin-action="continue-create"]').focus();}
function confirmTemplateCreation(){const row=editingTemplate();if(!String(row.name||'').trim()){toast('请填写模板名称');return;}if(row.output==='动态文件'&&(!window.VIDEO_FILES.available(row.videoKey)||videoOccupied(row.videoKey,activeTemplateDraftId))){toast('该视频不可选，请返回重新选择');return;}delete row._creating;delete row.publishedAt;row.status=false;if(!saveTemplateRecord(row))return;window.VIP_FLAGS?.setFlags('template',row.id,{vip:Boolean(row.vip),featured:Boolean(row.featured)});const cleared=!activeTemplateDraftId||saveDraftStorage(templateDrafts.filter(draft=>draft.id!==activeTemplateDraftId));activeTemplateDraftId=null;creatingTemplate=null;createFile=null;closeOverlays();go('templates');toast(cleared?'模板已创建，当前为未上架；完成翻译后才能上架。':'模板已创建，原草稿未能移除。');}
mergeTemplateRecords();
for(const row of rows){
 if(row.output==='动态文件'&&!row.deleted&&!row.videoKey)videoAsset(row);
}
let createType='image',createStep=1,createFile=null;
const TEMPLATE_VIP_DRAFTS='firevidu-template-vip-drafts-v1';let templateVipDraft={image:false,video:false},templateFeaturedDraft={image:false,video:false};
try{const saved=JSON.parse(localStorage.getItem(TEMPLATE_VIP_DRAFTS)||'null');for(const kind of ['image','video'])if(typeof saved?.[kind]==='boolean')templateVipDraft[kind]=saved[kind];}catch{}
try{const saved=JSON.parse(localStorage.getItem('firevidu-template-featured-drafts-v1')||'null');for(const kind of ['image','video'])if(typeof saved?.[kind]==='boolean')templateFeaturedDraft[kind]=saved[kind];}catch{}
function saveTemplateVipDraft(){const checkbox=root.querySelector('.admin-drawer [data-edit="vip"]'),featured=root.querySelector('.admin-drawer [data-edit="featured"]');if(checkbox)templateVipDraft[createType]=checkbox.checked;if(featured)templateFeaturedDraft[createType]=featured.checked;try{localStorage.setItem(TEMPLATE_VIP_DRAFTS,JSON.stringify(templateVipDraft));localStorage.setItem('firevidu-template-featured-drafts-v1',JSON.stringify(templateFeaturedDraft));}catch{}}
let categoryGroups=[{name:'个人形象',total:7,on:7,featured:2,images:6,videos:1,shown:true,children:[{name:'写真',total:6,on:6,featured:2},{name:'婚礼',total:1,on:1,featured:0}]},{name:'创意风格',total:5,on:5,featured:1,images:5,videos:0,shown:true,children:[{name:'相框',total:5,on:5,featured:1}]}];
function createTypeChoices(){return `<div class="admin-checkline admin-create-types">${[['image','静态模板'],['video','动态模板'],['wallpaper-image','静态壁纸'],['wallpaper-video','视频壁纸'],['wallpaper3d','3D壁纸']].map(([value,label],i)=>`<label class="${i>1?'admin-wallpaper-type':''}" ${help(value==='wallpaper-image'?'上传图片后填写名称，点击自动翻译并可修改。':value==='wallpaper-video'?'上传视频后填写名称，点击自动翻译并可修改。':value==='wallpaper3d'?'上传图片，系统自动拆分成功后，再由你命名与翻译。':'沿用现有'+label+'创建流程。')}><input type="radio" name="admin-type" value="${value}" ${createType===value?'checked':''}>${label}</label>`).join('')}</div>`;}
function renderCreate(){content.onclick=null;content.onchange=null;content.oninput=null;content.ondrop=null;content.ondragover=null;const wallpaper=['wallpaper-image','wallpaper-video','wallpaper3d'].includes(createType);content.classList.toggle('admin-new',wallpaper);content.classList.toggle('admin-wallpaper-creation',wallpaper);if(wallpaper&&window.ADMIN_NEW){window.ADMIN_NEW.renderCreation(content,createType,createTypeChoices());return;}if(createType==='video'){renderVideoCreate();return;}
 const firstStep=!createFile;
 if(firstStep)createStep=1;
 else if(createStep<2)createStep=2;
 content.innerHTML=`<h2>创建模板</h2><div class="admin-create-inset"><div class="admin-step-card">${['上传素材','确认制作方案','确认配置并创建'].map((title,index)=>`<div class="admin-create-step ${index+1===createStep?'active':''}"><span>${String(index+1).padStart(2,'0')}</span><b>${title}</b></div>`).join('')}</div><section class="admin-create-upload">${firstStep?`<h3>模板类型</h3>${createTypeChoices()}`:'<h3>静态模板 · 已上传素材</h3>'}<p>上传 JPG/PNG 或 WebP 图片，系统解析制作要求</p>${firstStep?`<div class="admin-create-drop" data-admin-action="choose-create-file" ${help('本地选择 JPG、PNG 或 WebP 图片，不向线上上传，文件大小不超过10MB')}><span class="cloud">☁</span><strong>点击上传，或将素材拖拽到此处</strong><small>支持 JPG、PNG、WebP，不超过 10MB</small>${btn('选择图片','choose-create-file','blue')}</div>`:`<div class="admin-create-resource-summary">${createFile.url?`<img src="${esc(createFile.url)}" alt="已上传模板素材">`:''}<strong>${esc(createFile.name)}</strong><span>${createFile.uploading?'正在上传…':'素材已上传，请继续配置'}</span></div>`}<input type="file" hidden id="admin-create-file" accept=".jpg,.jpeg,.png,.webp"><p class="admin-muted">建议使用清晰、完整的素材，确保人物与主体易于辨认</p><div class="admin-create-footer">${btn('保存草稿','save-create-draft')}${btn('下一步，确认方案','create-next','blue')}</div></section>${firstStep?templateDraftBox():''}</div>`;
 if(firstStep){
 const drop=content.querySelector('.admin-create-drop');
 drop.ondragover=event=>event.preventDefault();
 drop.ondrop=event=>{
  event.preventDefault();
  const files=event.dataTransfer.files;
  if(files.length!==1){toast('请一次选择一个素材文件');return;}
  const input=content.querySelector('#admin-create-file');
  input.files=files;input.dispatchEvent(new Event('change',{bubbles:true}));
 };
}}
function renderVideoCreate(){
 const available=createFile?.videoKey && window.VIDEO_FILES.available(createFile.videoKey) && !videoOccupied(createFile.videoKey,activeTemplateDraftId);
 if(!available)createStep=1;
 const selected=createFile?.videoKey;
 content.innerHTML=`<h2>创建模板</h2><div class="admin-create-inset">
  <div class="admin-step-card"><div class="admin-create-step ${createStep===2?'':'active'}"><span>01</span><b>选择视频</b></div><div class="admin-create-step ${createStep===2?'active':''}"><span>02</span><b>填写配置并创建</b></div></div>
  <section class="admin-create-upload"><h3>模板类型</h3>${createTypeChoices()}
  <section class="video-picker"></section>
  <div class="admin-create-footer">${btn('下一步，填写表单','create-next','blue')}</div></section>${templateDraftBox()}</div>`;
 const next=content.querySelector('[data-admin-action=create-next]');
 next.disabled=!available;
 window.VIDEO_FILES.picker(content.querySelector('.video-picker'),selected,key=>videoOccupied(key,activeTemplateDraftId),asset=>{
  createFile={name:asset.name,videoKey:asset.key};
  creatingTemplate=null;activeTemplateDraftId=null;createStep=1;
  next.disabled=false;
 });
}
function createNext(){
 if(!createFile||createFile.uploading){toast(createFile?.uploading?'素材正在上传，请稍候':createType==='video'?'请先选择视频文件':'请先选择本地素材');return;}
 const isVideo=createType==='video';
 if(isVideo&&(!window.VIDEO_FILES.available(createFile.videoKey)||videoOccupied(createFile.videoKey,activeTemplateDraftId))){
  toast('该视频不可选，请返回重新选择');return;
 }
 creatingTemplate=creatingTemplate||{
  ...rows[0],id:Date.now(),name:isVideo?window.VIDEO_FILES.get(createFile.videoKey).name:createFile.name.replace(/\.[^.]+$/,''),
  desc:'',referenceImages:[],cover:isVideo?'':createFile.url||'',
  vip:Boolean(templateVipDraft[createType]),featured:Boolean(templateFeaturedDraft[createType]),status:false,_creating:true,
  entries:isVideo?[]:['照片'],refs:isVideo?0:1,output:isVideo?'动态文件':'静态图片',
  ...(isVideo?{videoKey:createFile.videoKey,selectionMode:'batch'}:{})
 };
 createStep=isVideo?2:3;
 renderCreate();
 openDrawer('确认配置并创建',editBody(creatingTemplate),`<div class="admin-create-final-left">${btn('确认创建','confirm-create','blue')}${btn('保存草稿','save-create-draft')}</div>${btn('取消创建','cancel-create')}`,btn('翻译检查','translation'));
 root.dataset.templateCreateMode='1';root.dataset.editId=creatingTemplate.id;
 if(isVideo)window.VIDEO_FILES.hydrate(drawer);
}

const categoryTemplateOpen=new Set();
let categoryFilters={name:'',category:'',featured:'',status:'',output:''};
function categoryRows(group,child){return rows.filter(r=>!r.deleted&&r.main===group.name&&(!child||r.sub===child.name)&&(!categoryFilters.name||r.name.toLocaleLowerCase().includes(categoryFilters.name.toLocaleLowerCase()))&&(!categoryFilters.category||r.main===categoryFilters.category||r.sub===categoryFilters.category)&&(!categoryFilters.featured||templateFeatured(r)===(categoryFilters.featured==='是'))&&(!categoryFilters.status||r.status===(categoryFilters.status==='已上架'))&&(!categoryFilters.output||r.output===categoryFilters.output||r.output==='动态文件'&&categoryFilters.output==='动态视频'));}
function categoryCounts(items){return `${items.length}个模板　已上架${items.filter(r=>r.status).length}个　${items.filter(templateFeatured).length}个精选`;}
function categoryCards(items){return `<div class="admin-category-cards">${items.map(r=>`<div class="admin-category-card"><div class="admin-category-card-cover">${r.cover?`<img src="${esc(r.cover)}" alt="${esc(r.name)}">`:`<span>${r.output==='动态文件'?'▶':'模板封面'}</span>`}</div><div><strong>${esc(r.name)}</strong><p><span class="admin-muted">${esc(r.output)}: </span><span>${r.status?'已上架':'未上架'}</span>${templateFeatured(r)?' <span style="color:#409eff">精选</span>':''}</p></div></div>`).join('')}</div>`;}
function renderCategories(){
 const filtered=Object.values(categoryFilters).some(Boolean);
 content.innerHTML=`<h2 style="margin-bottom:5px">分类管理</h2><p class="admin-muted" style="margin:0 0 22px">搜索对象是模板，不是分类名称</p><div class="admin-filters"><label class="admin-field">模板名称<input aria-label="模板名称" data-category-query="name" placeholder="请输入模板名称" value="${esc(categoryFilters.name)}"></label><label class="admin-field">分类${select('category',categoryGroups.flatMap(g=>[g.name,...g.children.map(c=>c.name)]),'筛选模板所属分类')}</label><label class="admin-field">是否精选${select('featured',['是','否'],'筛选分类下模板是否精选')}</label><label class="admin-field">上架状态${select('status',['已上架','未上架'],'筛选分类下模板上架状态')}</label><label class="admin-field">输出形式${select('output',['静态图片','动态视频'],'筛选图片或视频模板')}</label>${btn('重置','category-reset')}${btn('查询','category-query','blue')}${btn('+ 创建一级分类','category-new','blue')}</div><div class="admin-category-results">${categoryGroups.map((g,gi)=>{
 const own=categoryRows(g);if(filtered&&!own.length)return '';
 const children=g.children.map((c,ci)=>({c,ci,items:categoryRows(g,c)})).filter(x=>!filtered||x.items.length),opened=children.filter(x=>x.items.length).every(x=>categoryTemplateOpen.has(gi+':'+x.ci));
 return `<section class="admin-collapse-row"><h3>${children.length?`<button class="admin-category-expand" data-admin-action="category-expand:${gi}">⌄</button>`:''}${esc(g.name)} <small>${categoryCounts(own)}</small><span class="admin-actions">${own.length?btn(opened?'收起模板':'查看模板','category-view:'+gi,'link'):''}${btn('编辑一级','category-edit:'+gi,'link')}${btn('新增二级','category-child-new:'+gi,'link')}</span></h3><div class="admin-category-body">${children.map(({c,ci,items})=>`<div class="admin-category-child"><strong>${esc(c.name)}</strong><small class="admin-muted">${categoryCounts(items)}</small><span class="admin-actions">${items.length?btn(categoryTemplateOpen.has(gi+':'+ci)?'收起模板':'查看模板',`category-view:${gi}:${ci}`,'link'):''}${btn('编辑 / 调整归属',`category-child-edit:${gi}:${ci}`,'link')}</span></div>${categoryTemplateOpen.has(gi+':'+ci)?categoryCards(items):''}`).join('')}</div></section>`;
 }).join('')||'<p class="admin-blank">暂无符合条件的模板</p>'}</div>`;
 for(const input of content.querySelectorAll('select[data-filter]'))input.value=categoryFilters[input.dataset.filter]||'';
}
function queryCategories(){categoryFilters.name=content.querySelector('[data-category-query=name]').value.trim();for(const input of content.querySelectorAll('select[data-filter]'))categoryFilters[input.dataset.filter]=input.value;categoryTemplateOpen.clear();categoryGroups.forEach((g,gi)=>g.children.forEach((c,ci)=>{if(categoryRows(g,c).length)categoryTemplateOpen.add(gi+':'+ci);}));renderCategories();}

let categoryEditing={gi:-1,ci:-1,child:false};
function categoryModal(gi,ci,child=false){const g=categoryGroups[gi],c=child?g?.children[ci]:g;categoryEditing={gi,ci,child};root.querySelectorAll('.admin-shade,.admin-modal').forEach(e=>e.remove());const title=c?(child?'编辑二级分类':'编辑一级分类'):(child?'新增二级分类':'创建一级分类');root.insertAdjacentHTML('beforeend',`<div class="admin-shade" data-admin-action="close-modal"></div><section class="admin-modal" role="dialog" aria-label="${title}"><header>${title}<button class="admin-close" data-admin-action="close-modal">×</button></header><main><div class="admin-inline-form"><label>名称</label><input data-category-field="name" value="${esc(c?.name||'')}" ${help('分类在 App 中展示的名称')}>${child?`<label>所属</label><select data-category-field="parent" ${help('该二级分类所属的一级分类')}>${categoryGroups.map((x,i)=>`<option value="${i}" ${i===gi?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`:''}${['英语','中文','印地语'].map(l=>`<label>${l}译文</label><div style="display:flex;gap:8px"><input data-category-translation="${l}" ${help('该分类的'+l+'名称')} value="${esc(c?.translations?.[l]||(l==='中文'?c?.name||'':''))}">${btn('译','category-translate')}</div>`).join('')}${!child?`<label></label><label style="text-align:left"><input style="width:auto" type="checkbox" data-category-field="shown" ${g?.shown!==false?'checked':''}> 在APP中显示</label>`:''}</div></main><footer>${c?btn('删除分类','category-delete','danger'):''}${btn('取消','close-modal')}${btn('保存分类','category-save','blue')}</footer></section>`);}
function saveCategory(){
 const m=root.querySelector('.admin-modal'),name=m.querySelector('[data-category-field="name"]').value.trim();if(!name){toast('请输入分类名称');return;}
 const {gi,ci,child}=categoryEditing,g=categoryGroups[gi],translations=Object.fromEntries([...m.querySelectorAll('[data-category-translation]')].map(input=>[input.dataset.categoryTranslation,input.value]));
 if(child){const target=+m.querySelector('[data-category-field="parent"]').value,c=ci>=0?g.children[ci]:{};if(categoryGroups[target].children.some(x=>x!==c&&x.name===name)){toast('该一级分类下已存在同名分类');return;}if(ci>=0){rows.filter(r=>r.main===g.name&&r.sub===c.name).forEach(r=>{r.main=categoryGroups[target].name;r.sub=name;});g.children.splice(ci,1);}Object.assign(c,{name,translations});categoryGroups[target].children.push(c);}
 else if(g){if(categoryGroups.some(x=>x!==g&&x.name===name)){toast('已存在同名一级分类');return;}rows.filter(r=>r.main===g.name).forEach(r=>r.main=name);Object.assign(g,{name,translations,shown:m.querySelector('[data-category-field="shown"]').checked});}
 else{if(categoryGroups.some(x=>x.name===name)){toast('已存在同名一级分类');return;}categoryGroups.push({name,translations,shown:m.querySelector('[data-category-field="shown"]').checked,children:[]});}
 closeOverlays();renderCategories();toast('分类已保存到本次演示');
}

const adRows=[['启动页开屏广告','开屏广告'],['回前台开屏广告','开屏广告'],['首页下方横幅广告','横幅广告'],['模板详情下方横幅广告','横幅广告'],['模板原生广告','原生广告'],['正在制作原生广告卡片','原生广告'],['正在制作激励广告','激励广告'],['制作完成下方横幅广告','横幅广告'],['制作同款开始制作插页广告','插页广告'],['作品下方横幅广告','横幅广告'],['个人中心下方横幅广告','横幅广告'],['高清保存的激励广告','激励广告'],['超清保存的激励广告','激励广告'],['去水印的激励广告','激励广告']].map(([name,type])=>({name,type,on:true}));
function renderAds(){if(window.AD_CONFIG)return window.AD_CONFIG.render(content);content.innerHTML=`<div class="admin-wide-row"><h2 style="margin:0">广告配置</h2><span class="admin-muted" style="font-size:12px">共 14 个固定广告位</span></div><table class="admin-table admin-ad-table"><colgroup><col style="width:51%"><col style="width:29%"><col style="width:20%"></colgroup><thead><tr><th style="text-align:left;padding-left:20px" ${help('对应 App 页面或操作中的广告展示位置')}>广告位名称</th><th style="text-align:left" ${help('该位置使用的广告展示形式')}>广告类型</th><th ${help('控制该广告位是否展示，当前仅修改本地演示状态')}>开关</th></tr></thead><tbody>${adRows.map((r,i)=>`<tr><td style="text-align:left;padding-left:20px" ${help(r.name+'：控制该位置的广告展示')}>${r.name}</td><td style="text-align:left">${r.type}</td><td><button class="admin-switch ${r.on?'on':''}" role="switch" aria-checked="${r.on}" aria-label="${r.name}" data-admin-action="ad-toggle:${i}" ${help('开启或关闭'+r.name+'，仅在本地演示中生效')}></button> <span style="margin-left:5px;font-size:12px">${r.on?'开启':'关闭'}</span></td></tr>`).join('')}</tbody></table>`;}
let languageTab='manage',translationTarget='',languageEditing=null;
let languageRows=[{name:'英语',display:'English',code:'en',enabled:false,default:false,saved:5},{name:'中文',display:'中文',code:'zh',enabled:true,default:true,saved:5},{name:'印地语',display:'हिन्दी',code:'hi',enabled:false,default:false,saved:0}];
const categoryTranslations={en:['Portraits','Creative Styles','Photo','Wedding','Photo Frame'],zh:['个人形象','创意风格','写真','婚礼','相框'],hi:['','','','','']};
const LANGUAGE_STORAGE='firevidu-language-config-v1';
const statusMessages=[
 {key:'network_unavailable',zh:'网络不佳，请重试',en:'Network connection is unstable. Please try again.',hi:'नेटवर्क कनेक्शन ठीक नहीं है। कृपया फिर से कोशिश करें।'},
 {key:'request_timeout',zh:'请求超时，请重试',en:'Request timed out. Please try again.',hi:'अनुरोध का समय समाप्त हो गया। कृपया फिर से कोशिश करें।'},
 {key:'service_busy',zh:'服务繁忙，请稍后重试',en:'The service is busy. Please try again later.',hi:'सेवा व्यस्त है। कृपया थोड़ी देर बाद फिर से कोशिश करें।'}
];
let statusLanguage='';
const statusDrafts=new Map();
let statusTranslations={en:Object.fromEntries(statusMessages.map(({key,en})=>[key,en]))};
try{
 const saved=JSON.parse(localStorage.getItem(LANGUAGE_STORAGE)||'null');
 if(Array.isArray(saved?.languages)&&saved.categories&&saved.status){
  languageRows=saved.languages;
  Object.assign(categoryTranslations,saved.categories);
  statusTranslations=saved.status;
 }
}catch{}
function storeLanguages(languages=languageRows,categories=categoryTranslations,status=statusTranslations){
 try{
  localStorage.setItem(LANGUAGE_STORAGE,JSON.stringify({languages,categories,status}));
  return true;
 }catch{
  toast('浏览器无法保存语言配置，请检查存储空间后重试');
  return false;
 }
}
function statusPackTranslations(pack){
 if(!pack?.name?.toLowerCase().endsWith('.json'))return null;
 try{
  const comma=pack.data.indexOf(',');
  const bytes=Uint8Array.from(atob(pack.data.slice(comma+1)),char=>char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
 }catch{
  return null;
 }
}
function renderStatusTranslations(body){
 const language=languageRows.find(row=>row.code===statusLanguage);
 const saved=statusDrafts.get(statusLanguage)||(Object.hasOwn(statusTranslations,statusLanguage)?statusTranslations[statusLanguage]:{});
 body.innerHTML='<p class="admin-muted">维护 App 收到后台状态时显示的提示文案。</p>'
  +'<div class="admin-language-options" role="group" aria-label="选择状态文案语言">'
  +languageRows.map(row=>'<button type="button" class="admin-btn" data-status-language="'+esc(row.code)+'" aria-pressed="'+(row===language)+'">'+esc(row.name)+'</button>').join('')+'</div>'
  +(language?'<form><table class="admin-table admin-status-translations"><thead><tr><th>状态</th><th>中文原文</th><th>'+esc(language.name)+'译文</th></tr></thead><tbody>'
  +statusMessages.map(({key,zh})=>'<tr><td><code>'+key+'</code></td><td>'+zh+'</td><td><div class="admin-status-translation-field"><input name="'+key+'" aria-label="'+esc(language.name+' '+zh)+'" placeholder="填写译文" value="'+esc(saved[key]??(statusLanguage==='zh'?zh:''))+'"><button type="button" class="admin-btn" data-status-translate="'+key+'" aria-label="'+esc('翻译 '+zh)+'">翻译</button></div></td></tr>').join('')
  +'</tbody></table><div class="admin-language-actions"><button type="submit" class="admin-btn blue">保存状态文案</button></div></form>':'<p class="admin-muted">请选择语言后填写译文。</p>');
 body.querySelector('.admin-language-options').onclick=event=>{
  const button=event.target.closest('[data-status-language]');
  if(!button||button.dataset.statusLanguage===statusLanguage)return;
  statusLanguage=button.dataset.statusLanguage;
  renderStatusTranslations(body);
  [...body.querySelectorAll('[data-status-language]')].find(item=>item.dataset.statusLanguage===statusLanguage)?.focus();
 };
 const form=body.querySelector('form');
 if(!form)return;
 form.oninput=()=>statusDrafts.set(statusLanguage,Object.fromEntries(new FormData(form)));
 form.onclick=event=>{
  const button=event.target.closest('[data-status-translate]');
  if(!button)return;
  const key=button.dataset.statusTranslate;
  const message=statusMessages.find(item=>item.key===key);
  const code=language.code.toLowerCase();
  const base=code.split('-')[0];
  const builtInLocale=['en','hi'].includes(base)||code==='zh'||/^zh-(?:hans|cn|sg)(?:-|$)/.test(code);
  const packText=statusPackTranslations(language.pack)?.[key];
  const builtIn=builtInLocale?message[base]:null;
  const translation=typeof packText==='string'&&packText.trim()?packText.trim():builtIn;
  if(!translation){
   toast('当前语言缺少此项译文，请手动填写或上传包含该状态键的 JSON 语言包');
   return;
  }
  const input=form.elements.namedItem(key);
  input.value=translation;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.focus();
 };
 form.onsubmit=event=>{
  event.preventDefault();
  const translations=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
  const next={...statusTranslations,[statusLanguage]:translations};
  if(!storeLanguages(languageRows,categoryTranslations,next))return;
  statusTranslations=next;
  statusDrafts.delete(statusLanguage);
  toast('状态文案已保存');
 };
}
const categoryTranslationOriginal=['个人形象','创意风格','写真','婚礼','相框'];let translationDraft=[];
function renderLanguages(){content.innerHTML=`<h2 style="margin-bottom:5px">语言配置</h2><p class="admin-muted" style="margin:0 0 20px">管理支持的语言、默认语言和启用状态。</p><div class="admin-tabs"><button data-admin-action="language-tab-manage" class="${languageTab==='manage'?'active':''}">语言管理</button><button data-admin-action="language-tab-category" class="${languageTab==='category'?'active':''}">分类翻译</button><button data-admin-action="language-tab-status" class="${languageTab==='status'?'active':''}">状态文案翻译</button></div><div id="admin-language-body"></div>`;renderLanguageTab();}
function renderLanguageTab(){const body=content.querySelector('#admin-language-body');if(languageTab==='status'){renderStatusTranslations(body);return;}if(languageTab==='manage'){body.innerHTML=`<div class="admin-wide-row"><span class="admin-muted">共 ${languageRows.length} 种语言　已启用 ${languageRows.filter(r=>r.enabled).length} 种</span>${btn('+ 新增语言','language-new','blue','添加语言编码和展示名称，新语言默认停用')}</div><table class="admin-table admin-language-table"><thead><tr><th ${help('后台识别名称和 App 中显示的语言名称')}>语言名称</th><th ${help('App 使用的默认语言；停用的语言不能设为默认')}>默认语言</th><th ${help('已保存的分类名称译文数，共5项')}>分类译文</th><th>App 语言包</th><th ${help('该语言是否允许在 App 中使用')}>启用状态</th><th>操作</th></tr></thead><tbody>${languageRows.map((r,i)=>`<tr><td><strong>${esc(r.name)}</strong><br><span class="admin-muted">${esc(r.display)}</span></td><td>${r.default?'<span class="admin-tag">默认</span>':`<button class="admin-btn" data-admin-action="language-default:${i}" ${!r.enabled?'disabled':''} ${help(r.enabled?'将该语言设为默认语言':'此语言停用，不能设为默认')}>设为默认</button>`}</td><td><span style="color:#67c23a">${r.saved} / 5 项已保存</span></td><td>${r.pack?esc(r.pack.name):'<span class="admin-muted">未上传</span>'}</td><td><button class="admin-switch ${r.enabled?'on':''}" role="switch" aria-label="启用${esc(r.name)}" aria-checked="${r.enabled}" data-admin-action="language-toggle:${i}" ${help(r.default?'默认语言当前已启用；切换默认语言后再调整':'必需文案填写完整并保存后才可启用')}></button> ${r.enabled?'启用':'停用'}</td><td>${btn('编辑','language-edit:'+i,'link','编辑此语言的后台名称和 App 展示名称')}${r.default?'<button class="admin-btn link" disabled title="默认语言不可删除">删除</button>':btn('删除','language-delete:'+i,'link red','二次确认后从本次演示移除此语言')}</td></tr>`).join('')}</tbody></table>`;return;}
const language=languageRows.find(r=>r.code===translationTarget);body.innerHTML=`<div class="admin-wide-row" style="justify-content:flex-start"><label class="admin-field">目标语言<select aria-label="目标语言" data-category-target ${help('选择需要维护分类名称译文的目标语言')}><option value="">请选择目标语言</option>${languageRows.map(r=>`<option value="${r.code}" ${r.code===translationTarget?'selected':''}>${esc(r.name)}（${esc(r.display)}）</option>`).join('')}</select></label>${translationTarget?'<span class="admin-muted" style="margin-left:auto">共 5 个分类</span>':''}</div><table class="admin-table admin-translation-category"><thead><tr><th style="width:15%">分类层级</th><th style="width:23%" ${help('分类原始中文名称，仅用于对照，不在这里修改')}>中文名称（只读）</th><th style="width:33%" ${help('目标语言的分类展示名称，可编辑')}>${language?esc(language.name):'目标语言'}名称（可编辑）</th><th style="width:14%">状态</th><th style="width:15%">操作</th></tr></thead><tbody>${!translationTarget?'<tr><td colspan="5" style="height:240px">先选择目标语言</td></tr>':categoryTranslationOriginal.map((name,i)=>`<tr><td ${help('此处按现有后台实际显示“二级分类”；与分类真实层级的对应待核对')}>二级分类</td><td>${name}</td><td><input data-category-translation-input="${i}" placeholder="${translationTarget==='hi'?'现有译文待核对':''}" value="${esc(translationDraft[i]||'')}" aria-label="${esc(language.name+' '+name)}" ${help('编辑'+language.name+'的分类名称译文')}></td><td><span class="admin-tag" data-category-status="${i}">已保存</span></td><td>${btn('翻译此项','category-item-translate:'+i,'link','本地演示未连接机器翻译服务')}</td></tr>`).join('')}</tbody></table>${translationTarget?`<div class="admin-wide-row" style="margin-top:20px"><span class="admin-muted" data-category-summary>已保存 5 项　未保存 0　未翻译 0</span><div style="display:flex;gap:12px">${btn('全部翻译','category-translate-all')}${btn('取消','category-translation-cancel')}${btn('保存分类文案','category-translation-save','blue','保存目标语言分类文案，仅保存在本地演示')}</div></div>`:''}`;const save=body.querySelector('[data-admin-action="category-translation-save"]');if(save){save.disabled=true;updateCategoryTranslationSummary();}}
function languageModal(index){languageEditing=index;const r=languageRows[index];root.querySelectorAll('.admin-shade,.admin-modal').forEach(e=>e.remove());root.insertAdjacentHTML('beforeend',`<div class="admin-shade" data-admin-action="close-modal"></div><section class="admin-modal" role="dialog" aria-label="${r?'编辑语言':'新增语言'}"><header>${r?'编辑语言':'新增语言'}<button class="admin-close" data-admin-action="close-modal">×</button></header><main><div class="admin-inline-form"><label><span style="color:#f56c6c">*</span> 语言编码</label><input data-language-field="code" aria-label="语言编码" value="${esc(r?.code||'')}" placeholder="填写语言编码" maxlength="32" ${r?'readonly':''} ${help('填写要配置的语言编码，已有语言的编码不在此修改')}><label><span style="color:#f56c6c">*</span> 语言名称</label><input data-language-field="name" aria-label="语言名称" value="${esc(r?.name||'')}" placeholder="请输入后台中文名称" ${help('仅供后台管理识别使用的中文语言名称')}><label><span style="color:#f56c6c">*</span> APP展示</label><input data-language-field="display" aria-label="APP展示" value="${esc(r?.display||'')}" placeholder="请输入App展示名称" ${help('App 语言选择界面中向用户显示的语言名称')}><label for="app-language-pack">App 语言包</label><div class="admin-language-package"><input id="app-language-pack" type="file" aria-label="上传 App 语言包"><small>${r?.pack?'当前语言包 '+esc(r.pack.name)+'。选择新文件后，保存即可更新。':'选择由 App 端提供的语言包文件。'}</small></div></div></main><footer>${btn('取消','close-modal')}${btn(r?'保存编辑':'确认新增','language-save','blue')}</footer></section>`);}
async function saveLanguage(){
 const dialog=root.querySelector('.admin-modal');
 const editing=languageRows[languageEditing];
 const name=dialog.querySelector('[data-language-field="name"]').value.trim();
 const display=dialog.querySelector('[data-language-field="display"]').value.trim();
 const code=dialog.querySelector('[data-language-field="code"]').value.trim();
 const file=dialog.querySelector('#app-language-pack').files[0];
 if(!name||!display||!code){toast('请填写语言编码、语言名称和 App 展示名称');return;}
 if(!/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(code)){toast('请填写有效的语言编码，例如 en 或 zh-CN');return;}
 if(!editing&&languageRows.some(row=>row.code.toLowerCase()===code.toLowerCase())){
  toast('该语言编码已存在');return;
 }
 const save=dialog.querySelector('[data-admin-action="language-save"]');
 if(save.disabled)return;
 save.disabled=true;
 let pack=editing?.pack;
 try{
  if(file){
   if(!file.size)throw Error('语言包为空，请重新选择文件');
   const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('无法读取语言包，请重新选择文件'));
    reader.readAsDataURL(file);
   });
   pack={name:file.name,data};
  }
  if(!dialog.isConnected)return;
  const row={enabled:false,default:false,saved:0,...editing,name,display,code,pack};
  const next=editing?languageRows.map(item=>item===editing?row:item):[...languageRows,row];
  const categories=editing?categoryTranslations:{...categoryTranslations,[code]:['','','','','']};
  if(!storeLanguages(next,categories))return;
  languageRows=next;
  Object.assign(categoryTranslations,categories);
  closeOverlays();
  renderLanguages();
  toast(file?'App 语言包已保存到本浏览器':'语言配置已保存');
 }catch(error){
  toast(error.message);
 }finally{
  save.disabled=false;
 }
}
function handleObservedAction(a,b){if(a==='save-template-language'){saveTemplateLanguage(b.dataset.saveTemplateLang);return true;}if(a==='preview-reference'){choosePreviewReferences();return true;}if(['language-tab-manage','language-tab-category','language-tab-status'].includes(a)){languageTab=a.slice('language-tab-'.length);renderLanguages();return true;}if(a==='language-new'){languageModal(-1);return true;}if(a.startsWith('language-edit:')){languageModal(+a.split(':')[1]);return true;}if(a.startsWith('language-toggle:')){const r=languageRows[+a.split(':')[1]];if(r.default){toast('当前语言为默认语言，请先切换默认语言');return true;}if(!r.enabled&&r.saved<5){toast('请先补齐并保存必需文案');return true;}r.enabled=!r.enabled;if(!storeLanguages())r.enabled=!r.enabled;renderLanguages();return true;}if(a.startsWith('language-default:')){const i=+a.split(':')[1];if(languageRows[i].enabled){const next=languageRows.map((r,j)=>({...r,default:j===i}));if(storeLanguages(next))languageRows=next;renderLanguages();}return true;}if(a.startsWith('language-delete:')){deleteLanguage(+a.split(':')[1]);return true;}if(a==='language-save'){saveLanguage();return true;}if(a==='category-translation-save'){const categories={...categoryTranslations,[translationTarget]:[...translationDraft]};const next=languageRows.map(row=>row.code===translationTarget?{...row,saved:translationDraft.filter(x=>x.trim()).length}:row);if(!storeLanguages(next,categories))return true;languageRows=next;Object.assign(categoryTranslations,categories);renderLanguageTab();toast('分类文案已保存到本地演示');return true;}if(a==='category-translation-cancel'){translationDraft=[...(categoryTranslations[translationTarget]||[])];renderLanguageTab();return true;}if(a==='category-translate-all'||a.startsWith('category-item-translate:')){const indexes=a==='category-translate-all'?[0,1,2,3,4]:[Number(a.split(':')[1])];for(const i of indexes){const input=root.querySelector('[data-category-translation-input="'+i+'"]');input.value=categoryTranslations[translationTarget]?.[i]||'已翻译';input.dispatchEvent(new Event('input',{bubbles:true}));}toast('已填入翻译演示结果，可修改后保存');return true;}if(a.startsWith('ad-toggle:')){const i=+a.split(':')[1];adRows[i].on=!adRows[i].on;renderAds();return true;}if(a==='choose-create-file'){content.querySelector('#admin-create-file')?.click();return true;}if(a==='create-next'){createNext();return true;}if(a==='save-create-draft'){saveTemplateDraft();return true;}if(a==='continue-draft'){continueTemplateDraft(b.dataset.templateDraft);return true;}if(a==='delete-draft'){if(window.confirm('确定删除这条本地草稿？')){if(saveDraftStorage(templateDrafts.filter(draft=>draft.id!==b.dataset.templateDraft)))renderCreate();}return true;}if(a==='confirm-create'){confirmTemplateCreation();return true;}if(a==='cancel-create'){cancelTemplateCreation();return true;}if(a==='continue-create'){root.querySelector('.admin-create-cancel-mask')?.remove();root.querySelector('[data-admin-action=cancel-create]')?.focus();return true;}if(a==='discard-create'){root.querySelector('.admin-create-cancel-mask')?.remove();activeTemplateDraftId=null;creatingTemplate=null;createFile=null;closeOverlays();go('templates');toast('已取消创建。');return true;}if(a==='translate-all'){fillTemplateTranslations();return true;}if(a==='translate-language'){const language=b.closest('td')?.querySelector('[data-save-template-lang]')?.dataset.saveTemplateLang;if(language)fillTemplateTranslations(language);return true;}if(a==='category-new'){categoryModal(-1,-1,false);return true;}if(a.startsWith('category-edit:')){categoryModal(+a.split(':')[1],-1,false);return true;}if(a.startsWith('category-child-new:')){categoryModal(+a.split(':')[1],-1,true);return true;}if(a.startsWith('category-child-edit:')){categoryModal(+a.split(':')[1],+a.split(':')[2],true);return true;}if(a==='category-save'){saveCategory();return true;}if(a==='category-delete'){deleteCategory();return true;}if(a==='category-translate'){const input=b.parentElement.querySelector('[data-category-translation]');input.value=input.dataset.categoryTranslation==='中文'?root.querySelector('[data-category-field=name]').value:'已翻译';return true;}if(a==='close-modal'){root.querySelectorAll('.admin-shade,.admin-modal').forEach(e=>e.remove());return true;}if(a.startsWith('category-expand:')){const group=b.closest('.admin-collapse-row').querySelector('.admin-category-body');group.hidden=!group.hidden;return true;}if(a.startsWith('category-view:')){const [,gi,ci]=a.split(':'),g=categoryGroups[+gi];if(ci===undefined){const all=g.children.every((c,i)=>categoryTemplateOpen.has(gi+':'+i));g.children.forEach((c,i)=>all?categoryTemplateOpen.delete(gi+':'+i):categoryTemplateOpen.add(gi+':'+i));}else{const k=gi+':'+ci;categoryTemplateOpen.has(k)?categoryTemplateOpen.delete(k):categoryTemplateOpen.add(k);}renderCategories();return true;}if(a==='category-query'){queryCategories();return true;}if(a==='category-reset'){categoryFilters={name:'',category:'',featured:'',status:'',output:''};categoryTemplateOpen.clear();renderCategories();return true;}return false;}
function handle(e){const nav=e.target.closest('[data-admin-go]');if(nav){go(nav.dataset.adminGo);return;}const b=e.target.closest('[data-admin-action]');if(!b)return;const a=b.dataset.adminAction;if(handleObservedAction(a,b))return;if(a.startsWith('preview:'))return preview(+a.split(':')[1]);if(a.startsWith('edit:'))return edit(+a.split(':')[1]);if(a.startsWith('toggle:')){const r=rows.find(x=>x.id===+a.split(':')[1]);if(!r.status&&!templateReady(r)){toast('请完成并保存英语、印地语的名称及其他非空中文字段翻译；中文修改后需重新确认译文，才能上架。');return;}const next={...r,status:!r.status};if(next.status)next.publishedAt=Date.now();if(saveTemplateRecord(next))drawRows();return;}if(a==='search'){for(const el of content.querySelectorAll('[data-filter]'))filters[el.dataset.filter]=el.value;page=1;renderTemplates();}else if(a==='reset'){filters={name:'',category:'',featured:'',status:'',output:''};page=1;renderTemplates();}else if(/^page-\d+$/.test(a)||a==='prev-page'||a==='next-page'){page=a==='prev-page'?page-1:a==='next-page'?page+1:Number(a.split('-')[1]);renderTemplates();}else if(a==='close-drawer'){if(root.dataset.templateCreateMode==='1')cancelTemplateCreation();else closeOverlays();}else if(a==='translation')translation();else if(a==='close-translation')root.querySelector('.admin-translation')?.remove();else if(a==='local-upload'||a==='reference-upload')chooseTemplateImage(b);else if(a==='local-delete')deleteTemplate();else if(a==='save-edit'){const r=rows.find(x=>x.id===+root.dataset.editId);const edited=collectTemplateForm(r);
 if(!edited.name.trim()){toast('请填写模板名称');return;}
 edited.status=false;if(!saveTemplateRecord(edited))return;if(window.VIP_FLAGS){window.VIP_FLAGS.setFlags('template',edited.id,{vip:Boolean(edited.vip),featured:Boolean(edited.featured)});}closeOverlays();renderTemplates();toast('已保存到本地演示，未修改线上数据');}else if(a==='add-reference'){const host=root.querySelector('.admin-reference-items'),i=host.children.length;host.insertAdjacentHTML('beforeend',referenceRow('',i));}else if(a==='remove-reference'){const host=root.querySelector('.admin-reference-items');if(host.children.length>1)host.lastElementChild.remove();}else if(a.startsWith('translate'))toast('本地演示未连接翻译服务，请手动填写');else if(a==='save-language')toast('本地演示：文案已记录');else if(a==='theme')root.classList.toggle('admin-dark');else if(a==='logout')toast('本地演示，不退出真实后台账号');else if(a.startsWith('expand-')){const group=a.replace('expand-',''),sub=root.querySelector(`[data-submenu="${group}"]`);if(sub)sub.hidden=!sub.hidden;}else if(a==='collapse'){collapsed=!collapsed;root.style.setProperty('--collapsed',collapsed?'1':'0');toast(collapsed?'侧栏折叠演示':'侧栏展开');}}
function updateEntryButtons(){for(const [action,selector]of [['remove-reference','.admin-reference-items']]){const button=root.querySelector('[data-admin-action="'+action+'"]'),list=root.querySelector(selector);if(button)button.disabled=!list||list.children.length<=1;}}
function confirmAction(title,message,action){
 root.querySelector('.admin-confirm-mask')?.remove();const previous=document.activeElement,mask=document.createElement('div');mask.className='admin-confirm-mask';mask.innerHTML=`<section class="admin-confirm-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p>${esc(message)}</p><footer>${btn('取消','confirm-cancel')}${btn('确认删除','confirm-accept','danger')}</footer></section>`;
 const close=()=>{mask.remove();if(previous?.isConnected)previous.focus();};mask.onclick=e=>{e.stopPropagation();if(e.target===mask||e.target.closest('[data-admin-action=confirm-cancel]'))close();else if(e.target.closest('[data-admin-action=confirm-accept]')){close();action();}};root.append(mask);mask.querySelector('button').focus();
}
function deleteTemplate(){const r=rows.find(x=>x.id===+root.dataset.editId);if(!r)return;confirmAction('删除模板','确认删除“'+r.name+'”？从可选列表移除，保留历史记录和素材文件。',()=>{if(!saveTemplateRecord({...r,deleted:true,status:false,appVisible:false}))return;closeOverlays();renderTemplates();toast('模板已删除');});}
function deleteCategory(){const {gi,ci,child}=categoryEditing,g=categoryGroups[gi],c=child?g?.children[ci]:g;if(!c)return;if(child?rows.some(r=>!r.deleted&&r.main===g.name&&r.sub===c.name):g.children.length||rows.some(r=>!r.deleted&&r.main===g.name)){toast(child?'该分类仍有关联模板，请先调整模板归属':'请先移除二级分类和关联模板');return;}confirmAction('删除分类','确认删除“'+c.name+'”？',()=>{if(child)g.children.splice(ci,1);else categoryGroups.splice(gi,1);categoryTemplateOpen.clear();closeOverlays();renderCategories();toast('分类已删除');});}
function deleteLanguage(index){const r=languageRows[index];if(!r)return;if(r.default){toast('默认语言不可删除');return;}confirmAction('删除语言','确认从本次演示删除“'+r.name+'”及其语言包、分类译文和状态文案？',()=>{const next=languageRows.filter(row=>row!==r);const categories={...categoryTranslations};const translations={...statusTranslations};delete categories[r.code];delete translations[r.code];if(!storeLanguages(next,categories,translations))return;languageRows=next;delete categoryTranslations[r.code];statusTranslations=translations;statusDrafts.delete(r.code);if(statusLanguage===r.code)statusLanguage='';if(translationTarget===r.code){translationTarget='';translationDraft=[];}renderLanguages();toast('语言已删除');});}
function choosePreviewReferences(){const panel=root.querySelector('.admin-drawer'),input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.multiple=true;input.hidden=true;panel.append(input);input.onchange=()=>{const files=[...(input.files||[])];input.remove();if(!files.length)return;if(files.some(file=>!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)){toast('请选择每张不超过10MB的PNG、JPG或WebP参考图');return;}const target=panel.querySelector('.admin-preview-upload');target.innerHTML='';for(const file of files){const image=document.createElement('img'),reader=new FileReader();image.alt=file.name;image.style.cssText='width:70px;height:70px;object-fit:cover;margin:4px';reader.onload=()=>{image.src=String(reader.result);};reader.readAsDataURL(file);target.append(image);}target.nextElementSibling.textContent='已选择 '+files.length+' 张参考图';toast('参考图已选择；生成预览仍需接入模型服务');};input.click();}
function chooseTemplateImage(button){
 const panel=button.closest('.admin-drawer'),input=document.createElement('input');
 input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;panel.append(input);
 input.oncancel=()=>input.remove();
 input.onchange=()=>{
  const file=input.files[0];input.remove();
  if(!file)return;
  if(!input.accept.split(',').includes(file.type)||file.size>10*1024*1024){toast('请选择不超过10MB的PNG、JPG或WebP图片');return;}
  const reader=new FileReader();
  reader.onload=()=>{
   if(!button.isConnected)return;
   const src=String(reader.result);
   if(button.dataset.adminAction==='reference-upload'){
    button.innerHTML='<img alt="" style="width:100%;height:100%;object-fit:cover">';
    button.firstElementChild.src=src;
    toast('参考图已选择，确认后保存');return;
   }
   root._editCover=src;
   const phone=panel.querySelector('.admin-phone-photo'),field=button.parentElement;
   if(!phone.querySelector('img'))phone.innerHTML='<img alt="模版封面" style="width:100%;height:100%;object-fit:cover">';
   if(!field.querySelector('img.admin-thumb'))field.insertAdjacentHTML('afterbegin','<img class="admin-thumb" alt="模版封面">');
   phone.querySelector('img').src=field.querySelector('img.admin-thumb').src=src;
   toast('封面已选择，确认修改后保存');
  };
  reader.onerror=()=>toast('图片读取失败，请重试');reader.readAsDataURL(file);
 };
 input.click();
}
function updateCategoryTranslationSummary(){const saved=categoryTranslations[translationTarget]||[],values=Array.from({length:5},(_,i)=>translationDraft[i]||''),changed=values.filter((v,i)=>v!==(saved[i]||'')).length;for(const [i,value]of values.entries()){const el=root.querySelector('[data-category-status="'+i+'"]');if(el)el.textContent=!value.trim()?'未翻译':value===(saved[i]||'')?'已保存':'未保存';}const summary=root.querySelector('[data-category-summary]');if(summary)summary.textContent='已保存 '+values.filter((v,i)=>v.trim()&&v===(saved[i]||'')).length+' 项　未保存 '+changed+'　未翻译 '+values.filter(v=>!v.trim()).length;}
function backendEscape(){
 const masks=[...root.querySelectorAll('.admin-create-cancel-mask,.admin-confirm-mask,.cr-modal-mask,.metrics-detail-mask,.an-modal-mask,.admin-translation,.admin-modal')].filter(node=>node.getClientRects().length),mask=masks.at(-1);
 if(!mask){if(root.dataset.templateCreateMode==='1'){cancelTemplateCreation();return true;}return false;}
 const close=mask.querySelector('[data-admin-action=continue-create],[data-admin-action=confirm-cancel],[data-cr=close],[aria-label="关闭数据明细"],[aria-label="关闭好友明细"],.mo-close,.an-close,[data-admin-action=close-translation],[data-admin-action=close-modal]');if(!close)return false;close.click();return true;
}
window.ADMIN_UI={mount,go,confirmAction,getTemplate(id){const record=rows.find(item=>String(item.id)===String(id));if(!record)return null;const row=templateWithVideo(record);return Object.freeze({id:String(row.id),name:row.name,title:row.name,cover:row.cover||'',output:row.output,vip:templateVip(row),featured:templateFeatured(row),state:row.deleted?'已删除':row.status?'已上架':'已下架',appVisible:!row.deleted&&Boolean(row.status)&&row.appVisible!==false&&row.visible!==false,publishedAt:typeof row.publishedAt==='number'&&Number.isFinite(row.publishedAt)&&row.publishedAt>0?row.publishedAt:null});},startWallpaperCreation(kind='wallpaper-image'){const next=()=>{createType=kind;createFile=null;go('create',true);};if(window.WALLPAPER_EDITOR?.guardExit(next))return;if(window.MEMBER_CONFIG?.guardExit(next))return;next();},get creationLanguages(){return languageRows.map(x=>({name:x.name,display:x.display,code:x.code,enabled:x.enabled}));},adEnabled:(name,audience)=>window.AD_CONFIG?window.AD_CONFIG.isEnabled(name,audience||(window.NEW_UI?.member.active&&window.__DEMO__?.state.logged?'member':'regular')):adRows.find(r=>r.name===name)?.on!==false,get screens(){return [...nativeScreens,...extraScreens,...Object.values(observed.menus||{}).flat().flatMap(x=>x.children||[x])];},get current(){return current;},get root(){return root;},toast,closeOverlays,handleEscape:backendEscape,openDrawer,edit,preview,help,btn,esc,register(screens,renderer){extraScreens.push(...screens);for(const s of screens)customRenderers[s.key]=(el)=>renderer(s.key,el);if(root)renderMenu();},setObserved(data){observed={...observed,...data};if(data.rows){rows=data.rows;mergeTemplateRecords();}if(root)go(current);},registerNative(key,title,renderer,group){customRenderers[key]=renderer;if(group){observed.menus??={};observed.menus[group]??=[];if(!observed.menus[group].some(x=>x.key===key))observed.menus[group].push({key,title});}if(root)renderMenu();}};
document.addEventListener('input',e=>{if(!root?.contains(e.target))return;if(e.target.matches('[data-template-translation-lang]')){const id=+root.dataset.editId,lang=e.target.dataset.templateTranslationLang;templateTranslationDraft[id][lang][+e.target.dataset.templateTranslationIndex]=e.target.value;updateTemplateTranslationStatus(id,lang);}if(e.target.matches('[data-edit="name"],[data-edit="desc"]'))e.target.nextElementSibling.textContent=e.target.value.length+'/'+e.target.maxLength;if(e.target.matches('[data-category-translation-input]')){const i=+e.target.dataset.categoryTranslationInput;translationDraft[i]=e.target.value;const saved=categoryTranslations[translationTarget]||[],changed=translationDraft.filter((x,j)=>x!==(saved[j]||'')).length;root.querySelector('[data-category-status="'+i+'"]').textContent=e.target.value===(saved[i]||'')?'已保存':'未保存';root.querySelector('[data-category-summary]').textContent='已保存 '+(5-changed)+' 项　未保存 '+changed+'　未翻译 '+translationDraft.filter(x=>!x.trim()).length;root.querySelector('[data-admin-action="category-translation-save"]').disabled=!changed;updateCategoryTranslationSummary();}});
document.addEventListener('change',async e=>{if(!root?.contains(e.target))return;if(root.dataset.templateCreateMode==='1'){if(e.target.matches('[data-edit=vip]'))templateVipDraft[createType]=e.target.checked;else if(e.target.matches('[data-edit=featured]'))templateFeaturedDraft[createType]=e.target.checked;}if(e.target.matches('[data-admin-page-size]')){pageSize=Number(e.target.value)||10;page=1;drawRows();}if(e.target.matches('[data-admin-page]')){page=Number(e.target.value)||1;drawRows();}if(e.target.matches('[data-category-target]')){translationTarget=e.target.value;translationDraft=[...(categoryTranslations[translationTarget]||['','','','',''])];renderLanguageTab();}if(e.target.matches('[name="admin-type"]')){const value=e.target.value;const next=()=>{createType=value;createStep=1;createFile=null;creatingTemplate=null;activeTemplateDraftId=null;renderCreate();};if(window.WALLPAPER_EDITOR?.guardExit(next)){for(const radio of content.querySelectorAll('[name="admin-type"]'))radio.checked=radio.value===createType;return;}next();}if(e.target.id==='admin-create-file'){const f=e.target.files[0];if(f){const kind=createType;
 const supported=/^image\/(jpeg|png|webp)$/;
 if(!supported.test(f.type)){toast('请选择 JPG、PNG 或 WebP 图片');return;}
 if(f.size>10*1024*1024){toast('素材大小超过限制');return;}const selected={name:f.name,size:f.size,type:f.type,uploading:true};createFile=selected;creatingTemplate=null;activeTemplateDraftId=null;renderCreate();try{const response=await fetch('/api/uploads',{method:'POST',headers:{'Content-Type':f.type||'application/octet-stream','X-File-Name':encodeURIComponent(f.name)},body:f});const data=await response.json();if(!response.ok)throw Error(data.error||'上传失败');if(createFile!==selected||createType!==kind)return;Object.assign(selected,{url:data.url,mimeType:data.mimeType,uploading:false});if(current==='create'){renderCreate();toast('素材已上传，可继续填写配置。');}}catch(error){if(createFile===selected){createFile=null;if(current==='create'){renderCreate();toast(error.message||'素材上传失败，请重试。');}}}}}if(e.target.matches('[data-translation-lang]')){const lang=e.target.dataset.translationLang;if(e.target.checked){if(!translationOrder.includes(lang))translationOrder.push(lang);}else translationOrder=translationOrder.filter(l=>l!==lang);const r=editingTemplate();renderTranslationTable(r);} });
})();
