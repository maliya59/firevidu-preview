(() => {
 'use strict';
 const storageKey = 'firevidu-video-files-v262';
 const videoTypes = {mp4:'video/mp4', mov:'video/quicktime'};
 const previewOnly = Boolean(window.SHARE_PREVIEW?.sessionOnly);
 // The production preview has a separate URL. There is no environment selector in the list.
 const productionView = !previewOnly && new URLSearchParams(location.search).get('environment') === 'production';
 const mediaUrls = new Map();
 const pendingMedia = new Map();
 let previewRecords;
 const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[character]));
 const mark = title => `<span class="video-change-dot" role="note" aria-label="本版修改：${esc(title)}" title="${esc(title)}"></span>`;
 const btn = (text, action, cls = '', attributes = '') => `<button type="button" class="admin-btn ${cls}" data-video-action="${action}" ${attributes}>${text}</button>`;
 const sampleFile = 'uploads/a95696585a05445db52584333ebf6ef9.mp4';
 const examples = [{key:'video-example', videoId:'DEMO-VIDEO-01', name:'视频模板示例', fileName:'视频模板示例.mp4', url:sampleFile, min:1, max:3, production:false}];
 function load() {
  if (previewOnly) return previewRecords || [...examples];
  try {
   const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
   if (Array.isArray(saved)) return saved;
  } catch {}
  return [...examples];
 }
 function save(asset) {
  const records = load();
  const index = records.findIndex(item => item.key === asset.key);
  if (index < 0) records.unshift(asset);
  else records[index] = asset;
  if (previewOnly) previewRecords = records;
  else localStorage.setItem(storageKey, JSON.stringify(records));
 }
 const range = asset => asset.min === asset.max ? `${asset.min} 张` : `${asset.min}–${asset.max} 张`;
 const get = key => load().find(item => item.key === key);
 const hasSource = asset => Boolean(asset?.fileName && (asset.mediaKey || asset.url));
 const inCatalog = asset => hasSource(asset) && (!productionView || asset.production);
 const catalog = () => load().filter(inCatalog);
 const available = key => inCatalog(get(key));
 function legacy(row, file, key) {
  const existing = get(key);
  if (hasSource(existing)) return existing;
  const entries = row.videoEntries?.length || row.entries?.length;
  const min = row.selectionMode === 'entry' && entries ? entries : Number(row.min) || 1;
  const max = row.selectionMode === 'entry' && entries ? entries : Number(row.max) || min;
  const rawUrl = file?.url || row.videoUrl || '';
  const url = /^(?:\.?\/?)(?:uploads|assets)\/[a-zA-Z0-9._-]+$/.test(rawUrl) ? rawUrl.replace(/^\//, '') : '';
  if (!url) return null;
  if (row.id === 989900002 && url === sampleFile) return get('video-example');
  const asset = {key, videoId:row.videoId || '', name:row.name || file?.name?.replace(/\.[^.]+$/, '') || '旧视频',
   fileName:file?.name || url.split('/').at(-1), url, min, max:Math.max(min,max), production:false};
  try { save(asset); } catch {}
  return asset;
 }
 function mediaRequest(mode, operation) {
  return new Promise((resolve, reject) => {
   const request = indexedDB.open('firevidu-video-media', 1);
   request.onupgradeneeded = () => request.result.createObjectStore('media');
   request.onerror = () => reject(request.error);
   request.onsuccess = () => {
    const db = request.result;
    const transaction = db.transaction('media', mode);
    const result = operation(transaction.objectStore('media'));
    transaction.oncomplete = () => { db.close(); resolve(result.result); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
   };
  });
 }
 function hydrate(container) {
  for (const video of container.querySelectorAll('video[data-video-media]')) {
   const key = video.dataset.videoMedia;
   if (mediaUrls.has(key)) { video.src = mediaUrls.get(key); continue; }
   if (!pendingMedia.has(key)) {
    pendingMedia.set(key, mediaRequest('readonly', store => store.get(key)).then(file => {
     if (file) mediaUrls.set(key, URL.createObjectURL(file));
     return mediaUrls.get(key);
    }).finally(() => pendingMedia.delete(key)));
   }
   pendingMedia.get(key).then(url => {
    if (url && video.isConnected) video.src = url;
   }).catch(() => {});
  }
 }
 function media(asset) {
  return asset?.mediaKey ? `<video controls muted playsinline preload="metadata" data-video-media="${esc(asset.mediaKey)}" aria-label="视频预览"></video>`
   : asset?.url ? `<video controls muted playsinline preload="metadata" src="${esc(asset.url)}" aria-label="视频预览"></video>` : '';
 }
 // Cache small stills by the media itself, so renaming keeps a cover and replacing a file invalidates it.
 const covers = new Map();
 async function extractCover(asset) {
  let url = asset.mediaKey ? mediaUrls.get(asset.mediaKey) : asset.url;
  let temporary;
  if (!url && asset.mediaKey && !previewOnly) {
   const file = await mediaRequest('readonly', store => store.get(asset.mediaKey));
   if (file) url = temporary = URL.createObjectURL(file);
  }
  if (!url) return '';
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  let timer;
  try {
   const ready = await new Promise(resolve => {
    timer = setTimeout(() => resolve(false), 8000);
    video.onerror = () => resolve(false);
    video.onloadedmetadata = () => {
     if (!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration)) return resolve(false);
     // Skip the black lead-in often found at the very start of a clip.
     video.currentTime = Math.min(0.3, video.duration / 2);
    };
    video.onseeked = () => resolve(true);
    video.src = url;
   });
   if (!ready) return '';
   const canvas = document.createElement('canvas');
   const scale = Math.min(1, 176 / Math.max(video.videoWidth, video.videoHeight));
   canvas.width = Math.max(1,Math.round(video.videoWidth * scale));
   canvas.height = Math.max(1,Math.round(video.videoHeight * scale));
   canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
   return canvas.toDataURL('image/jpeg',0.86);
  } finally {
   clearTimeout(timer);
   video.onloadedmetadata = video.onseeked = video.onerror = null;
   video.removeAttribute('src');
   video.load();
   if (temporary) URL.revokeObjectURL(temporary);
  }
 }
 function showCovers(body, rows) {
  const slots = [...body.querySelectorAll('.video-option-cover')];
  let next = 0;
  async function worker() {
   while (next < slots.length) {
    const i = next++, slot = slots[i];
    if (!slot.isConnected) return;
    const {asset} = rows[i];
    const source = asset.mediaKey || asset.url;
    if (!source) continue;
    if (!covers.has(source)) {
     if (covers.size >= 150) covers.delete(covers.keys().next().value);
     covers.set(source, extractCover(asset).catch(() => ''));
    }
    const cover = await covers.get(source);
    if (!cover) covers.delete(source);
    if (!slot.isConnected) return;
    if (cover) {
     const image = new Image();
     image.alt = asset.name + '的视频封面';
     image.src = cover;
     slot.replaceChildren(image);
    } else {
     slot.textContent = asset.fileName.split('.').pop().toUpperCase();
     slot.title = '浏览器无法提取该视频的封面';
    }
   }
  }
  for (let i=0; i<3; i++) worker();
 }
 function openForm(key) {
  const editing = Boolean(key);
  const asset = editing ? get(key) : {name:'', videoId:'', fileName:'', min:1, max:9, production:false};
  if (!asset) return;
  const api = window.ADMIN_UI;
  api.openDrawer(editing ? '编辑视频文件' : '新增视频文件', `<form class="video-file-form">
   <label class="video-input-label">视频文件
    <input name="file" type="file" accept=".mp4,.mov,video/mp4,video/quicktime">
   </label>
   <div class="video-current-file">${media(asset)}<span>${esc(asset.fileName || '支持 MP4、MOV')}</span></div>
   <label class="video-input-label">视频名称<input name="name" value="${esc(asset.name)}" required></label>
   <label class="video-input-label">视频 ID<input name="videoId" value="${esc(asset.videoId)}" required></label>
   <div class="video-range-inputs">
    <label class="video-input-label">最少选择张数<input name="min" type="number" min="1" step="1" value="${asset.min}" required></label>
    <label class="video-input-label">最多选择张数<input name="max" type="number" min="1" step="1" value="${asset.max}" required></label>
   </div>
  </form>`,btn('取消','close')+btn('保存','save','blue'));
  const drawer = api.root.querySelector('.admin-drawer');
  const form = drawer.querySelector('form');
  const saveButton = drawer.querySelector('[data-video-action=save]');
  async function submit(event) {
   event.preventDefault();
   if (saveButton.disabled || !form.reportValidity()) return;
   const fields = form.elements;
   const name = fields.name.value.trim(), videoId = fields.videoId.value.trim();
   const min = fields.min.valueAsNumber, max = fields.max.valueAsNumber;
   const upload = fields.file.files[0];
   if (!name || !videoId) { api.toast('请填写视频名称和视频 ID'); return; }
   if (load().some(item => item.key !== key && item.videoId === videoId)) { api.toast('视频 ID 已存在，请换一个'); return; }
   if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || max < min) { api.toast('最少张数至少为 1，最多张数不能小于最少张数'); return; }
   if (!upload && !asset.fileName) { api.toast('请选择视频文件'); return; }
   const extension = upload?.name.split('.').at(-1).toLowerCase();
   if (upload && (!upload.size || !Object.hasOwn(videoTypes, extension))) { api.toast('请选择有效的 MP4 或 MOV 文件'); return; }
   saveButton.disabled = true;
   try {
    const next = {...asset, key:key || crypto.randomUUID(), name, videoId, min, max};
    if (upload) {
     next.mediaKey = crypto.randomUUID();
     next.fileName = upload.name;
     next.url = '';
     const file = new Blob([upload], {type:videoTypes[extension]});
     if (previewOnly) mediaUrls.set(next.mediaKey, URL.createObjectURL(file));
     else await mediaRequest('readwrite', store => store.put(file, next.mediaKey));
    }
    if (!drawer.isConnected) return;
    if (load().some(item => item.key !== key && item.videoId === videoId)) { api.toast('视频 ID 已存在，请换一个'); return; }
    if (editing) next.production = Boolean(get(key)?.production);
    save(next);
    api.closeOverlays();
    api.go('video-files');
    window.dispatchEvent(new CustomEvent('template-catalog-change'));
    api.toast('视频文件已保存');
   } catch {
    api.toast('视频文件保存失败，请检查浏览器存储空间后重试');
   } finally { saveButton.disabled = false; }
  }
  form.onsubmit = submit;
  saveButton.addEventListener('click', submit);
  drawer.querySelector('[data-video-action=close]').onclick = api.closeOverlays;
  hydrate(drawer);
 }
 function openPackage() {
  const api = window.ADMIN_UI;
  api.openDrawer('上传资源包', `<div class="video-package-drop admin-create-drop" data-video-package-drop>
   <span class="cloud">☁</span><strong>将文件拖到这里，或点击选择文件</strong>
   ${btn('选择文件','package-select','blue')}<span data-video-package-name></span>
  </div><input type="file" data-video-package-input hidden>`,btn('取消','close')+btn('确认上传','package-submit','blue','disabled'));
  const drawer = api.root.querySelector('.admin-drawer');
  const input = drawer.querySelector('[data-video-package-input]');
  const drop = drawer.querySelector('[data-video-package-drop]');
  const submit = drawer.querySelector('[data-video-action=package-submit]');
  let selected = null;
  function select(file) {
   if (!file) return;
   selected = file;
   drawer.querySelector('[data-video-package-name]').textContent = file.name;
   submit.disabled = false;
  }
  input.onchange = () => select(input.files[0]);
  drop.onclick = () => input.click();
  drop.ondragover = event => event.preventDefault();
  drop.ondrop = event => {
   event.preventDefault();
   if (event.dataTransfer.files.length !== 1) { api.toast('请一次选择一个资源包'); return; }
   select(event.dataTransfer.files[0]);
  };
  submit.onclick = () => {
   if (!selected) return;
   api.closeOverlays();
   api.toast('已确认上传资源包（原型演示）');
  };
  drawer.querySelector('[data-video-action=close]').onclick = api.closeOverlays;
 }
 function syncSwitch(asset) {
  const blocked = !asset.production && (!asset.fileName || !asset.videoId);
  return `<label class="video-switch" ${blocked ? 'title="请先编辑并补齐视频文件和视频 ID"' : ''}>
   <input role="switch" class="admin-resource-switch" type="checkbox" data-video-sync="${esc(asset.key)}"
    aria-label="同步到生产环境 ${esc(asset.name)} ${esc(asset.videoId)}" ${asset.production ? 'checked' : ''} ${blocked ? 'disabled' : ''}>
   <span>${asset.production ? '已同步' : '未同步'}</span>
  </label>`;
 }
 function updateSync(input) {
  const asset = get(input.dataset.videoSync);
  if (!asset || (input.checked && (!asset.fileName || !asset.videoId))) {
   input.checked = Boolean(asset?.production);
   window.ADMIN_UI.toast('请先补齐视频文件和视频 ID');
   return;
  }
  try {
   save({...asset, production:input.checked});
   input.nextElementSibling.textContent = input.checked ? '已同步' : '未同步';
  } catch {
   input.checked = Boolean(asset.production);
   window.ADMIN_UI.toast('同步状态保存失败，请重试');
  }
 }
 function renderList(container, occupied) {
  const items = catalog();
  container.onclick = event => {
   if (productionView) return;
   const button = event.target.closest('[data-video-action]');
   if (!button) return;
   const action = button.dataset.videoAction;
   if (action === 'package') openPackage();
   if (action === 'new') openForm();
   if (action === 'edit') openForm(button.dataset.videoKey);
  };
  container.innerHTML = `<div class="video-page-heading"><h2>视频文件</h2></div>
   ${productionView ? '' : `<div class="video-toolbar video-marked">${mark('上传资源包和新增视频文件')}${btn('上传资源包','package')}${btn('新增视频文件','new','blue')}</div>`}
   <table class="admin-table video-files-table" aria-label="视频文件列表">
    <colgroup><col><col><col style="width:22%"><col style="width:12%"><col style="width:13%">${productionView ? '' : '<col style="width:154px"><col style="width:80px">'}</colgroup>
    <thead><tr><th>视频名称</th><th>视频 ID</th><th>视频文件</th><th>用户上传图片</th><th>模板使用状态</th>${productionView ? '' : `<th class="video-marked">同步到生产环境${mark('在列表直接切换同步状态')}</th><th>操作</th>`}</tr></thead>
    <tbody>${items.length ? items.map(asset => `<tr><td>${esc(asset.name)}</td><td>${esc(asset.videoId) || '—'}</td>
     <td><div class="video-list-preview"><span>${esc(asset.fileName)}</span></div></td>
     <td>${range(asset)}</td><td>${occupied(asset.key) ? '已使用' : '未使用'}</td>
     ${productionView ? '' : `<td>${syncSwitch(asset)}</td><td>${btn('编辑','edit','link',`data-video-key="${esc(asset.key)}" aria-label="编辑 ${esc(asset.name)}"`)}</td>`}</tr>`).join('') : `<tr><td colspan="${productionView ? 5 : 7}">暂无视频文件</td></tr>`}</tbody>
   </table>`;
  const table = container.querySelector('.video-files-table');
  table.onchange = event => {
   if (event.target.matches('[data-video-sync]')) updateSync(event.target);
  };
  // Load video data only as the rows approach the visible part of the table.
  const previews = new IntersectionObserver(entries => {
   for (const {target,isIntersecting} of entries) {
    if (!isIntersecting || !target.isConnected) continue;
    previews.unobserve(target);
    const asset = items[target.closest('tr').sectionRowIndex];
    target.insertAdjacentHTML('afterbegin',media(asset));
    hydrate(target);
   }
  }, {rootMargin:'160px'});
  table.querySelectorAll('.video-list-preview').forEach(node => previews.observe(node));
 }
 function picker(panel, selected, occupied, onSelect) {
  const pageSize = 10;
  const items = catalog().map(asset => ({
   asset, reason:occupied(asset.key) ? '已使用' : '',
   search:`${asset.name} ${asset.videoId}`.toLowerCase()
  })).sort((a,b) => Boolean(a.reason) - Boolean(b.reason));
  const index = items.findIndex(item => item.asset.key === selected && !item.reason);
  let choice = items[index]?.asset;
  let page = index < 0 ? 1 : Math.floor(index / pageSize) + 1;
  panel.innerHTML = `${mark('查看视频封面，按可用状态、名称或 ID 筛选')}
   <div class="video-picker-heading"><h3>选择视频文件</h3>
    <label class="video-availability">可用状态
     <select aria-label="可用状态">
      <option value="">全部</option>
      <option value="available">可用</option>
      <option value="used">已使用</option>
     </select>
    </label>
    <label class="video-search">
     <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>
     <input type="search" aria-label="搜索视频名称或 ID" placeholder="搜索视频名称或 ID" autocomplete="off">
    </label>
   </div>
   <table class="admin-table video-options" aria-label="选择视频文件">
    <colgroup><col style="width:32%"><col style="width:18%"><col><col style="width:16%"><col style="width:13%"></colgroup>
    <thead><tr><th>视频封面与名称</th><th>视频 ID</th><th>视频文件</th><th>用户上传图片</th><th>使用状态</th></tr></thead>
    <tbody></tbody>
   </table>
   <div class="video-results"><span role="status"></span><div class="admin-pagination"></div></div>
   <div class="video-picker-preview"></div>`;
  const search = panel.querySelector('input[type=search]');
  const availability = panel.querySelector('.video-availability select');
  const body = panel.querySelector('tbody');
  const pager = panel.querySelector('.admin-pagination');
  const summary = panel.querySelector('[role=status]');
  const preview = panel.querySelector('.video-picker-preview');
  function renderPreview() {
   preview.innerHTML = choice ? `${media(choice)}<div>已选 <strong>${esc(choice.name)}</strong><br>${esc(choice.videoId)} · ${range(choice)}</div>` : '';
   hydrate(preview);
  }
  function renderPage() {
   const query = search.value.trim().toLowerCase();
   const status = availability.value;
   const results = items.filter(item => (!status || status === (item.reason ? 'used' : 'available'))
    && item.search.includes(query));
   const emptyText = !items.length ? (productionView ? '暂无已同步视频' : '暂无视频，请先到「视频文件」新增')
    : query ? '未找到匹配的视频，请调整搜索或筛选条件'
    : status === 'used' ? '暂无已使用的视频' : '暂无可用视频';
   const total = results.length;
   const pages = Math.max(1, Math.ceil(total / pageSize));
   page = Math.max(1,Math.min(page,pages));
   const start = (page - 1) * pageSize;
   const pageItems = results.slice(start,start + pageSize);
   body.innerHTML = pageItems.map(({asset,reason}) => `
    <tr class="${reason ? 'unavailable' : ''}">
     <td><label><input type="radio" name="video-choice" data-video-template-pick value="${esc(asset.key)}"
       aria-label="${esc(asset.name)} ${esc(asset.videoId)}" ${reason ? 'disabled' : ''} ${choice?.key === asset.key ? 'checked' : ''}>
       <span class="video-option-cover">加载中</span><span>${esc(asset.name)}</span></label></td>
     <td>${esc(asset.videoId) || '—'}</td><td>${esc(asset.fileName)}</td><td>${range(asset)}</td>
     <td>${reason || '可用'}</td>
    </tr>`).join('') || `<tr><td colspan="5">${emptyText}</td></tr>`;
   showCovers(body, pageItems);
   summary.textContent = `共 ${total} 条`;
   const turn = (target, text, label) => `<button type="button" data-video-page="${target}" aria-label="${label}"
    ${target === page ? 'aria-current="page" class="active"' : ''} ${target < 1 || target > pages ? 'disabled' : ''}>${text}</button>`;
   const numbers = [];
   for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n-page) <= 2) numbers.push(turn(n,n,`第 ${n} 页`));
    else if (n === page - 3 || n === page + 3) numbers.push('<span>…</span>');
   }
   pager.innerHTML = pages > 1 ? turn(page-1,'‹','上一页') + numbers.join('') + turn(page+1,'›','下一页') : '';
  }
  search.oninput = availability.onchange = () => { page = 1; renderPage(); };
  pager.onclick = event => {
   const button = event.target.closest('button[data-video-page]');
   if (!button || button.disabled) return;
   page = Number(button.dataset.videoPage);
   renderPage();
  };
  body.onclick = event => {
   if (event.target.closest('label,input')) return;
   event.target.closest('tr')?.querySelector('input:enabled')?.click();
  };
  body.onchange = event => {
   if (!event.target.matches('[data-video-template-pick]:enabled')) return;
   const item = items.find(item => item.asset.key === event.target.value);
   if (!item || item.reason || occupied(item.asset.key)) return;
   choice = item.asset;
   onSelect(choice);
   renderPreview();
  };
  renderPage();
  renderPreview();
 }
 window.VIDEO_FILES = {get, available, legacy, mark, range, media, hydrate, renderList, picker};
})();
