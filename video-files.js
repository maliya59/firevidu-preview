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
 const examples = [
  {key:'video-spring', videoId:'VIDEO-1024', name:'春日片段', fileName:'春日片段.mp4', url:'uploads/c421bceb488c4aab8f6bc81b24155f7d.mp4', min:2, max:5, production:false},
  {key:'video-example', videoId:'DEMO-VIDEO-01', name:'视频模板示例', fileName:'视频模板示例.mp4', url:sampleFile, min:1, max:3, production:false}
 ];
 function storeRecords(records) {
  if (previewOnly) previewRecords = records;
  else localStorage.setItem(storageKey, JSON.stringify(records));
 }
 function usesVideoId(record, id) {
  return record.videoId === id || record.liveVideo?.videoId === id || record.pendingVideo?.videoId === id;
 }
 function load() {
  let records = previewRecords;
  if (!previewOnly) {
   try { records = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  }
  if (!Array.isArray(records)) return [...examples];
  // Give the original one-video demo a second selectable row, never replace user files.
  if (records.some(item => item.key === 'video-example' && item.url === sampleFile)
    && records.every(item => item.key === 'video-example' || !hasSource(item))
    && !records.some(item => item.key === examples[0].key || usesVideoId(item,examples[0].videoId))) {
   records = [examples[0], ...records];
  }
  const now = Date.now();
  if (!records.some(item => item.syncDueAt && item.syncDueAt <= now)) return records;
  const completed = records.map(asset => {
   if (!asset.syncDueAt || asset.syncDueAt > now) return asset;
   const {syncDueAt, pendingVideo, ...rest} = asset;
   return {...rest, production:true, syncedAt:syncDueAt, liveVideo:pendingVideo};
  });
  try { storeRecords(completed); } catch { window.ADMIN_UI?.toast('同步状态保存失败，请重试'); }
  return completed;
 }
 function save(asset) {
  const records = load();
  const index = records.findIndex(item => item.key === asset.key);
  if (index < 0) records.unshift(asset);
  else {
   // Editing the test copy must not overwrite the last successful or in-flight sync.
   const current = records[index];
   records[index] = {...asset, production:current.production, syncedAt:current.syncedAt,
    syncDueAt:current.syncDueAt, pendingVideo:current.pendingVideo,
    liveVideo:current.liveVideo || (current.production ? videoSnapshot(current) : undefined)};
  }
  storeRecords(records);
 }
 function videoSnapshot({key, name, videoId, min, max, fileName, mediaKey, url, attachment}) {
  return {key, name, videoId, min, max, fileName, mediaKey, url, attachment};
 }
 const visibleVersion = asset => productionView && asset?.liveVideo ? {...asset.liveVideo, production:true} : asset;
 const range = asset => asset.min === asset.max ? `${asset.min} 张` : `${asset.min}–${asset.max} 张`;
 const get = key => visibleVersion(load().find(item => item.key === key && !item.deleted));
 const hasSource = asset => Boolean(asset?.fileName && (asset.mediaKey || asset.url));
 const inCatalog = asset => hasSource(asset) && (!productionView || asset.production);
 const catalog = () => load().filter(inCatalog).map(visibleVersion);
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
    <span class="video-file-select">
     <span>${asset.fileName ? '修改文件' : '选择文件'}</span>
     <span data-video-filename>${esc(asset.fileName || '未选择任何文件')}</span>
     <input name="file" type="file" aria-label="视频文件" accept=".mp4,.mov,video/mp4,video/quicktime">
    </span>
   </label>
   <div class="video-current-file">${media(asset)}<span>${esc(asset.fileName || '支持 MP4、MOV')}</span></div>
   <label class="video-input-label">视频名称<input name="name" value="${esc(asset.name)}" required></label>
   <label class="video-input-label">视频 ID<input name="videoId" value="${esc(asset.videoId)}" required></label>
   <div class="video-range-inputs">
    <label class="video-input-label">最少选择张数<input name="min" type="number" min="1" step="1" value="${asset.min}" required></label>
    <label class="video-input-label">最多选择张数<input name="max" type="number" min="1" step="1" value="${asset.max}" required></label>
   </div>
   <div class="video-input-label">
    <span class="video-attachment-title video-marked">上传资源包${mark('保存后可在视频列表下载该资源包')}</span>
    <div class="video-attachment">
     <input type="file" name="attachment" aria-label="资源包" hidden>
     <button type="button" class="video-attachment-box" aria-label="选择资源包"></button>
     <span class="video-attachment-name" aria-live="polite"></span>
     ${btn('移除','remove-attachment','link','hidden')}
    </div>
   </div>
  </form>`,btn('取消','close')+btn('保存','save','blue'));
  const drawer = api.root.querySelector('.admin-drawer');
  const form = drawer.querySelector('form');
  const saveButton = drawer.querySelector('[data-video-action=save]');
  const videoInput = form.elements.file;
  videoInput.onchange = () => {
   form.querySelector('[data-video-filename]').textContent = videoInput.files[0]?.name || asset.fileName || '未选择任何文件';
  };
  const attachmentInput = form.elements.attachment;
  const box = form.querySelector('.video-attachment-box');
  const remove = form.querySelector('[data-video-action=remove-attachment]');
  const attachmentName = form.querySelector('.video-attachment-name');
  let attachment = asset.attachment || null;
  function showAttachment(file) {
   attachment = file;
   attachmentName.textContent = file?.name || '';
   remove.hidden = !file;
   box.title = file ? '替换资源包' : '选择资源包';
   box.setAttribute('aria-label', box.title);
   box.classList.toggle('has-file', Boolean(file));
   box.innerHTML = file
    ? '<svg width="28" height="32" viewBox="0 0 28 32" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 2h12l8 8v20H4ZM16 2v8h8M9 16h10M9 21h8"/></svg>'
    : '<span aria-hidden="true">＋</span>';
  }
  showAttachment(attachment);
  box.onclick = () => attachmentInput.click();
  attachmentInput.onchange = () => {
   if (attachmentInput.files[0]) showAttachment(attachmentInput.files[0]);
  };
  box.ondragover = event => event.preventDefault();
  box.ondrop = event => {
   event.preventDefault();
   const {files, items} = event.dataTransfer;
   if (files.length !== 1 || items[0]?.webkitGetAsEntry?.()?.isDirectory) {
    api.toast('请选择一个资源包');
    return;
   }
   attachmentInput.value = '';
   showAttachment(files[0]);
  };
  remove.onclick = () => {
   attachmentInput.value = '';
   showAttachment(null);
  };
  async function submit(event) {
   event.preventDefault();
   if (saveButton.disabled || !form.reportValidity()) return;
   const fields = form.elements;
   const name = fields.name.value.trim(), videoId = fields.videoId.value.trim();
   const min = fields.min.valueAsNumber, max = fields.max.valueAsNumber;
   const upload = fields.file.files[0];
   const duplicateId = () => load().some(item => item.key !== key && usesVideoId(item,videoId));
   if (!name || !videoId) { api.toast('请填写视频名称和视频 ID'); return; }
   if (duplicateId()) { api.toast('视频 ID 已存在，请换一个'); return; }
   if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || max < min) { api.toast('最少张数至少为 1，最多张数不能小于最少张数'); return; }
   if (!upload && !asset.fileName) { api.toast('请选择视频文件'); return; }
   const extension = upload?.name.split('.').at(-1).toLowerCase();
   if (upload && (!upload.size || !Object.hasOwn(videoTypes, extension))) { api.toast('请选择有效的 MP4 或 MOV 文件'); return; }
   saveButton.disabled = true;
   try {
    const next = {...asset, key:key || crypto.randomUUID(), name, videoId, min, max, attachment};
    if (attachment instanceof File && !previewOnly) {
     const resource = attachment;
     const mediaKey = crypto.randomUUID();
     next.attachment = {name:resource.name, size:resource.size, type:resource.type, mediaKey};
     await mediaRequest('readwrite', store => store.put(resource, mediaKey));
    }
    if (upload) {
     next.mediaKey = crypto.randomUUID();
     next.fileName = upload.name;
     next.url = '';
     const file = new Blob([upload], {type:videoTypes[extension]});
     if (previewOnly) mediaUrls.set(next.mediaKey, URL.createObjectURL(file));
     else await mediaRequest('readwrite', store => store.put(file, next.mediaKey));
    }
    if (!drawer.isConnected) return;
    if (editing && !get(key)) { api.closeOverlays(); api.toast('该视频已删除'); return; }
    if (duplicateId()) { api.toast('视频 ID 已存在，请换一个'); return; }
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
 function openConfigUpload() {
  const api = window.ADMIN_UI;
  api.openDrawer('上传配置文件', `<div class="video-package-drop admin-create-drop" data-video-package-drop>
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
   if (event.dataTransfer.files.length !== 1) { api.toast('请一次选择一个配置文件'); return; }
   select(event.dataTransfer.files[0]);
  };
  submit.onclick = () => {
   if (!selected) return;
   api.closeOverlays();
   api.toast('已确认上传配置文件（原型演示）');
  };
  drawer.querySelector('[data-video-action=close]').onclick = api.closeOverlays;
 }
 async function downloadResource(key) {
  const pack = get(key)?.attachment;
  const api = window.ADMIN_UI;
  if (!pack) { api.toast('该视频未上传资源包'); return; }
  try {
   const file = pack instanceof Blob ? pack : await mediaRequest('readonly', store => store.get(pack.mediaKey));
   if (!(file instanceof Blob)) { api.toast('未找到资源包，请重新上传'); return; }
   const link = document.createElement('a');
   link.href = URL.createObjectURL(file);
   link.download = pack.name;
   document.body.append(link);
   link.click();
   link.remove();
   setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch { api.toast('资源包下载失败，请重试'); }
 }
 // The test copy and the last successful sync can point to different files.
 function releaseFiles(asset, remaining) {
  const versions = item => [item, item.liveVideo, item.pendingVideo].filter(Boolean);
  const keys = item => versions(item).flatMap(copy => [copy.mediaKey, copy.attachment?.mediaKey]).filter(Boolean);
  const unused = new Set(keys(asset));
  for (const item of remaining) for (const key of keys(item)) unused.delete(key);
  for (const key of unused) {
   if (mediaUrls.has(key)) URL.revokeObjectURL(mediaUrls.get(key));
   mediaUrls.delete(key);
   covers.delete(key);
  }
  if (!previewOnly && unused.size) {
   mediaRequest('readwrite', store => {
    let request;
    for (const key of unused) request = store.delete(key);
    return request;
   }).catch(() => window.ADMIN_UI.toast('视频已删除，本地文件清理失败'));
  }
 }
 function deleteVideo(key, occupied) {
  const api = window.ADMIN_UI;
  const blocked = () => {
   if (!occupied(key)) return false;
   api.toast('该视频正被模板或草稿使用，请先解除关联再删除');
   return true;
  };
  const asset = get(key);
  if (!asset || blocked()) return;
  const both = asset.production || asset.syncDueAt;
  const message = both
   ? `确认从测试环境和生产环境同时删除「${asset.name}」及其资源包？此操作无法撤销。`
   : `确认删除「${asset.name}」及其资源包？此操作无法撤销。`;
  api.confirmAction('删除视频文件',message,() => {
   const records = load();
   const current = records.find(item => item.key === key && !item.deleted);
   if (!current) { api.toast('该视频已删除'); return; }
   if (blocked()) return;
   if (current.name !== asset.name || current.videoId !== asset.videoId || (!both && (current.production || current.syncDueAt))) {
    api.toast('视频信息已变化，请重新确认删除'); return;
   }
   const remaining = records.filter(item => item.key !== key);
   // Prevent the old one-row demo migration from restoring a deliberately removed sample.
   if (key === examples[0].key) remaining.push({key,deleted:true});
   try { storeRecords(remaining); }
   catch { api.toast('视频删除失败，请重试'); return; }
   refreshSync();
   releaseFiles(current,remaining);
   window.dispatchEvent(new CustomEvent('template-catalog-change'));
   api.toast(both ? '视频已从测试环境和生产环境删除' : '视频已删除');
  });
 }
 function rowActions(asset, choosing) {
  const action = (label, name, cls = 'link') => btn(label, name, cls,
   `data-video-key="${esc(asset.key)}" aria-label="${label} ${esc(asset.name)}"`);
  const edit = action('编辑','edit');
  return choosing ? edit : `<div class="video-row-actions">${action('下载','download')}${edit}${action('删除','delete','link red')}</div>`;
 }
 function syncStatus(asset) {
  if (asset.syncDueAt) return '<span class="video-sync-status working">同步中</span>';
  if (!asset.production) return '<span class="video-sync-status">未同步</span>';
  const date = new Date(asset.syncedAt);
  const pad = n => String(n).padStart(2, '0');
  const time = asset.syncedAt && Number.isFinite(date.getTime())
   ? `<time datetime="${date.toISOString()}">${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}</time>` : '';
  return `<span class="video-sync-status done">已同步</span>${time}`;
 }
 function syncSelected(keys) {
  const records = load();
  const due = Date.now() + 3000;
  const updated = records.map(asset => {
   if (!keys.has(asset.key) || asset.syncDueAt || !hasSource(asset)) return asset;
   return {...asset, syncDueAt:due, pendingVideo:videoSnapshot(asset)};
  });
  storeRecords(updated);
  scheduleSync(updated);
 }
 // Resolve pending batches from their stored deadline, including after navigation or reload.
 let syncTimer;
 let refreshList;
 function scheduleSync(records) {
  clearTimeout(syncTimer);
  let next = Infinity;
  for (const asset of records) if (asset.syncDueAt) next = Math.min(next,asset.syncDueAt);
  if (Number.isFinite(next)) syncTimer = setTimeout(refreshSync, Math.max(0,next-Date.now()));
 }
 function refreshSync() {
  const records = load();
  scheduleSync(records);
  if (refreshList) refreshList();
 }
 if (!previewOnly) window.addEventListener('storage',event => {
  if (event.key === storageKey) refreshSync();
 });
 function renderList(container, occupied, selection = null) {
  const items = catalog();
  const choosing = selection !== null && !productionView;
  const start = btn('同步生产环境','sync-start','blue');
  const controls = `<span role="status">已选 <b>0</b> 项</span>${btn('取消','sync-cancel')}${btn('同步','sync-confirm','blue','disabled')}`;
  container.innerHTML = `<div class="video-page-heading"><h2>视频文件</h2></div>
   ${productionView ? '' : `<div class="video-toolbar">${btn('上传配置文件','package')}${btn('新增视频文件','new','blue')}
    <div class="video-sync-actions">${choosing ? controls : start}</div></div>`}
   <table class="admin-table video-files-table" aria-label="视频文件列表">
    <colgroup>${choosing ? '<col style="width:48px">' : ''}<col><col><col style="width:22%"><col style="width:12%"><col style="width:13%">${productionView ? '' : `<col style="width:172px"><col style="width:${choosing ? 76 : 142}px">`}</colgroup>
    <thead><tr>${choosing ? '<th class="video-sync-check"><input type="checkbox" aria-label="全选"></th>' : ''}<th>视频名称</th><th>视频 ID</th><th>视频文件</th><th>用户上传图片</th><th>模板使用状态</th>${productionView ? '' : `<th class="video-marked">同步状态${mark('批量同步生产环境，显示同步状态和完成时间')}</th><th>操作</th>`}</tr></thead>
    <tbody>${items.length ? items.map(asset => `<tr>
     ${choosing ? `<td class="video-sync-check"><input type="checkbox" aria-label="选择 ${esc(asset.name)} ${esc(asset.videoId)}" value="${esc(asset.key)}" ${asset.syncDueAt ? 'disabled' : selection.has(asset.key) ? 'checked' : ''}></td>` : ''}
     <td>${esc(asset.name)}</td><td>${esc(asset.videoId) || '—'}</td>
     <td><div class="video-list-preview"><span>${esc(asset.fileName)}</span></div></td>
     <td>${range(asset)}</td><td>${occupied(asset.key) ? '已使用' : '未使用'}</td>
     ${productionView ? '' : `<td>${syncStatus(asset)}</td><td>${rowActions(asset,choosing)}</td>`}</tr>`).join('') : `<tr><td colspan="${productionView ? 5 : choosing ? 8 : 7}">暂无视频文件</td></tr>`}</tbody>
   </table>`;
  const table = container.querySelector('.video-files-table');
  refreshList = () => {
   if (table.isConnected) renderList(container,occupied,selection);
   else refreshList = null;
  };
  scheduleSync(load());
  if (choosing) {
   const all = table.querySelector('thead input');
   const inputs = [...table.querySelectorAll('tbody input:enabled')];
   function update() {
    selection.clear();
    for (const input of inputs) if (input.checked) selection.add(input.value);
    all.disabled = !inputs.length;
    all.checked = inputs.length > 0 && selection.size === inputs.length;
    all.indeterminate = selection.size > 0 && !all.checked;
    container.querySelector('.video-sync-actions b').textContent = selection.size;
    container.querySelector('[data-video-action=sync-confirm]').disabled = !selection.size;
   }
   table.onchange = event => {
    if (event.target === all) for (const input of inputs) input.checked = all.checked;
    update();
   };
   update();
  }
  container.onclick = event => {
   if (productionView || !table.isConnected) return;
   const button = event.target.closest('[data-video-action]');
   if (!button || button.disabled) return;
   const action = button.dataset.videoAction;
   if (action === 'package') openConfigUpload();
   if (action === 'new') openForm();
   if (action === 'edit') openForm(button.dataset.videoKey);
   if (action === 'download') downloadResource(button.dataset.videoKey);
   if (action === 'delete') deleteVideo(button.dataset.videoKey,occupied);
   if (action === 'sync-start') renderList(container,occupied,new Set());
   if (action === 'sync-cancel') renderList(container,occupied);
   if (action === 'sync-confirm' && selection?.size) {
    try { syncSelected(selection); }
    catch { window.ADMIN_UI.toast('同步状态保存失败，请重试'); return; }
    renderList(container,occupied);
   }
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
  panel.innerHTML = `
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
 window.VIDEO_FILES = {get, available, legacy, mark, range, media, hydrate, renderList, picker, refreshList:() => refreshList?.()};
})();
