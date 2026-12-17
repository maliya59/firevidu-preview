(() => {
 'use strict';
 const storageKey = 'firevidu-video-files-v262';
 const videoTypes = {mp4:'video/mp4', mov:'video/quicktime'};
 const previewOnly = Boolean(window.SHARE_PREVIEW?.sessionOnly);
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
 function legacy(row, file, key) {
  const existing = get(key);
  if (existing) return existing;
  const entries = row.videoEntries?.length || row.entries?.length;
  const min = row.selectionMode === 'entry' && entries ? entries : Number(row.min) || 1;
  const max = row.selectionMode === 'entry' && entries ? entries : Number(row.max) || min;
  const rawUrl = file?.url || row.videoUrl || '';
  const url = /^(?:\.?\/?)(?:uploads|assets)\/[a-zA-Z0-9._-]+$/.test(rawUrl) ? rawUrl.replace(/^\//, '') : '';
  if (row.id === 989900002 && url === sampleFile) return get('video-example');
  const asset = {key, videoId:row.videoId || '', name:row.name || file?.name?.replace(/\.[^.]+$/, '') || '旧视频',
   fileName:url ? (file?.name || url.split('/').at(-1)) : '', url, min, max:Math.max(min,max), production:false};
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
   <label class="video-switch video-marked">${mark('同步到生产环境')}<input role="switch" class="admin-resource-switch" name="production" type="checkbox" ${asset.production ? 'checked' : ''}>同步到生产环境</label>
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
   const production = fields.production.checked;
   const upload = fields.file.files[0];
   if (!name || !videoId) { api.toast('请填写视频名称和视频 ID'); return; }
   if (load().some(item => item.key !== key && item.videoId === videoId)) { api.toast('视频 ID 已存在，请换一个'); return; }
   if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || max < min) { api.toast('最少张数至少为 1，最多张数不能小于最少张数'); return; }
   if (!upload && !asset.fileName) { api.toast('请选择视频文件'); return; }
   const extension = upload?.name.split('.').at(-1).toLowerCase();
   if (upload && (!upload.size || !Object.hasOwn(videoTypes, extension))) { api.toast('请选择有效的 MP4 或 MOV 文件'); return; }
   saveButton.disabled = true;
   try {
    const next = {...asset, key:key || crypto.randomUUID(), name, videoId, min, max, production};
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
 let production = false;
 function renderList(container, occupied) {
  const items = load().filter(asset => !production || asset.production);
  container.onclick = event => {
   const button = event.target.closest('[data-video-action]');
   if (!button) return;
   const action = button.dataset.videoAction;
   if (action === 'package') openPackage();
   if (action === 'new') openForm();
   if (action === 'edit') openForm(button.dataset.videoKey);
   if (action === 'testing' || action === 'production') {
    production = action === 'production';
    renderList(container, occupied);
   }
  };
  container.innerHTML = `<div class="video-page-heading"><h2>视频文件</h2>
   <div class="video-environments workspace-switch" role="group" aria-label="环境演示">
    ${btn('测试环境','testing','',`aria-pressed="${!production}"`)}${btn('生产环境','production','',`aria-pressed="${production}"`)}
   </div></div>
   ${production ? '' : `<div class="video-toolbar video-marked">${mark('上传资源包和新增视频文件')}${btn('上传资源包','package')}${btn('新增视频文件','new','blue')}</div>`}
   <table class="admin-table video-files-table" aria-label="视频文件列表">
    <thead><tr><th>视频名称</th><th>视频 ID</th><th>视频文件</th><th>用户上传图片</th><th>模板使用状态</th>${production ? '' : '<th>生产环境</th><th>操作</th>'}</tr></thead>
    <tbody>${items.length ? items.map(asset => `<tr><td>${esc(asset.name)}</td><td>${esc(asset.videoId)}</td>
     <td><div class="video-list-preview">${media(asset)}<span>${esc(asset.fileName || '原视频未保存')}</span></div></td>
     <td>${range(asset)}</td><td>${occupied(asset.key) ? '已使用' : '未使用'}</td>
     ${production ? '' : `<td>${asset.production ? '已同步' : '未同步'}</td><td>${btn('编辑','edit','link',`data-video-key="${esc(asset.key)}" aria-label="编辑 ${esc(asset.name)}"`)}</td>`}</tr>`).join('') : `<tr><td colspan="${production ? 5 : 7}">暂无视频文件</td></tr>`}</tbody>
   </table>${production ? '<p class="admin-muted">生产环境列表演示</p>' : ''}`;
  hydrate(container);
 }
 function picker(selected, occupied) {
  const items = load();
  return `<section class="video-picker video-marked">${mark('从视频文件列表选择')}
   <h3>选择视频文件</h3>
   <label class="video-input-label"><select aria-label="选择视频文件" data-video-template-pick>
    <option value="">请选择视频文件</option>
    ${items.map(asset => {
     const used = occupied(asset.key);
     return `<option value="${esc(asset.key)}" ${asset.key === selected ? 'selected' : ''} ${used || !asset.fileName ? 'disabled' : ''}>${esc(asset.name)}（${esc(asset.videoId)}） · ${range(asset)}${used ? ' · 已使用' : !asset.fileName ? ' · 缺少视频文件' : ''}</option>`;
    }).join('')}
   </select></label>
   ${!items.some(asset => asset.fileName && !occupied(asset.key)) ? '<p class="admin-muted">没有可选视频，请先到「视频文件」新增。</p>' : ''}
   ${get(selected)?.fileName ? `<div class="video-picker-preview">${media(get(selected))}<span>${esc(get(selected).fileName)}</span></div>` : ''}
  </section>`;
 }
 window.VIDEO_FILES = {get, legacy, mark, range, media, hydrate, renderList, picker};
})();
