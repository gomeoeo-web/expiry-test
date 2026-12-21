/* 1.10.0 UI and offline-first shared spaces. Existing storage keys stay intact. */
window.installExpiry110 = function (app) {
  'use strict';
  const L=window.ExpiryLifecycle, $=id=>document.getElementById(id), esc=app.escape;
  const SHOP='lifespan_shopping_v110', BACKUP='lifespan_backup_time_v110', RECOVERY='lifespan_restore_recovery_v110';
  const SYNC='lifespan_shared_space_v110';
  const EDITOR_PROFILE='lifespan_shared_editor_profile_v1';
  let editorProfile=read(EDITOR_PROFILE,null);
  const validAvatar=value=>typeof value==='string'&&value.length<=100000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
  function editorIdentity() {
    if(!editorProfile?.id){editorProfile={id:crypto.randomUUID(),name:'未命名編輯人',avatar:''};localStorage.setItem(EDITOR_PROFILE,JSON.stringify(editorProfile));}
    return {id:editorProfile.id,name:String(editorProfile.name||'未命名編輯人').slice(0,30),avatar:validAvatar(editorProfile.avatar)?editorProfile.avatar:''};
  }
  function editorAvatar(editor,className='shared-editor-avatar') {
    const badge=document.createElement('span');badge.className=className;
    const name=String(editor?.name||'未命名編輯人');badge.title=name;badge.setAttribute('aria-label','編輯人：'+name);
    if(validAvatar(editor?.avatar)){const image=document.createElement('img');image.src=editor.avatar;image.alt='';badge.append(image);}
    else badge.textContent=Array.from(name.trim())[0]||'人';
    return badge;
  }
  function sharedRecordTime(value) {
    return Number.isFinite(value)&&value>0?new Date(value).toLocaleString('zh-TW',{hour12:false}):'時間未記錄';
  }
  function sharedEditorDetails(item) {
    const details=document.createElement('div');details.className='shared-editor-history';
    for(const [label,timeLabel,editor,time] of [
      ['建立人','建立時間',item.createdBy,item.createdByAt||item.createdAt],
      ['最後編輯人','最後修改時間',item.lastEditedBy,item.lastEditedAt||item.updatedAt]
    ]){
      const row=document.createElement('div');row.className='shared-editor-detail';
      const text=document.createElement('span');
      text.textContent=`${label}：${editor?.name||'尚未記錄'} · ${timeLabel}：${sharedRecordTime(time)}`;
      row.append(editorAvatar(editor),text);details.append(row);
    }
    return details;
  }
  function sharedOperationText(item,filter='active') {
    const label=filter==='deleted'?'刪除人':filter==='archived'?'封存人':'新增人';
    const editor=filter==='active'?item.createdBy:item.lastEditedBy;
    return `${label}：${editor?.name||'尚未記錄'}`;
  }
  function editProfile(backToShared=false) {
    let avatar=validAvatar(editorProfile?.avatar)?editorProfile.avatar:'',loading=false;
    open('共享空間編輯人',`<p>設定此裝置的編輯人。編輯共享物品時會記錄名稱、頭像與時間。</p><div id="sharedProfilePreview" class="shared-profile-preview"></div><label>編輯人名稱<input id="sharedProfileName" maxlength="30" placeholder="例如：小明" value="${esc(editorProfile?.name||'')}"></label><label>頭像<input id="sharedProfileAvatar" type="file" accept="image/png,image/jpeg,image/webp"></label><div class="feature-actions">${button('sharedProfileRemove','移除頭像')}${button('sharedProfileSave','儲存')}${button('sharedProfileCancel','取消')}</div>`,'sharedProfile');
    const preview=()=>{$('sharedProfilePreview').replaceChildren(editorAvatar({name:$('sharedProfileName').value||'人',avatar}));};preview();
    $('sharedProfileName').oninput=preview;
    $('sharedProfileRemove').onclick=()=>{avatar='';$('sharedProfileAvatar').value='';preview();};
    $('sharedProfileAvatar').onchange=caught(async()=>{
      const input=$('sharedProfileAvatar'),file=input.files[0];if(!file)return;
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw new Error('請選擇 5 MB 以下的 PNG、JPEG 或 WebP 圖片');
      loading=true;$('sharedProfileSave').disabled=true;$('sharedProfileRemove').disabled=true;
      const url=URL.createObjectURL(file);
      try {const image=new Image();image.src=url;await image.decode();if(!input.isConnected)return;
        const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const size=Math.min(image.naturalWidth,image.naturalHeight);
        canvas.getContext('2d').drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,96,96);avatar=canvas.toDataURL('image/jpeg',.8);preview();
      }finally{URL.revokeObjectURL(url);loading=false;if(input.isConnected){$('sharedProfileSave').disabled=false;$('sharedProfileRemove').disabled=false;}}
    });
    $('sharedProfileSave').onclick=caught(()=>{
      if(loading)return;const name=$('sharedProfileName').value.trim();if(!name)throw new Error('請填寫編輯人名稱');
      const profile={id:editorProfile?.id||crypto.randomUUID(),name,avatar};localStorage.setItem(EDITOR_PROFILE,JSON.stringify(profile));editorProfile=profile;
      backfillCachedEditors();
      $('sharedEditorProfileSettings').querySelector('.settings-icon').replaceChildren(editorAvatar(profile));$('sharedEditorProfileSettings').querySelector('.settings-desc').textContent=profile.name;
      app.toast('編輯人設定已儲存');if(backToShared)openSharedSettings();else dialog.close();
    });
    $('sharedProfileCancel').onclick=()=>backToShared?openSharedSettings():dialog.close();
  }
  const SHARED_DATA='lifespan_shared_data_v1_', SHARED_UI='lifespan_shared_ui_v1';
  const SHARED_SETTINGS=[...L.SETTINGS.filter(key=>/categories|category_overrides/.test(key)),L.BOARD_SETTING_KEY];
  const SYNC_ENDPOINT='https://expiry-ai.gomeoeo.workers.dev';
  let shopping=read(SHOP,[]), connection=loadConnection(), busy=false, conflict=null, applying=false;
  let generation=0, dialogPurpose='', importData=null, syncTimer;
  let liveSocket=null,liveKey='',liveRetryTimer,liveHeartbeatTimer,livePongTimer,liveAttempts=0,liveRevision=0,liveBlockedKey='';
  const formSources={}, originalDates={}, pendingDates={};
  const emptyShared=()=>L.validateSnapshot({items:[],settings:{}});
  let sharedData=emptyShared();
  const SHARED_BASE='lifespan_shared_base_v1_';
  let sharedBase=connection?read(SHARED_BASE+connection.id,null):null;
  if(connection) {
    try {const cached=read(SHARED_DATA+connection.id,null);if(!cached)throw new Error('缺少快取');sharedData=L.validateSnapshot(cached);}
    catch {connection.needsRead=true;connection.dirty=false;}
  }
  let sharedUI=read(SHARED_UI,{filter:'active',sort:'expiry',view:'cards'}), sharedSearch='', sharedPillFilter='all';
  sharedUI.sort={expiry:'expiry_asc',name:'name_asc',newest:'created_desc'}[sharedUI.sort]||sharedUI.sort||'expiry_asc';
  sharedUI.filter='active';sharedUI.view='cards';
  // Upgrade old connections by reading the cloud into the isolated store. Never upload local items.
  if(connection&&!connection.isolated){connection.isolated=true;connection.dirty=false;connection.needsRead=true;persistConnection();}
  function read(key,fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function loadConnection() {
    const legacy=read(SYNC,null);let session;try{session=JSON.parse(sessionStorage.getItem(SYNC));}catch{}
    const saved=legacy?.token?legacy:(legacy?.id&&session?.id===legacy.id?session:null);if(!saved?.token)return null;
    localStorage.setItem(SYNC,JSON.stringify(saved));sessionStorage.setItem(SYNC,JSON.stringify(saved));return saved;
  }
  if(connection&&!connection.dirty&&!connection.needsRead)sharedBase=structuredClone(sharedData);
  function rememberSharedBase(data) {
    const next=L.validateSnapshot(data);
    localStorage.setItem(SHARED_BASE+connection.id,JSON.stringify(next));sharedBase=next;
  }
  function persistConnection() {
    if(connection){localStorage.setItem(SYNC,JSON.stringify(connection));sessionStorage.setItem(SYNC,JSON.stringify(connection));}
    else {localStorage.removeItem(SYNC);sessionStorage.removeItem(SYNC);}
  }
  function resetSharedSpace() {
    stopLiveUpdates();clearTimeout(syncTimer);
    connection=null;sharedData=emptyShared();sharedBase=null;conflict=null;generation++;
    sharedUI={filter:'active',sort:'expiry_asc',view:'cards'};
    sharedSearch='';sharedPillFilter='all';liveBlockedKey='';syncRetryCount=0;
    editorRoom=null;editorRecord=null;
    const keys=Object.keys(localStorage).filter(key=>key.startsWith(SHARED_DATA)||key.startsWith(SHARED_BASE)||key===SHARED_UI);
    keys.forEach(key=>localStorage.removeItem(key));persistConnection();
    const search=$('sharedSearch');if(search)search.value='';
    if(app.editorScope()==='shared')app.closeEditor();
    if(app.sheetScope()==='shared')app.closeSheet();
    if(dialog.open)dialog.close();
    refresh();
  }
  if(typeof CanvasRenderingContext2D!=='undefined'&&!CanvasRenderingContext2D.prototype.roundRect){
    CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){
      const rad=Math.min(Array.isArray(r)?r[0]:(r||0),w/2,h/2);
      this.moveTo(x+rad,y);this.arcTo(x+w,y,x+w,y+h,rad);this.arcTo(x+w,y+h,x,y+h,rad);
      this.arcTo(x,y+h,x,y,rad);this.arcTo(x,y,x+w,y,rad);this.closePath();
    };
  }
  function snapshot() {
    const settings={}; for(const key of L.SETTINGS) {const value=localStorage.getItem(key);if(value!==null)settings[key]=value;}
    return {schemaVersion:1,version:'2.0.1',exportedAt:Date.now(),...app.data(),shoppingList:shopping,settings};
  }
  async function normalizeSnapshotImages(source,{strict=true}={}) {
    if(!source||typeof source!=='object')return {data:source,droppedImages:0};
    const data=structuredClone(source);
    const lists=Array.isArray(data)?[data]:L.COLLECTIONS.map(key=>Array.isArray(data[key])?data[key]:[]);
    let droppedImages=0;
    for(const list of lists)for(const item of list) {
      if(!item||typeof item!=='object'||!item.image)continue;
      if(typeof item.image!=='string'){
        if(strict)throw new Error('「'+(item.name||'物品')+'」的照片無法同步，請重新選取照片');
        continue;
      }
      if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(item.image))continue;
      const trimmed=item.image.trim();
      if(!trimmed){item.image=null;continue;}
      const base64Match=trimmed.match(/^data:image\/(jpg|jpeg|png|webp)(?:;[^;,]+)*;base64,([\s\S]+)$/i);
      if(base64Match){
        const mime=base64Match[1].toLowerCase()==='jpg'?'jpeg':base64Match[1].toLowerCase();
        const cleaned=base64Match[2].replace(/\s+/g,'');
        if(/^[A-Za-z0-9+/=]+$/.test(cleaned)){item.image=`data:image/${mime};base64,${cleaned}`;continue;}
      }
      if(!/^data:image\/(svg\+xml|gif|bmp|avif|heic|heif|x-icon|vnd\.microsoft\.icon|jpg|jpeg|png|webp)[;,]/i.test(trimmed)){
        if(strict)throw new Error('「'+(item.name||'物品')+'」的照片無法同步，請重新選取照片');
        continue;
      }
      try {
        const image=new Image();
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{image.src='';reject(new Error('「'+(item.name||'物品')+'」的照片讀取逾時'));},5000);
          image.onload=()=>{clearTimeout(timer);resolve();};
          image.onerror=()=>{clearTimeout(timer);reject(new Error('「'+(item.name||'物品')+'」的照片無法讀取，請重新選取照片'));};
          image.src=trimmed;
        });
        const isSvg=/^data:image\/svg\+xml/i.test(trimmed);
        const width=image.naturalWidth||image.width||(isSvg?256:0);
        const height=image.naturalHeight||image.height||(isSvg?256:0);
        if(!width||!height)throw new Error('「'+(item.name||'物品')+'」的照片尺寸不正確');
        const ratio=Math.min(1,2048/width,2048/height),canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        item.image=canvas.toDataURL('image/png');
      } catch(error) {
        if(strict)throw error;
        item.image=null;
        droppedImages++;
      }
    }
    return {data,droppedImages};
  }
  async function sharedSnapshot(source=sharedData) {
    const {data}=await normalizeSnapshotImages(source,{strict:true});
    data.settings=Object.fromEntries(Object.entries(data.settings).filter(([key])=>SHARED_SETTINGS.includes(key)));
    data.settings[L.BOARD_SETTING_KEY]=L.packBoardSetting(data.boardMessages||[],data.sharedGarden||null);
    return L.validateSnapshot(data);
  }
  function downloadable(data,name) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  let exportingBackup=false;
  function recordBackup(time) {
    try {localStorage.setItem(BACKUP,JSON.stringify(time));refresh();app.toast('備份已儲存，上次備份時間已更新');}
    catch {app.toast('備份已儲存，但無法記錄備份時間');}
  }
  async function backup() {
    if(exportingBackup)return;
    exportingBackup=true;
    let writable;
    try {
      const rawData=snapshot(), name='期效管家備份_'+app.today()+'.json';
      if(typeof window.showSaveFilePicker==='function') {
        const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'JSON 備份檔案',accept:{'application/json':['.json']}}]});
        const data=(await normalizeSnapshotImages(rawData,{strict:false})).data;
        writable=await handle.createWritable();
        await writable.write(JSON.stringify(data,null,2));
        await writable.close();writable=null;
        recordBackup(Date.now());
      } else {
        const data=(await normalizeSnapshotImages(rawData,{strict:false})).data;
        downloadable(data,name);
        open('確認備份已儲存',`<p>請先確認「${esc(name)}」已成功下載並儲存在裝置上。</p><p>確認已儲存後，才會更新上次備份時間。</p><div class="feature-actions">${button('backupNotSaved','尚未儲存')}${button('backupSaved','已確認儲存')}</div>`,'backupSaved');
        $('backupNotSaved').onclick=()=>dialog.close();
        $('backupSaved').onclick=()=>{recordBackup(Date.now());dialog.close();};
      }
    } catch(error) {
      if(writable)try {await writable.abort();}catch {}
      app.toast(error.name==='AbortError'?'已取消匯出，備份時間未更新':'備份儲存失敗，備份時間未更新');
    } finally {exportingBackup=false;}
  }
  async function applySnapshot(data,{recovery=true}={}) {
    data=L.validateSnapshot((await normalizeSnapshotImages(data,{strict:false})).data);
    const before=snapshot(), stored={};
    const keys=[...L.SETTINGS,'lifespan_tracker_ios_v10','lifespan_archive_items_v1','lifespan_recently_deleted_v1',SHOP];
    for(const key of keys)stored[key]=localStorage.getItem(key);
    // Write everything before touching in-memory data. Roll back on quota errors.
    if(recovery)localStorage.setItem(RECOVERY,JSON.stringify(before));
    try {
      for(const key of L.SETTINGS){if(data.settings[key]!=null)localStorage.setItem(key,data.settings[key]);else localStorage.removeItem(key);}
      localStorage.setItem('lifespan_tracker_ios_v10',JSON.stringify(data.items));
      localStorage.setItem('lifespan_archive_items_v1',JSON.stringify(data.archivedItems));
      localStorage.setItem('lifespan_recently_deleted_v1',JSON.stringify(data.recentlyDeletedItems));
      localStorage.setItem(SHOP,JSON.stringify(data.shoppingList));
    } catch(error) {
      for(const [key,value] of Object.entries(stored)) {if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}
      throw new Error('儲存空間不足，原有資料已保留');
    }
    applying=true;
    try { shopping=data.shoppingList;app.replace(data);app.render(); }
    finally { applying=false; }
    try { await app.reschedule(); } catch { app.toast('資料已儲存，但通知排程未確認，請在設定重新檢查'); }
    refresh();
  }
  const dialog=document.createElement('dialog');dialog.id='featuresDialog';dialog.className='features-dialog ios-modal-backdrop';dialog.style.display='none';
  dialog.innerHTML='<div class="ios-modal-card"><div class="sheet-drag-handle"></div><div class="feature-dialog-header ios-modal-header"><h2 id="featureDialogTitle"></h2><button type="button" class="btn-modal-close" id="featureDialogClose" aria-label="關閉">✕</button></div><div class="ios-modal-scroll"><div id="featureDialogBody"></div><p id="featureDialogError" role="alert"></p></div></div>';
  dialog.setAttribute('aria-labelledby','featureDialogTitle');document.body.append(dialog);
  $('featureDialogClose').onclick=()=>dialog.close();
  const nativeClose=dialog.close.bind(dialog);
  let closingFeature=null, disposeFeature=null;
  function cleanupFeature() {const dispose=disposeFeature;disposeFeature=null;dispose?.();}
  dialog.close=value=>{
    if(closingFeature)return closingFeature;
    cleanupFeature();
    closingFeature=new Promise(resolve=>app.closeOverlay(dialog,()=>{nativeClose(value);resolve();}));
    closingFeature.finally(()=>{closingFeature=null;});return closingFeature;
  };
  dialog.addEventListener('cancel',event=>{event.preventDefault();dialog.close();});
  window.SheetGestures.bindSheetDrag(dialog,()=>{if(dialogPurpose!=='shared')dialog.close();},dialog.querySelector('.ios-modal-scroll'));
  window.SheetGestures.containModalScroll(dialog);
  dialog.addEventListener('close',()=>{cleanupFeature();app.unlockOverlay();});
  dialog.addEventListener('click',e=>{if(e.target===dialog&&dialogPurpose!=='shared')dialog.close();});
  let botanicalGalleryScrollTop=0, sharedGardenScrollTop=0;
  function open(title,html,purpose='') {
    const wasOpen=dialog.open, prevPurpose=dialogPurpose;
    const titleEl=$('featureDialogTitle'), bodyEl=$('featureDialogBody');
    if(wasOpen&&prevPurpose==='botanicalDetail'&&purpose!=='botanicalDetail'&&bodyEl){
      botanicalGalleryScrollTop=bodyEl.scrollTop||0;
    }
    if(wasOpen&&prevPurpose==='sharedGarden'&&purpose!=='sharedGarden'&&bodyEl){
      sharedGardenScrollTop=bodyEl.scrollTop||0;
    }
    cleanupFeature();
    dialogPurpose=purpose;dialog.dataset.purpose=purpose;titleEl.textContent=title;bodyEl.innerHTML=html;$('featureDialogError').textContent='';
    if(wasOpen&&prevPurpose&&prevPurpose!==purpose&&bodyEl){
      const isBack=(
        ((prevPurpose==='botanicalSpecimen'||prevPurpose==='visitorSpecimen')&&purpose==='botanicalDetail')||
        (prevPurpose==='sharedGardenSpecimen'&&purpose==='sharedGarden')||
        (prevPurpose==='sharedMemberAvatar'&&purpose==='sharedMembers')||
        ((prevPurpose==='sharedMembers'||prevPurpose==='sharedRecords')&&purpose==='shared')||
        (prevPurpose==='sharedRecord'&&purpose==='sharedRecords')
      );
      bodyEl.scrollTop=(isBack&&purpose==='botanicalDetail')?botanicalGalleryScrollTop:(isBack&&purpose==='sharedGarden')?sharedGardenScrollTop:0;
      bodyEl.classList.remove('is-view-forward','is-view-back');
      titleEl.classList.remove('is-title-swap');
      void bodyEl.offsetWidth;
      bodyEl.classList.add(isBack?'is-view-back':'is-view-forward');
      titleEl.classList.add('is-title-swap');
    } else if(bodyEl){
      bodyEl.classList.remove('is-view-forward','is-view-back');
      titleEl.classList.remove('is-title-swap');
      bodyEl.scrollTop=0;
    }
    if(!dialog.open){app.lockOverlay();dialog.style.display='flex';dialog.showModal();}
  }
  function button(id,text) {return `<button type="button" class="feature-button" id="${id}">${text}</button>`;}
  function caught(action) {return async()=>{try{await action();}catch(e){$('featureDialogError').textContent=e.message;app.toast(e.message);}};}
  function counts(data) {return `使用中／待用 ${data.items.length} 件 · 封存 ${data.archivedItems.length} 件 · 最近刪除 ${data.recentlyDeletedItems.length} 件`;}
  async function previewImport(raw) {
    const {data:normalized,droppedImages}=await normalizeSnapshotImages(raw,{strict:false});
    importData=L.validateSnapshot(normalized);
    if(Array.isArray(raw)||!Object.hasOwn(raw,'settings')) importData.settings=snapshot().settings;
    const dropNote=droppedImages?`<p>有 ${droppedImages} 張無法讀取的舊照片已略過，其餘物品資料會完整保留。</p>`:'';
    open('匯入備份',`<p>${counts(importData)}</p><p>目前資料：${counts(snapshot())}</p>${dropNote}<p>合併會保留其他物品，同識別碼採用備份內容；取代會還原整份備份。套用前會保存本機復原點。</p><div class="feature-actions">${button('importMerge','合併')}${button('importReplace','取代')}</div>`,'import');
    $('importMerge').onclick=caught(async()=>{const {data:localNormalized}=await normalizeSnapshotImages(snapshot(),{strict:false});await applySnapshot(L.mergeSnapshots(localNormalized,importData));changed();dialog.close();app.toast('備份已合併');});
    $('importReplace').onclick=caught(async()=>{await applySnapshot(importData);changed();dialog.close();app.toast('備份已還原');});
  }
  // Add opened-life and provenance controls to both creation paths.
  function createForm(prefix,host) {
    const block=document.createElement('fieldset');block.className='feature-form';block.id=prefix+'Lifecycle';block.hidden=true;block.setAttribute('aria-hidden','true');
    block.innerHTML=`<legend>開封期限與日期來源</legend><label>包裝到期日（可空）<input id="${prefix}PackageDate" type="date"></label><label>開封日期（未開封留空）<input id="${prefix}OpenedDate" type="date"></label><label>開封後使用天數<input id="${prefix}OpenedDays" type="number" min="1" max="3650" placeholder="依包裝標示填寫"></label><p id="${prefix}EffectiveDate" aria-live="polite"></p><p id="${prefix}DateSource"></p><label id="${prefix}EstimateWrap" hidden><input id="${prefix}EstimateConfirmed" type="checkbox">我已確認這是估算日期，會核對包裝標示</label>`;
    host.append(block);
    block.addEventListener('input',()=>updateForm(prefix));
    $(prefix+'PackageDate').addEventListener('input',()=>{
      const original=$(prefix==='item'?'itemEndDate':'nlpConfirmDate');if(original)original.value=$(prefix+'PackageDate').value;
      originalDates[prefix]=original?.value;
      if($(prefix+'Pending')?.checked){$(prefix+'PendingEnd').value=$(prefix+'PackageDate').value;pendingDates[prefix]=$(prefix+'PendingEnd').value;}
      formSources[prefix]='manual';$(prefix+'EstimateWrap').hidden=true;updateForm(prefix);
    });
  }
  createForm('item',$('itemForm'));
  createForm('nlp',document.querySelector('#nlpConfirmModal .ios-modal-scroll') || document.querySelector('#nlpConfirmModal .ios-modal-body'));
  function fillForm(prefix,item={}) {
    formSources[prefix]=item.dateSource || (item.expirySource==='package'?'package':item.isEstimated?'estimated':item.source?.startsWith('cloud')?'legacy':'manual');
    $(prefix+'PackageDate').value=item.packageEndDate || (item.hasEndDate===false?'':item.endDate || item.expiryDate) || '';
    $(prefix+'OpenedDate').value=item.openedDate||'';$(prefix+'OpenedDays').value=item.openedShelfDays||'';
    $(prefix+'EstimateConfirmed').checked=!!item.estimateConfirmed;
    originalDates[prefix]=$(prefix==='item'?'itemEndDate':'nlpConfirmDate')?.value;
    pendingDates[prefix]=$(prefix+'PendingEnd')?.value;
    $(prefix+'EstimateWrap').hidden=formSources[prefix]!=='estimated';
    if(prefix==='item'){
      const pInput=$('itemPriceInput'), tInput=$('itemTrackUsageToggle'), tStatus=$('trackUsageStatus');
      if(pInput)pInput.value=(typeof item.price==='number'&&Number.isFinite(item.price))?String(item.price):'';
      if(tInput)tInput.checked=!!item.trackUsage;
      if(tStatus)tStatus.textContent=item.trackUsage?'已開啟・主頁卡片顯示使用次數與 +1 打卡':'已關閉・適合保養品、保健品或高單價日用品';
    }
    updateForm(prefix);
  }
  function readForm(prefix) {
    const oldField=$(prefix==='item'?'itemEndDate':'nlpConfirmDate');
    const waiting=$(prefix+'Pending')?.checked,oldDate=waiting?$(prefix+'PendingEnd')?.value:oldField?.value;
    const previous=waiting?pendingDates[prefix]:originalDates[prefix];
    if(oldDate!==previous){$(prefix+'PackageDate').value=oldDate||'';formSources[prefix]='manual';$(prefix+'EstimateWrap').hidden=true;}
    if(waiting)pendingDates[prefix]=oldDate;else originalDates[prefix]=oldDate;
    const elapsed=$(prefix==='item'?'btnModeElapsed':'btnNlpTrackElapsed')?.classList.contains('active');
    const packageDate=!waiting&&elapsed?'':$(prefix+'PackageDate').value;
    const out={packageEndDate:packageDate || null,openedDate:$(prefix+'OpenedDate').value||null,
      openedShelfDays:$(prefix+'OpenedDays').value?Number($(prefix+'OpenedDays').value):null,dateSource:formSources[prefix]||'manual',estimateConfirmed:$(prefix+'EstimateConfirmed').checked};
    if(prefix==='item'){
      const rawPrice=$('itemPriceInput')?.value?.trim()??'';
      out.price=rawPrice===''?null:Number(rawPrice);
      out.trackUsage=!!$('itemTrackUsageToggle')?.checked;
    }
    return out;
  }
  function validateForm(prefix) {
    const d=readForm(prefix);
    if(d.openedShelfDays!==null&&(!Number.isInteger(d.openedShelfDays)||d.openedShelfDays<1||d.openedShelfDays>3650)){app.toast('開封後天數需為 1–3650 的整數');return false;}
    if(d.openedDate&&!d.openedShelfDays){app.toast('請填寫開封後使用天數');return false;}
    if(d.openedDate&&d.openedDate>app.today()){app.toast('開封日期不能晚於今天');return false;}
    if(prefix==='item'&&d.price!==null&&(!Number.isFinite(d.price)||d.price<0||d.price>10000000)){app.toast('購入金額需為 0 至 10,000,000 的數字');return false;}
    return true;
  }
  if($('itemTrackUsageToggle'))$('itemTrackUsageToggle').addEventListener('change',()=>{
    const tStatus=$('trackUsageStatus');
    if(tStatus)tStatus.textContent=$('itemTrackUsageToggle').checked?'已開啟・主頁卡片顯示使用次數與 +1 打卡':'已關閉・適合保養品、保健品或高單價日用品';
  });
  function updateForm(prefix) {
    const d=readForm(prefix),sample=L.normalize({...d,usageState:$(prefix+'Pending')?.checked?'pending':'active'});
    $(prefix+'EffectiveDate').textContent='提醒到期日：'+(sample.endDate||'未設定')+'（包裝與開封期限取較早日期）';
    $(prefix+'DateSource').textContent='日期來源：'+L.SOURCES[d.dateSource];
  }
  function decorate(item,prefix) {
    const d=readForm(prefix);
    const elapsed=prefix==='item'?document.getElementById('btnModeElapsed')?.classList.contains('active'):document.getElementById('btnNlpTrackElapsed')?.classList.contains('active');
    if(elapsed&&!d.openedDate)d.packageEndDate=null;
    Object.assign(item,d,{endDate:d.packageEndDate,updatedAt:Date.now(),snoozedUntil:null});L.normalize(item);return item;
  }
  for(const [prefix,id] of [['item','itemEndDate'],['nlp','nlpConfirmDate']])for(const event of ['input','change'])$(id)?.addEventListener(event,()=>{
    $(prefix+'PackageDate').value=$(id).value;formSources[prefix]='manual';$(prefix+'EstimateWrap').hidden=true;updateForm(prefix);
  });
  const settings=document.createElement('div');settings.className='settings-group feature-settings';
  settings.innerHTML=`<button type="button" class="settings-row-btn" id="manageSharedSpace"><span class="settings-icon" aria-hidden="true"><svg class="app-ui-icon" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18m-5-5 5 5-5 5M21 17H3m5-5-5 5 5 5"/></svg></span><span class="settings-info"><span class="settings-title">共享同步空間設定</span><span class="settings-desc">管理共享空間與邀請碼</span></span><span class="settings-row-actions"><span class="settings-chevron" aria-hidden="true">›</span></span></button><div class="shared-sync-footer"><p id="syncStatus" aria-live="polite"></p></div>`;
  document.querySelector('#settingsModal .settings-version-wrap').before(settings);
  const profileRow=$('btnOpenArchive').cloneNode(true);profileRow.id='sharedEditorProfileSettings';profileRow.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));profileRow.querySelector('.trash-badge-count')?.remove();profileRow.querySelector('.settings-title').textContent='共享空間編輯人';profileRow.querySelector('.settings-desc').textContent='自訂編輯人名稱與頭像';profileRow.querySelector('.settings-icon').replaceChildren(editorAvatar(editorProfile));settings.prepend(profileRow);profileRow.onclick=()=>editProfile();
  $('manageSharedSpace').onclick=openShared;
  function changed() {
    if(applying)return;
    refresh();
  }
  function applySharedSnapshot(data,{dirty=false}={}) {
    if(!connection)throw new Error('請先建立或加入共享空間');
    const next=L.validateSnapshot(data);
    if(pruneSharedDeleted(next))dirty=true;
    if(backfillSharedEditors(next))dirty=true;
    next.settings=Object.fromEntries(Object.entries(next.settings).filter(([key])=>SHARED_SETTINGS.includes(key)));
    const dataKey=SHARED_DATA+connection.id,previous=localStorage.getItem(dataKey);let wrote=false;
    try {
      if(dirty&&sharedBase)localStorage.setItem(SHARED_BASE+connection.id,JSON.stringify(sharedBase));
      localStorage.setItem(dataKey,JSON.stringify(next));
      wrote=true;
      if(dirty){localStorage.setItem(SYNC,JSON.stringify({...connection,dirty:true}));sessionStorage.setItem(SYNC,JSON.stringify({...connection,dirty:true}));}
    } catch {
      if(wrote){if(previous===null)localStorage.removeItem(dataKey);else localStorage.setItem(dataKey,previous);}
      throw new Error('儲存空間不足，共享變更未儲存');
    }
    if(editorRoom===connection&&editorRecord){
      const canonical=next.items.find(item=>item.id===editorRecord.id);
      const content=item=>{const copy={...item};for(const key of ['createdBy','createdByAt','createdBySource','lastEditedBy','lastEditedAt','lastEditedBySource'])delete copy[key];return JSON.stringify(copy);};
      if(canonical&&content(canonical)===content(editorRecord))editorRecord=structuredClone(canonical);
    }
    sharedData=next;
    if(dirty){connection.dirty=true;generation++;clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(false),0);}
    refresh();
  }
  function mutateShared(action) {
    const data=structuredClone(sharedData);action(data);
    const previous=new Map(['items','archivedItems','recentlyDeletedItems'].flatMap(key=>sharedData[key].map(item=>[item.id,{key,item}])));
    const now=Date.now();let editor;
    for(const key of ['items','archivedItems','recentlyDeletedItems'])for(const item of data[key]){
      const old=previous.get(item.id);
      if(!old||old.key!==key||JSON.stringify(old.item)!==JSON.stringify(item)){
        editor??=editorIdentity();
        if(!old){item.createdBy={...editor};item.createdByAt=now;}
        else if(old.item.createdBy){item.createdBy=structuredClone(old.item.createdBy);item.createdByAt=old.item.createdByAt;}
        item.lastEditedBy={...editor};item.lastEditedAt=now;item.lastEditedBySource='self-reported';
      }
    }
    applySharedSnapshot(data,{dirty:true});
  }
  function pruneSharedDeleted(data) {
    const now=Date.now(),before=data.recentlyDeletedItems.length;
    data.recentlyDeletedItems=data.recentlyDeletedItems.filter(item=>{
      const deletedAt=Number(item.deletedAt);
      return !Number.isFinite(deletedAt)||deletedAt<=0||now-deletedAt<7*86400000;
    });
    return data.recentlyDeletedItems.length!==before;
  }
  function backfillSharedEditors(data) {
    let changed=false;
    for(const key of ['items','archivedItems','recentlyDeletedItems'])for(const item of data[key]){
      const known=item.lastEditedBy?.name?item.lastEditedBy:editorProfile?.name?editorIdentity():null;
      if(!known)continue;
      if(!item.createdBy){item.createdBy=structuredClone(known);item.createdBySource='legacy-backfill';changed=true;}
      if(!item.lastEditedBy){item.lastEditedBy=structuredClone(known);changed=true;}
      if(!Number.isFinite(item.lastEditedAt)&&Number.isFinite(item.updatedAt)){item.lastEditedAt=item.updatedAt;changed=true;}
    }
    return changed;
  }
  function backfillCachedEditors() {
    if(!connection||connection.needsRead)return;
    const data=structuredClone(sharedData);
    if(backfillSharedEditors(data))applySharedSnapshot(data,{dirty:true});
  }
  function cleanupSharedDeleted() {
    if(!connection)return;
    const data=structuredClone(sharedData);
    if(pruneSharedDeleted(data))applySharedSnapshot(data,{dirty:true});
  }
  function safeEndpoint(value) {
    if(value!==SYNC_ENDPOINT)throw new Error('此裝置曾連線其他同步服務，請先中斷後重新加入');
    return SYNC_ENDPOINT;
  }
  function randomHex(bytes) {return [...crypto.getRandomValues(new Uint8Array(bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
  let creationChallenge='';
  function encodeInvite(c) {
    return btoa(String.fromCharCode(...(c.id+c.token).match(/../g).map(x=>parseInt(x,16)))).replace(/\+/g,'-').replace(/\//g,'_');
  }
  function decodeInvite(value) {
    const code=value.trim();
    if(/^OWNER1\.[A-Za-z0-9_-]{107}$/.test(code)){
      const hex=Array.from(atob(code.slice(7).replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0).toString(16).padStart(2,'0')).join('');
      return [hex.slice(0,32),hex.slice(32,96),hex.slice(96,160)];
    }
    if(/^[A-Za-z0-9_-]{64}$/.test(code)){
      const hex=Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0).toString(16).padStart(2,'0')).join('');
      return [hex.slice(0,32),hex.slice(32)];
    }
    const parts=code.split('.');
    if(parts.length===2&&/^[a-f0-9]{32}$/.test(parts[0])&&/^[a-f0-9]{64}$/.test(parts[1]))return parts;
    throw new Error('請貼上完整邀請碼');
  }
  function openShared() {
    let operating=false,creationReady=false,active=true,challengeId;
    creationChallenge='';
    const invite=connection?encodeInvite(connection):'';
    open('共享同步空間設定',`${connection?`<section class="shared-invite-panel" aria-labelledby="sharedInviteTitle"><h3 id="sharedInviteTitle">共享空間邀請碼</h3><p>家人在另一台裝置選擇「加入共享空間」，貼上此碼即可加入。</p><textarea id="sharedInviteCode" readonly rows="3" aria-label="共享空間邀請碼" spellcheck="false">${esc(invite)}</textarea>${button('copyInvite','複製完整邀請碼')}<p>邀請碼可讀取與修改共享資料，請只交給信任的人。</p></section>`:`<label>用戶名稱（加入時必填）<input id="sharedJoinName" maxlength="30" required autocomplete="nickname" placeholder="例如：小明" value="${esc(editorProfile?.name && editorProfile.name !== '未命名編輯人' ? editorProfile.name : '')}"></label><p id="sharedJoinNameError" role="alert" hidden></p><p>頭像可保持預設，加入後可在共享空間編輯人設定中修改。</p><label>加入家人的共享空間<input id="syncInvite" autocomplete="off" spellcheck="false" placeholder="貼上共享空間邀請碼"></label><p>建立新空間會從空白清單開始；加入空間只載入共享物品。本機物品與設定保持原樣。</p>`}<div class="feature-actions">${connection?button('disconnectSpace','中斷此裝置')+(connection.ownerToken?button('rotateInvite','更新邀請碼')+button('deleteSpace','刪除雲端共享空間'):''):button('createSpace','建立共享空間')+button('joinSpace','加入共享空間')}</div><p id="sharedDetail"></p>`,'shared');
    disposeFeature=()=>{active=false;if(challengeId!==undefined)window.turnstile?.remove(challengeId);};
    const sessionNotice=document.createElement('p');sessionNotice.textContent='此裝置會記住共享連線，關閉瀏覽器後仍可繼續使用。共用裝置使用完畢時，請選擇「中斷此裝置」。';$('sharedDetail').before(sessionNotice);
    if(connection?.ownerToken){
      const recovery='OWNER1.'+btoa(String.fromCharCode(...(connection.id+connection.token+connection.ownerToken).match(/../g).map(x=>parseInt(x,16)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const panel=document.createElement('section');panel.className='shared-invite-panel';panel.innerHTML='<h3>建立者復原碼</h3><p>請自行保存在安全處。此碼可恢復建立者管理權限，請勿分享給其他成員。</p><textarea id="sharedOwnerRecovery" readonly rows="4" aria-label="建立者復原碼" spellcheck="false"></textarea>'+button('copyOwnerRecovery','複製建立者復原碼');$('sharedDetail').before(panel);$('sharedOwnerRecovery').value=recovery;
      $('copyOwnerRecovery').onclick=caught(async()=>{try{await navigator.clipboard.writeText(recovery);app.toast('建立者復原碼已複製');}catch{$('sharedOwnerRecovery').focus();$('sharedOwnerRecovery').select();app.toast('請複製已選取的建立者復原碼');}});
    }
    if(!connection) {
      $('createSpace').disabled=true;
      const createButton=$('createSpace');
      const joinButton=$('joinSpace'),inviteInput=$('syncInvite');
      const updateActions=()=>{
        if(!active)return;
        createButton.disabled=operating||!creationReady||!!inviteInput.value.trim();
        joinButton.disabled=operating;
      };
      inviteInput.addEventListener('input',updateActions);
      inviteInput.addEventListener('change',updateActions);
      const challenge=document.createElement('div');challenge.id='sharedCreationChallenge';createButton.closest('.feature-actions').before(challenge);
      challenge.textContent='正在確認建立空間的安全驗證…';
      (async()=>{
        const response=await fetch(SYNC_ENDPOINT+'/api/shared-config',{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
        if(!response.ok)throw new Error('無法確認安全驗證');
        const config=await response.json();if(!active)return;
        if(config.requireChallenge===false){creationReady=true;updateActions();challenge.remove();return;}
        if(!config.siteKey){challenge.textContent='暫時無法建立共享空間，請稍後再試。仍可加入既有空間。';return;}
        if(!window.turnstile)await new Promise((resolve,reject)=>{
          const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script);
        });
        if(!active)return;challenge.textContent='';
        challengeId=window.turnstile.render(challenge,{sitekey:config.siteKey,action:'shared_create',callback:token=>{if(!active)return;creationChallenge=token;creationReady=true;updateActions();},'expired-callback':()=>{if(!active)return;creationChallenge='';creationReady=false;updateActions();},'error-callback':()=>{if(!active)return;creationChallenge='';creationReady=false;updateActions();}});
      })().catch(()=>{if(active)challenge.textContent='無法完成安全驗證，請關閉後重試。';});
      const resetActions=()=>{operating=false;updateActions();};
      $('createSpace').onclick=caught(async()=>{
        if(!active||connection||busy||operating||!creationReady||inviteInput.value.trim())return;
        operating=true;
        $('createSpace').disabled=true;$('joinSpace').disabled=true;
        try {
          connection={endpoint:SYNC_ENDPOINT,id:randomHex(16),token:randomHex(32),ownerToken:randomHex(32),revision:0,dirty:true,isolated:true,connectedAt:Date.now(),status:'待同步'};
          sharedBase=emptyShared();
          try {applySharedSnapshot(emptyShared());}catch(error){connection=null;throw error;}
          generation++;persistConnection();
          await sync(true);
          if(connection?.revision>0){if(active)openShared();}
          else {const reason=connection?.status||'未收到建立成功的回應';connection=null;creationReady=false;creationChallenge='';persistConnection();refresh();const notice=document.createElement('p');notice.setAttribute('role','alert');notice.textContent='建立未完成：'+reason+'。請關閉後重新驗證再試。';$('sharedCreationChallenge')?.after(notice);app.toast('建立未完成：'+reason);}
        } finally {resetActions();}
      });
      $('joinSpace').onclick=caught(async()=>{
        if(!active||connection||busy||operating)return;
        const nameInput=$('sharedJoinName'),name=nameInput.value.trim();
        const nameError=$('sharedJoinNameError');
        if(!name || name.length>30){
          nameError.textContent='請填寫用戶名稱（最多 30 字）';nameError.hidden=false;
          nameInput.setAttribute('aria-invalid','true');nameInput.focus();return;
        }
        nameError.hidden=true;nameInput.removeAttribute('aria-invalid');
        const [id,token,ownerToken]=decodeInvite($('syncInvite').value);
        const profile={id:editorProfile?.id||crypto.randomUUID(),name,avatar:validAvatar(editorProfile?.avatar)?editorProfile.avatar:''};
        localStorage.setItem(EDITOR_PROFILE,JSON.stringify(profile));editorProfile=profile;
        $('sharedEditorProfileSettings').querySelector('.settings-icon').replaceChildren(editorAvatar(profile));
        $('sharedEditorProfileSettings').querySelector('.settings-desc').textContent=name;
        const next={endpoint:SYNC_ENDPOINT,id,token,...(ownerToken?{ownerToken}:{}),revision:0,dirty:false};
        operating=true;$('createSpace').disabled=true;$('joinSpace').disabled=true;
        try {
        const remote=await request(next,'POST',{revision:0,action:'registerMember'});if(!remote.snapshot)throw new Error('共享空間不存在或邀請碼已失效');
        const data=L.validateSnapshot(remote.snapshot);connection={...next,revision:remote.revision,dirty:false,isolated:true,status:'已同步',lastSyncedAt:Date.now()};
        try {rememberSharedBase(data);applySharedSnapshot(data);}catch(e){connection=null;throw e;}
        generation++;persistConnection();refresh();if(active)openShared();
        } finally {resetActions();}
      });
    } else {
      $('sharedDetail').textContent=`空間 ${connection.id.slice(0,8)} · ${connection.status||'待同步'}${connection.ownerToken?' · 您是建立者':' · 成員'}`;
      $('copyInvite').onclick=caught(async()=>{try{await navigator.clipboard.writeText(invite);app.toast('完整邀請碼已複製');}catch{$('sharedInviteCode').focus();$('sharedInviteCode').select();app.toast('請複製已選取的完整邀請碼');}});
      $('sharedInviteCode').onclick=()=> $('sharedInviteCode').select();
      $('disconnectSpace').onclick=()=>{if(busy){app.toast('請等待同步完成');return;}if(!confirm('中斷此裝置同步？此裝置的共享物品與快取將清空，本機物品與設定不受影響。'))return;resetSharedSpace();};
      if(connection.ownerToken) {
        $('rotateInvite').onclick=caught(async()=>{
          if(busy||conflict)throw new Error('請先完成同步或處理衝突');
          if(!confirm('更新邀請碼後，舊邀請碼立即失效，其他成員需使用新碼重新加入。'))return;
          const current=connection,nextToken=randomHex(32);busy=true;
          try {const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nextToken));
            const result=await request(current,'POST',{revision:current.revision,nextTokenHash:[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')});
            if(result.conflict)throw new Error('雲端已有新資料，請立即同步後再更新邀請碼');
            current.token=nextToken;current.revision=result.revision;persistConnection();openShared();app.toast('邀請碼已更新，舊碼已失效');
          } finally {busy=false;}
        });
        $('deleteSpace').onclick=caught(async()=>{if(busy)throw new Error('請等待同步完成');if(!confirm('確定刪除整個雲端共享空間？所有成員的邀請碼將失效，本機資料保留。'))return;await request(connection,'DELETE');connection=null;sharedData=emptyShared();conflict=null;generation++;persistConnection();dialog.close();refresh();app.toast('共享空間已刪除');});
      }
    }
  }
  async function request(c,method,data) {
    if(!c.editorToken){c.editorToken=randomHex(32);if(c===connection)persistConnection();}
    if(method==='PUT'||data?.action==='registerMember')data={...data,editorProfile:editorIdentity()};
    const response=await fetch(`${safeEndpoint(c.endpoint)}/api/spaces/${c.id}`,{method,headers:{Authorization:'Bearer '+c.token,...(c.ownerToken?{'X-Space-Owner':c.ownerToken}:{}),'X-Editor-Token':c.editorToken,...(method==='PUT'&&c.revision===0&&creationChallenge?{'X-Turnstile-Token':creationChallenge}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
    const body=await response.json().catch(()=>({message:'同步服務回應格式不正確'}));
    if(response.ok&&Array.isArray(body.members)){c.members=body.members;if(c===connection)persistConnection();}
    if(response.status===409)return {...body,conflict:true};
    if(response.status===429){c.retryAfter=Date.now()+Math.max(60,Math.min(3600,Number(response.headers.get('Retry-After'))||60))*1000;throw new Error(body.message||'同步過於頻繁，請稍後再試');}
    if(c===connection && (([401,403].includes(response.status)&&/移除共享空間|邀請碼不正確或已失效/.test(body.message||'')) || [404,410].includes(response.status))) {
      resetSharedSpace();app.toast('已離開共享空間，共享物品已清空');
    }
    if(data?.action==='registerMember'&&((response.status===400&&body.message==='邀請碼格式不正確')||(response.status===403&&body.message==='只有建立者可以更新邀請碼')))throw new Error('雲端共享服務尚未更新，請部署新版後端後再查看成員');
    if(!response.ok){const error=new Error(body.message||'同步失敗，資料保留於本機');error.status=response.status;throw error;}return body;
  }
  let syncFlight=null;
  let syncRetryCount=0;
  function retryPendingSync(current) {
    if(connection!==current||conflict||liveBlockedKey===liveIdentity()||!navigator.onLine||(!current.dirty&&liveRevision<=current.revision))return;
    const delay=Math.max(Math.min(300000,1000*2**Math.min(syncRetryCount++,9)),(current.retryAfter||0)-Date.now());
    clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(false),delay+Math.random()*500);
  }
  function stopLiveUpdates() {
    clearTimeout(liveRetryTimer);clearTimeout(liveHeartbeatTimer);clearTimeout(livePongTimer);
    const socket=liveSocket;liveSocket=null;liveKey='';liveRevision=0;
    if(socket){socket.onclose=null;socket.close();}
  }
  function liveIdentity(){return connection?[connection.endpoint,connection.id,connection.token,connection.ownerToken||''].join('|'):'';}
  function requestLiveRevision() {
    if(connection&&!conflict&&(connection.dirty||liveRevision>connection.revision))sync(false);
  }
  function startLiveUpdates() {
    if(!connection||connection.revision<1||document.hidden||!navigator.onLine){stopLiveUpdates();return;}
    const key=liveIdentity();if(liveBlockedKey===key)return;
    if(liveSocket&&liveKey===key)return;
    if(liveRetryTimer&&liveKey===key)return;
    stopLiveUpdates();liveKey=key;
    const current=connection;let socket;
    try {
      const endpoint=new URL(safeEndpoint(current.endpoint));endpoint.protocol='wss:';endpoint.pathname='/api/spaces/'+current.id;
      socket=new WebSocket(endpoint.href,['expiry-sync','token.'+current.token,...(current.ownerToken?['owner.'+current.ownerToken]:[]),...(current.editorToken?['editor.'+current.editorToken]:[])]);
    } catch {return;}
    liveSocket=socket;
    const heartbeat=()=>{
      if(liveSocket!==socket||socket.readyState!==WebSocket.OPEN)return;
      socket.send('ping');livePongTimer=setTimeout(()=>socket.close(),20000);
    };
    socket.onopen=()=>{if(liveSocket!==socket)return;liveAttempts=0;liveHeartbeatTimer=setTimeout(heartbeat,60000);};
    socket.onmessage=event=>{
      if(liveSocket!==socket||connection!==current||liveIdentity()!==key)return;
      if(event.data==='pong'){clearTimeout(livePongTimer);liveHeartbeatTimer=setTimeout(heartbeat,60000);return;}
      let message;try{message=JSON.parse(event.data);}catch{return;}
      if(message.type==='revision'&&Number.isSafeInteger(message.revision)&&message.revision>0){
        liveRevision=Math.max(liveRevision,message.revision);requestLiveRevision();
      } else if(message.type==='deleted'||message.type==='revoked') {
        resetSharedSpace();app.toast(message.type==='deleted'?'共享空間已刪除，共享物品已清空':'已離開共享空間，共享物品已清空');
      }
    };
    socket.onclose=event=>{
      if(liveSocket!==socket)return;
      liveSocket=null;clearTimeout(liveHeartbeatTimer);clearTimeout(livePongTimer);
      if(event.code===4003||event.code===4004){resetSharedSpace();app.toast('已離開共享空間，共享物品已清空');return;}
      if(connection!==current||document.hidden||!navigator.onLine)return;
      const delay=Math.min(300000,1000*2**Math.min(liveAttempts++,9))+Math.random()*500;
      liveRetryTimer=setTimeout(()=>{liveRetryTimer=null;startLiveUpdates();},delay);
    };
  }
  function sync(manual=false) {
    if(syncFlight)return syncFlight;
    syncFlight=performSync(manual).finally(()=>{
      syncFlight=null;
      if(connection&&!conflict&&!(connection.retryAfter>Date.now())&&['已同步','本機變更待同步'].includes(connection.status)&&liveRevision>connection.revision){clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(false),250);}
    });return syncFlight;
  }
  async function performSync(manual=false) {
    cleanupSharedDeleted();
    if(!connection){if(manual)app.toast('請先在共享空間頁建立或加入空間');return;}
    if(connection.retryAfter>Date.now()){retryPendingSync(connection);if(manual)app.toast('同步暫停，請稍後再試');return;}
    if(busy)return;if(conflict){if(manual)showConflict();return;}
    if(!navigator.onLine){connection.status='離線，變更已保存在本機';persistConnection();refresh();return;}
    busy=true;const current=connection;let again=false;current.status='同步中';refresh();
    try {
      for(let attempt=0;attempt<3;attempt++) {
      const version=generation;
      const payload=current.dirty?{revision:current.revision,snapshot:await sharedSnapshot()}:null;
      const result=await request(current,payload?'PUT':'GET',payload);
      if(connection!==current)return;
      if(result.conflict||(!payload&&result.snapshot&&(generation!==version||current.dirty))) {
        const merged=L.rebaseShared(sharedBase||emptyShared(),sharedData,result.snapshot);
        if(merged.conflicts.length){conflict={...result,conflict:true};current.status='同一物品有其他裝置變更，請處理同步衝突';app.toast(current.status);showConflict();return;}
        applySharedSnapshot(merged.snapshot,{dirty:true});rememberSharedBase(result.snapshot);current.revision=result.revision;current.needsRead=false;
        again=true;continue;
      }
      if(payload){
        current.revision=result.revision;rememberSharedBase(result.snapshot||payload.snapshot);
        if(generation===version){current.dirty=false;if(result.snapshot)applySharedSnapshot(result.snapshot);}
      }
      else if(result.snapshot&&(result.revision!==current.revision||current.needsRead)) {
        rememberSharedBase(result.snapshot);applySharedSnapshot(result.snapshot);current.revision=result.revision;current.needsRead=false;
      } else if(!result.snapshot&&current.revision>0)throw new Error('共享空間已刪除，請中斷後重新建立');
      again=current.dirty;
      if(again)continue;
      break;
      }
      current.status=current.dirty?'本機變更待同步':'已同步';current.lastSyncedAt=Date.now();if(manual)app.toast(current.status);
      syncRetryCount=0;
    } catch(error) {again=false;if(connection===current)current.status=error.message+'；本機資料保留';if(manual||current.dirty)app.toast(error.message);if(![400,401,403,404,410,413,415].includes(error.status))retryPendingSync(current);}
    finally {busy=false;if(connection===current){persistConnection();if(again&&!conflict){clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(false),250);}}refresh();}
  }
  function showConflict() {
    const remote=conflict;if(!remote?.snapshot){app.toast('同步衝突，請稍後再試');return;}
    open('同步衝突',`<p>此裝置的共享資料：${counts(sharedData)}</p><p>雲端共享資料：${counts(L.validateSnapshot(remote.snapshot))}</p><p>合併時同識別碼採用雲端資料。採用雲端資料會取代此裝置尚未同步的共享變更，可先匯出共享備份。</p><div class="feature-actions">${button('conflictBackup','匯出共享備份')}${button('conflictMerge','合併並同步')}${button('conflictRemote','採用雲端資料')}</div>`,'conflict');
    $('conflictBackup').onclick=()=>downloadable(sharedData,'共享空間備份_'+app.today()+'.json');
    $('conflictMerge').onclick=caught(async()=>{applySharedSnapshot(L.mergeSnapshots(sharedData,remote.snapshot),{dirty:true});rememberSharedBase(remote.snapshot);connection.revision=remote.revision;conflict=null;dialog.close();await sync(true);});
    $('conflictRemote').onclick=caught(async()=>{
      const before=generation;rememberSharedBase(remote.snapshot);applySharedSnapshot(remote.snapshot);connection.revision=remote.revision;
      connection.dirty=generation!==before;connection.status=connection.dirty?'本機變更待同步':'已同步';
      connection.lastSyncedAt=Date.now();conflict=null;persistConnection();dialog.close();refresh();
    });
  }
  function sheet(item) {
    if(!item)return;
    $('btnSheetAddShared').hidden=app.sheetScope()==='shared';
    $('btnSheetPending').hidden=app.sheetScope()==='shared';
    const useBtn=$('btnSheetUseToday');
    if(useBtn){
      const canUse=app.sheetScope()==='local'&&item.usageState!=='pending';
      useBtn.hidden=!canUse;
      if(canUse){
        const uses=Number.isInteger(item.usageCount)&&item.usageCount>0?item.usageCount:0;
        const usedToday=item.lastUsedDate===app.today();
        $('btnSheetUseTodayText').textContent=usedToday?`再記一次使用（今日已打卡・累計 ${uses} 次）`:uses>0?`記錄今日使用 (+1) · 已用 ${uses} 次`:'記錄今日使用 (+1)';
        useBtn.classList.toggle('use-today-done',usedToday);
      }
    }
    const claimBtn=$('btnSheetClaim');
    if(claimBtn){
      const isShared=app.sheetScope()==='shared';
      claimBtn.hidden=!isShared;
      if(isShared){
        const me=editorIdentity();
        const claimedByMe=item.claimedBy?.id===me.id;
        $('btnSheetClaimText').textContent=claimedByMe?'取消認領':item.claimedBy?`改由我處理（目前：${item.claimedBy.name}）`:'我來處理';
        claimBtn.classList.toggle('claim-active',claimedByMe);
      }
    }
    const old=$('sheetLifecycleDetails');if(old)old.remove();
    const detail=document.createElement('div');detail.id='sheetLifecycleDetails';detail.className='feature-sheet-detail';
    const dateSource=item.dateSource==='legacy'?'未記錄':L.SOURCES[item.dateSource]||'未記錄';
    const parts=[`日期來源：${dateSource}`];
    const uses=Number.isInteger(item.usageCount)&&item.usageCount>0?item.usageCount:0;
    const price=typeof item.price==='number'&&Number.isFinite(item.price)&&item.price>0?item.price:0;
    if(uses>0||price>0){
      const costText=price>0&&uses>0?`・每次約 $${Math.round(price/uses)}`:price>0?`・購入 $${Math.round(price)}`:'';
      parts.push(`使用紀錄：累計 ${uses} 次${costText}`);
    }
    detail.textContent=parts.join(' ｜ ');
    $('sheetDetailsList').append(detail);
    $('sheetSharedEditor')?.remove();
    if(app.sheetScope()==='shared'){
      const editor=sharedEditorDetails(item);editor.id='sheetSharedEditor';$('sheetDetailsList').append(editor);
    }
  }
  let addingToShared=false;
  $('btnSheetAddShared').onclick=async()=>{
    if(addingToShared||app.sheetScope()!=='local')return;
    if(!connection){openShared();app.toast('請先建立或加入共享空間，再點擊「加入共享空間」');return;}
    const source=app.data().items.find(item=>item.id===app.activeId());if(!source)return;
    const room=connection,category=structuredClone(app.categories()[source.category]||{label:'其他',emoji:'📦',items:[]});
    const copy=structuredClone(source);if(copy.usageState==='pending'){copy.usageState='active';copy.startDate=app.today();copy.plannedStartDate=null;}copy.id=crypto.randomUUID();copy.createdAt=copy.updatedAt=Date.now();
    addingToShared=true;$('btnSheetAddShared').disabled=true;
    try {
      const prepared=await sharedSnapshot({items:[copy],settings:{}});
      if(connection!==room)throw new Error('共享空間已變更，請重新加入物品');
      mutateShared(data=>{
        const record=prepared.items[0],existing=sharedCategories()[copy.category];
        if(!existing||JSON.stringify(existing)!==JSON.stringify(category)) {
          const id='shared_'+crypto.randomUUID(),key='lifespan_tracker_custom_categories_v1',cats=JSON.parse(data.settings[key]||'{}');
          cats[id]=category;data.settings[key]=JSON.stringify(cats);record.category=id;
        }
        data.items.unshift(record);
      });
      app.closeSheet();app.toast('已加入共享空間，本機物品保留');
    } catch(error){app.toast(error.message);}
    finally {addingToShared=false;$('btnSheetAddShared').disabled=false;}
  };
  function sharedCategories() {
    const cats=structuredClone(window.DEFAULT_CATEGORIES||{other:{label:'其他'}});
    for(const key of SHARED_SETTINGS) {
      if(key===L.BOARD_SETTING_KEY)continue;
      let values;try {values=JSON.parse(sharedData.settings[key]||(key.includes('deleted')?'[]':'{}'));}catch {continue;}
      if(key.includes('deleted')){for(const id of values)delete cats[id];}
      else for(const [id,value] of Object.entries(values))cats[id]={...cats[id],...value};
    }
    return cats;
  }
  function saveSharedUI() {localStorage.setItem(SHARED_UI,JSON.stringify(sharedUI));renderShared();}
  const sharedSortLabels={custom:'自訂義順序',expiry_asc:'到期日 升冪',expiry_desc:'到期日 降冪',created_desc:'加入時間 降冪',created_asc:'加入時間 升冪',name_asc:'名稱'};
  function openSharedSort() {
    const ids=sharedData.items.map(item=>item.id);
    let order=[...new Set([...(sharedUI.order||[]).filter(id=>ids.includes(id)),...ids])];
    function render() {
      const options=$('sortModalOptionsList').cloneNode(true);
      options.removeAttribute('id');
      for(const card of options.querySelectorAll('[data-sort]')) {
        const mode=card.dataset.sort;
        delete card.dataset.sort;card.dataset.sharedSort=mode;
        card.classList.toggle('active',sharedUI.sort===mode);
        card.setAttribute('aria-pressed',String(sharedUI.sort===mode));
        const description=card.querySelector('.sort-card-desc');
        description.textContent=description.textContent.replaceAll('主頁','共享');
      }
      const nameOption=options.querySelector('[data-shared-sort="created_asc"]').cloneNode(true);
      nameOption.dataset.sharedSort='name_asc';nameOption.classList.toggle('active',sharedUI.sort==='name_asc');nameOption.setAttribute('aria-pressed',String(sharedUI.sort==='name_asc'));
      nameOption.querySelector('.sort-card-title').textContent=sharedSortLabels.name_asc;
      nameOption.querySelector('.sort-card-desc').textContent='依物品名稱排列共享物品';options.append(nameOption);
      const customSection=$('customOrderSection').cloneNode(true);customSection.removeAttribute('id');customSection.style.display=sharedUI.sort==='custom'?'block':'none';
      const customList=customSection.querySelector('.custom-order-items-list');customList.removeAttribute('id');
      customList.innerHTML=order.map((id,index)=>`<div class="order-item-row"><div class="order-item-left"><span class="order-rank-badge">${String(index+1).padStart(2,'0')}</span><span class="order-item-title">${esc(sharedData.items.find(item=>item.id===id)?.name||'')}</span></div><div class="order-item-actions"><button type="button" class="btn-move-order btn-move-up" data-shared-order="${index}" data-step="-1" aria-label="上移" ${index===0?'disabled':''}>▲</button><button type="button" class="btn-move-order btn-move-down" data-shared-order="${index}" data-step="1" aria-label="下移" ${index===order.length-1?'disabled':''}>▼</button></div></div>`).join('');
      open('排序方式與自訂順序',`<p class="modal-section-intro">選擇共享空間物品清單的排列依據與順序：</p>${options.outerHTML}${customSection.outerHTML}`,'sharedSort');
      dialog.querySelectorAll('[data-shared-sort]').forEach(el=>el.onclick=()=>{sharedUI.sort=el.dataset.sharedSort;sharedUI.order=order;saveSharedUI();render();});
      dialog.querySelectorAll('[data-shared-order]').forEach(el=>el.onclick=()=>{const index=Number(el.dataset.sharedOrder),next=index+Number(el.dataset.step);[order[index],order[next]]=[order[next],order[index]];sharedUI.order=order;saveSharedUI();render();});
    }
    render();
  }
  document.querySelectorAll('[data-shared-filter]').forEach(button=>button.onclick=()=>{sharedPillFilter=button.dataset.sharedFilter;renderShared();});
  $('sharedSort').onclick=openSharedSort;
  const sharedSettings=document.createElement('button');
  sharedSettings.type='button';sharedSettings.id='sharedSettingsButton';sharedSettings.setAttribute('aria-label','共享空間設定');sharedSettings.title='共享空間設定';
  sharedSettings.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="9" cy="18" r="2" fill="currentColor"/></svg>';
  sharedSettings.querySelector('svg').setAttribute('aria-hidden','true');
  const sharedSettingsLabel=document.createElement('span');sharedSettingsLabel.textContent='共享空間設定';sharedSettings.append(sharedSettingsLabel);
  const sharedCountSettings=document.createElement('div');sharedCountSettings.className='shared-count-settings';
  $('sharedSortCount').after(sharedCountSettings);sharedCountSettings.append(sharedSettings,$('sharedSort'));sharedSettings.onclick=openSharedSettings;
  function openSharedSettings() {
    cleanupSharedDeleted();
    const settingsRow=(source,id,title,description,icon)=>{
      const row=$(source).cloneNode(true);row.id=id;
      row.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
      row.querySelector('.settings-title').textContent=title;
      row.querySelector('.settings-desc').textContent=description;
      row.querySelector('.trash-badge-count')?.remove();
      if(icon)row.querySelector('.settings-icon').innerHTML=icon;
      return row.outerHTML;
    };
    const manage=settingsRow('btnOpenArchive','sharedSpaceManage','設定共享空間','管理共享空間與邀請碼',sharedSettings.querySelector('svg').outerHTML);
    const archive=settingsRow('btnOpenArchive','sharedArchivedRecords','已封存共享空間物品','永久封存不刪除，隨時可解除封存');
    const deleted=settingsRow('btnOpenRecentlyDeleted','sharedDeletedRecords','最近刪除共享空間物品','保留 7 天內刪除之物品，7 天後自動清除');
    const profile=settingsRow('sharedEditorProfileSettings','sharedEditorProfile','共享空間編輯人',editorProfile?.name||'自訂編輯人名稱與頭像',editorAvatar(editorProfile).outerHTML);
    const members=settingsRow('btnOpenArchive','sharedMembers','查看共享空間成員','查看成員與編輯人資訊','<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M21 21v-3a6 6 0 0 0-4-5.65"/></svg>');
    open('共享空間設定',`<div class="settings-group">${manage}${profile}${members}</div><div class="settings-group">${archive}${deleted}</div><div class="feature-actions">${button('sharedLiveSyncNow','立即同步')}</div>`,'sharedSettings');
    const syncTime=document.createElement('span');syncTime.id='sharedLastSyncTime';syncTime.setAttribute('aria-live','polite');
    $('sharedLiveSyncNow').append(syncTime);updateSharedSyncTime();
    $('sharedLiveSyncNow').onclick=()=>sync(true);
    $('sharedMembers').onclick=openSharedMembers;
    $('sharedEditorProfile').onclick=()=>editProfile(true);
    const deletedCount=sharedData.recentlyDeletedItems.length;
    if(deletedCount){const badge=document.createElement('span');badge.id='sharedTrashBadgeCount';badge.className='trash-badge-count';badge.textContent=deletedCount;badge.setAttribute('aria-label',`最近刪除 ${deletedCount} 項`);$('sharedDeletedRecords').querySelector('.settings-row-actions').prepend(badge);}
    $('sharedSpaceManage').onclick=openShared;
    $('sharedDeletedRecords').onclick=()=>openSharedRecords('deleted');
    $('sharedArchivedRecords').onclick=()=>openSharedRecords('archived');
  }
  async function openSharedMembers() {
    if(!connection){app.toast('請先建立或加入共享空間');return;}
    const current=connection;
    open('共享空間成員','<p id="sharedMembersStatus" role="status">正在載入成員…</p><div id="sharedMemberList"></div>'+button('sharedMembersBack','返回共享空間設定'),'sharedMembers');
    $('sharedMembersBack').onclick=openSharedSettings;
    try {
      const result=await request(current,'POST',{revision:current.revision,action:'registerMember'});
      if(connection!==current||!$('sharedMemberList'))return;
      $('sharedMembersStatus').textContent=`目前 ${result.members.length} 位成員（依裝置）`;
      for(const member of result.members){
        const row=document.createElement('div');row.className='shared-member-row';
        const avatar=document.createElement('button');avatar.type='button';avatar.className='shared-member-avatar';avatar.setAttribute('aria-label','查看 '+member.name+' 的頭貼');avatar.append(editorAvatar(member));
        avatar.onclick=()=>{open(member.name+' 的頭貼','<div id="sharedMemberPortrait"></div>'+button('sharedAvatarBack','返回成員列表'),'sharedMemberAvatar');const portrait=editorAvatar(member);portrait.classList.add('shared-member-portrait');$('sharedMemberPortrait').append(portrait);$('sharedAvatarBack').onclick=openSharedMembers;};
        const label=document.createElement('span');label.textContent=member.name+(member.isOwner?' · 建立者':member.legacy?' · 舊版成員':'');row.append(avatar,label);
        if(current.ownerToken&&!member.isOwner){const remove=document.createElement('button');remove.type='button';remove.className='feature-btn';remove.textContent='移除';remove.onclick=caught(async()=>{if(!confirm('確定移除「'+member.name+'」？此裝置將無法繼續存取共享空間。'))return;remove.disabled=true;try{const result=await request(current,'POST',{revision:current.revision,action:'removeMember',memberId:member.id});if(result.conflict)throw new Error('請同步後重新載入成員');current.needsRead=true;await openSharedMembers();app.toast('成員已移除');}finally{remove.disabled=false;}});row.append(remove);}
        $('sharedMemberList').append(row);
      }
    }catch(error){if($('sharedMembersStatus'))$('sharedMembersStatus').textContent='無法載入成員：'+error.message;}
  }
  function openSharedRecords(filter) {
    cleanupSharedDeleted();
    const room=connection,key=filter==='deleted'?'recentlyDeletedItems':'archivedItems';
    const records=connection?sharedData[key]:[];
    open(filter==='deleted'?'最近刪除共享空間物品':'已封存共享空間物品','<div id="sharedRecordList"></div>'+button('sharedRecordsBack','返回共享空間設定'),'sharedRecords');
    const list=$('sharedRecordList');
    if(!records.length){const empty=document.createElement('p');empty.textContent=filter==='deleted'?'尚無最近刪除的共享物品':'尚無封存的共享物品';list.append(empty);}
    for(const item of records) {
      const row=document.createElement('button');row.type='button';row.className='shared-record-row';
      const timestamp=filter==='deleted'?item.deletedAt:item.archivedAt;
      const date=timestamp?new Date(timestamp).toLocaleDateString('zh-TW'):'';
      row.innerHTML=`<span class="shared-record-icon" aria-hidden="true">${sharedIcon(item)}</span><span class="shared-record-copy"><span class="shared-record-name">${esc(item.name)}</span><span class="shared-record-meta">${esc(sharedCategories()[item.category]?.label||'其他')} · ${filter==='deleted'?'已刪除':'已封存'}${date?' · '+esc(date):''}</span></span><span class="shared-record-chevron" aria-hidden="true">›</span>`;
      row.setAttribute('aria-label','查看'+(filter==='deleted'?'已刪除':'封存')+'共享物品 '+item.name);
      const operator=document.createElement('span');operator.className='shared-record-meta shared-operation';operator.textContent=sharedOperationText(item,filter);row.querySelector('.shared-record-copy').append(operator);
      row.onclick=()=>{if(connection!==room){app.toast('共享空間已變更');openSharedSettings();return;}openSharedRecord(item,filter);};list.append(row);
    }
    $('sharedRecordsBack').onclick=openSharedSettings;
  }
  $('sharedCleanExpired').onclick=cleanExpiredShared;
  $('btnAddSharedEmpty').onclick=()=>openSharedItem();
  function cleanExpiredShared() {
    const room=connection;
    const expired=sharedData.items.filter(item=>item.usageState!=='pending'&&app.metrics(item).hasEndDate&&app.metrics(item).status==='expired');
    if(!room||!expired.length)return;
    confirmShared('清除已過期共享物品',`將 ${expired.length} 項已過期物品移至共享空間的「最近刪除」？`,()=>{
      if(connection!==room)throw new Error('共享空間已變更，請重新操作');
      const now=Date.now(),expiredIds=new Set(expired.map(item=>item.id));
      mutateShared(data=>{
        const moved=data.items.filter(item=>expiredIds.has(item.id)&&item.usageState!=='pending'&&app.metrics(item).hasEndDate&&app.metrics(item).status==='expired');
        if(!moved.length)throw new Error('共享物品狀態已變更，請重新操作');
        data.items=data.items.filter(item=>!expiredIds.has(item.id));
        data.recentlyDeletedItems.unshift(...moved.map(item=>({...item,deletedAt:now})));
      });
      app.toast(`已將 ${expired.length} 項過期共享物品移至最近刪除`);
    });
  }
  function renderShared() {
    const connected=!!connection,cats=sharedCategories(),filter='active';
    const allItems=sharedData.items;
    const expiredCount=allItems.filter(item=>app.metrics(item).hasEndDate&&app.metrics(item).status==='expired').length;
    const urgentCount=allItems.filter(item=>app.metrics(item).hasEndDate&&app.metrics(item).status==='urgent').length;
    $('sharedPillCountAll').textContent=allItems.length;
    $('sharedPillCountUrgent').textContent=urgentCount;
    $('sharedPillCountExpired').textContent=expiredCount;
    document.querySelectorAll('[data-shared-filter]').forEach(button=>button.classList.toggle('active',button.dataset.sharedFilter===sharedPillFilter));
    $('sharedCleanExpired').hidden=!expiredCount;
    const icon=$('sharedNoticeIconWrapper');
    if(expiredCount){
      icon.className='notice-icon-wrapper expired';
      icon.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
      $('sharedNoticeTitle').innerHTML=urgentCount?`有 <span class="notice-num expired">${expiredCount}</span> 項已過期、<span class="notice-num urgent">${urgentCount}</span> 項即將到期`:`有 <span class="notice-num expired">${expiredCount}</span> 項已過期`;
    }else if(urgentCount){
      icon.className='notice-icon-wrapper warning';
      icon.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
      $('sharedNoticeTitle').innerHTML=`有 <span class="notice-num urgent">${urgentCount}</span> 項即將到期`;
    }else{
      icon.className='notice-icon-wrapper';
      icon.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      $('sharedNoticeTitle').textContent='今天都在週期內';
    }
    $('sharedSortLabel').textContent=sharedSortLabels[sharedUI.sort]||sharedSortLabels.expiry_asc;
    let list=allItems;
    if(sharedPillFilter==='urgent')list=list.filter(item=>app.metrics(item).hasEndDate&&app.metrics(item).status==='urgent');
    else if(sharedPillFilter==='expired')list=list.filter(item=>app.metrics(item).hasEndDate&&app.metrics(item).status==='expired');
    const query=sharedSearch.trim().toLocaleLowerCase();
    list=list.filter(x=>!query||[x.name,x.location,x.notes,cats[x.category]?.label].join(' ').toLocaleLowerCase().includes(query));
    list=app.sortShared(list,sharedUI.sort,sharedUI.order||[]);
    $('sharedSortCount').textContent=sharedPillFilter==='urgent'?`將到期 共 ${list.length} 項物品`:sharedPillFilter==='expired'?`已過期 共 ${list.length} 項物品`:`共 ${list.length} 項物品`;
    const grid=$('sharedItemsGrid');grid.classList.toggle('shared-list-mode',sharedUI.view==='list'||document.documentElement.dataset.screenFit==='tablet');grid.replaceChildren();
    for(const item of list) {
      if(filter==='active') {
        const card=app.sharedCard(item,sharedIcon(item),cats[item.category]?.label||'其他');
        if(item.createdBy){const avatar=editorAvatar(item.createdBy);avatar.title='建立人：'+(item.createdBy.name||'未命名編輯人');avatar.setAttribute('aria-label',avatar.title);avatar.classList.add('shared-card-editor');card.append(avatar);}
        if(item.claimedBy){const claim=document.createElement('div');claim.className='shared-card-claim';claim.append(editorAvatar(item.claimedBy,'shared-editor-avatar shared-claim-avatar'));const claimText=document.createElement('span');claimText.textContent=`由 ${item.claimedBy.name} 處理`;claim.append(claimText);card.querySelector('.card-summary')?.append(claim);}
        const operator=document.createElement('div');operator.className='shared-operation';operator.textContent=sharedOperationText(item);card.querySelector('.card-summary')?.append(operator);
        card.classList.add('shared-item-card');card.dataset.sharedId=item.id;card.setAttribute('aria-label','管理共享物品 '+item.name);grid.append(card);continue;
      }
      const card=document.createElement('article');card.className='ios-item-card shared-item-card';card.dataset.sharedId=item.id;card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','管理共享物品 '+item.name);
      const status=window.getItemStatusConfig(item,app.today());
      const icon=item.image?`<img src="${esc(item.image)}" class="card-thumb-img" alt="${esc(item.name)}">`:window.getItemIcon(item,window.DEFAULT_CATEGORIES?.[item.category]?null:cats[item.category]?.emoji||'📦');
      const metric=filter==='archived'?({used:'已用完',discarded:'已丟棄'}[item.completionStatus]||'已封存'):filter==='deleted'?'已刪除':filter==='pending'?'待用 · '+(item.plannedStartDate||'未設定開始日'):status.text;
      card.innerHTML=`<div class="card-summary"><div class="card-top-row"><div class="card-icon-box">${icon}</div><span class="card-category-tag">${esc(cats[item.category]?.label||item.category||'其他')}</span></div><div class="card-item-title">${esc(item.name)}</div><div class="card-status-progress"><div class="card-metric-sub ${status.subMetricClass}">${esc(metric)}</div>${filter==='active'?`<div class="card-progress-bar progress-bar-container"><div class="card-progress-fill progress-bar-fill ${status.progressClass}" style="width:${status.width};background-color:${status.color}"></div></div>`:''}</div><div class="shared-card-date">${item.endDate?'到期 '+esc(item.endDate):'未設定到期日'}${item.location?' · '+esc(item.location):''}</div>${item.notes?`<div class="card-note-preview">${esc(item.notes)}</div>`:''}</div>`;
      app.bindCard(card,item.id,()=>filter==='archived'||filter==='deleted'?openSharedRecord(item,filter):app.openSharedSheet(item.id));
      const operator=document.createElement('div');operator.className='shared-operation';operator.textContent=sharedOperationText(item,filter);card.querySelector('.card-summary')?.append(operator);
      card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();filter==='archived'||filter==='deleted'?openSharedRecord(item,filter):app.openSharedSheet(item.id);}};grid.append(card);
    }
    $('sharedEmpty').hidden=list.length>0;
    $('sharedEmpty').style.display=list.length?'none':'flex';
    $('sharedEmptyTitle').textContent=!connected?'建立屬於你們的共享空間':query?'沒有符合條件的物品':sharedPillFilter==='urgent'?'目前沒有將到期的共享物品':sharedPillFilter==='expired'?'目前沒有已過期的共享物品':'尚無共享物品';
    $('sharedEmptyDescription').textContent=!connected?'建立新空間，或使用邀請碼加入家人的空間。':query?'試試其他名稱或分類。':'點擊「＋」新增物品，和家人一起管理。';
    app.resizePage();
  }
  function quickShared(text) {
    const parsed=window.parseNaturalInput(text,new Date(),structuredClone(sharedData.items),null);
    if(!parsed?.success){app.toast('請輸入共享物品名稱');return;}
    window.openNlpConfirmModal({...parsed,destination:'shared'});
  }
  let editorRoom=null,editorRecord=null,resetConfirmation=null;
  function prepareSharedEditor() {
    if(!connection){openShared();app.toast('請先建立或加入共享空間');return false;}
    editorRoom=connection;editorRecord=null;
    return true;
  }
  function sharedIcon(item,imageClass='card-thumb-img') {
    if(item.image)return `<img src="${esc(item.image)}" class="${esc(imageClass)}" alt="${esc(item.name||'物品')}">`;
    const cats=sharedCategories();
    return window.getItemIcon(item,window.DEFAULT_CATEGORIES?.[item.category]?null:cats[item.category]?.emoji||'📦');
  }
  function openSharedPicker(entry) {
    open(entry.detail?'選擇細項':'選擇分類','<div class="icon-picker-options" role="listbox" aria-labelledby="featureDialogTitle"></div>','sharedPicker');
    const list=dialog.querySelector('[role="listbox"]');
    for(const option of entry.select.options) {
      const row=document.createElement('button');row.type='button';row.className='icon-picker-option';row.setAttribute('role','option');row.disabled=option.disabled;
      row.setAttribute('aria-selected',String(option.selected));row.tabIndex=option.selected?0:-1;
      const icon=sharedIcon({category:entry.detail?entry.category.value:option.value,subCategory:entry.detail?option.value:''});
      row.innerHTML=`<span>${icon}</span><span>${esc(option.textContent.replace(/^➕\s*/,''))}</span><span class="icon-picker-check" aria-hidden="true">${option.selected?'✓':''}</span>`;
      row.onclick=()=>{entry.select.value=option.value;dialog.close().then(()=>{entry.select.dispatchEvent(new Event('input',{bubbles:true}));entry.select.dispatchEvent(new Event('change',{bubbles:true}));window.syncIconPickers?.();});};
      list.append(row);
    }
    list.onkeydown=event=>{const rows=[...list.querySelectorAll('button:not(:disabled)')];let index=rows.indexOf(document.activeElement);if(event.key==='ArrowDown')index=(index+1)%rows.length;else if(event.key==='ArrowUp')index=(index-1+rows.length)%rows.length;else if(event.key==='Home')index=0;else if(event.key==='End')index=rows.length-1;else return;event.preventDefault();rows.forEach((row,i)=>row.tabIndex=i===index?0:-1);rows[index]?.focus();};
    const selected=list.querySelector('[aria-selected="true"]')||list.querySelector('button');selected?.focus();selected?.scrollIntoView({block:'nearest'});
  }
  function openSharedItem(input={}) {
    if(!connection){if(!dialog.open||dialogPurpose!=='shared')openShared();return;}
    if($('itemModal').style.display==='flex'&&!Object.keys(input).length)return;
    editorRoom=connection;
    const existing=sharedData.items.find(x=>x.id===(input.targetId||input.id));
    editorRecord=existing?structuredClone(existing):null;
    if(existing)app.openSharedEditor({...existing,...input,id:existing.id});
    else if(Object.keys(input).length)app.openSharedEditor({...input,id:'',endDate:input.expiryDate||input.endDate||null,packageEndDate:input.expiryDate||input.endDate||null,hasEndDate:!!(input.expiryDate||input.endDate),dateSource:input.isEstimated||input.autoInferred?.hasEndDate?'estimated':input.expirySource==='package'?'package':'manual',reminderType:input.reminderType||'none',history:[],startDate:input.startDate||app.today()});
    else app.openSharedEditor(null);
  }
  function saveSharedItem(record) {
    if(record.usageState==='pending'){record={...record,usageState:'active',startDate:record.startDate||app.today(),plannedStartDate:null};}
    if(connection!==editorRoom)throw new Error('共享空間已變更，請重新開啟物品');
    const current=sharedData.items.find(x=>x.id===record.id);
    if(editorRecord&&JSON.stringify(current)!==JSON.stringify(editorRecord))throw new Error('此物品已在其他裝置變更，請重新開啟');
    mutateShared(data=>{const isNew=!current;const next={...current,...record,history:current?.history||[],createdAt:current?.createdAt||Date.now(),updatedAt:Date.now()};const index=data.items.findIndex(x=>x.id===next.id);if(index<0)data.items.unshift(next);else data.items[index]=next;if(isNew)pushSharedBoardActivity(data,`${editorIdentity().name} 新增了「${next.name}」`);});
    editorRecord=structuredClone(sharedData.items.find(x=>x.id===record.id));
  }
  function confirmShared(title,message,action) {
    open(title,`<p>${esc(message)}</p><div class="feature-actions">${button('sharedConfirmCancel','取消')}${button('sharedConfirmApply','確認')}</div>`,'sharedConfirm');
    $('sharedConfirmCancel').onclick=()=>dialog.close();
    $('sharedConfirmApply').onclick=caught(()=>{action();dialog.close();});
  }
  function sharedAction(action,id=app.activeId()) {
    const room=connection,item=sharedData.items.find(x=>x.id===id);if(!room||!item)return;
    const content=record=>{if(!record)return null;const copy={...record};for(const key of ['createdBy','createdByAt','createdBySource','lastEditedBy','lastEditedAt','lastEditedBySource'])delete copy[key];return JSON.stringify(copy);};
    const ensure=()=>{if(connection!==room)throw new Error('共享空間已變更');if(content(sharedData.items.find(x=>x.id===id))!==content(item))throw new Error('物品已在其他裝置變更，請重新開啟');};
    const update=change=>{ensure();mutateShared(data=>{const record=data.items.find(x=>x.id===id);change(record,data);record.updatedAt=Date.now();});};
    const finish=()=>{app.closeSheet();if($('itemModal').style.display==='flex'&&app.editorScope()==='shared')app.closeEditor();};
    if(action==='edit'){app.closeSheet();openSharedItem(item);return;}

    if(action==='duplicate') {
      ensure();mutateShared(data=>{const cloned=structuredClone(item);cloned.id=crypto.randomUUID();cloned.name+=' (複製)';cloned.createdAt=cloned.updatedAt=Date.now();cloned.history=[];cloned.openedDate=null;cloned.snoozedUntil=null;cloned.dateSource='manual';if(cloned.usageState!=='pending'){cloned.startDate=app.today();if(cloned.hasEndDate)cloned.endDate=L.offset(app.today(),parseInt(cloned.durationDays,10)||180);}else{cloned.startDate=null;cloned.durationDays=null;}cloned.packageEndDate=cloned.endDate;data.items.unshift(L.normalize(cloned));});finish();app.toast('已複製共享物品');return;
    }
    if(action==='pending')return;
    if(action==='start') {
      const start=item.plannedStartDate||app.today();
      if(start>app.today()){app.toast('開始日期尚未到，可在「編輯物品資訊」修改');return;}
      if(item.endDate&&item.endDate<start){app.toast('到期日期早於開始日期，請先修改');return;}
      update(record=>{record.usageState='active';record.startDate=start;record.plannedStartDate=null;if(record.openedShelfDays&&!record.openedDate)record.openedDate=app.today();record.durationDays=record.endDate?Math.max(1,Math.round((Date.parse(record.endDate)-Date.parse(start))/86400000)):null;L.normalize(record);});sharedUI.filter='active';saveSharedUI();finish();app.toast('已開始使用');return;
    }
    if(action==='reset') {
      if(!resetConfirmation||resetConfirmation.id!==id||resetConfirmation.until<Date.now()||!$('btnSheetReset').classList.contains('confirm-active')) {resetConfirmation={id,until:Date.now()+4000};$('btnSheetResetText').textContent='確定重設？再次點擊確認';$('btnSheetReset').classList.add('confirm-active');app.toast('請再次點擊以確認重設週期');setTimeout(()=>{if(resetConfirmation?.id===id&&resetConfirmation.until<=Date.now()){resetConfirmation=null;if(app.sheetScope()==='shared'&&app.activeId()===id){$('btnSheetResetText').textContent='重設週期';$('btnSheetReset').classList.remove('confirm-active');}}},4000);return;}
      resetConfirmation=null;
      update((record,data)=>{record.history=[...(record.history||[]),{resetDate:app.today(),daysUsed:app.metrics(record).elapsedDays,note:'定期換新/重新開始'}];record.startDate=app.today();if(record.hasEndDate)record.endDate=L.offset(app.today(),Number(record.durationDays)||180);record.packageEndDate=record.endDate;record.openedDate=record.openedShelfDays?app.today():null;record.dateSource='manual';record.snoozedUntil=null;delete record.claimedBy;delete record.claimedAt;L.normalize(record);pushSharedBoardActivity(data,`${editorIdentity().name} 重設了「${record.name}」週期`);});finish();app.toast('已重設共享物品週期');
      return;
    }
    if(action==='claim') {
      const me=editorIdentity();
      const unclaim=item.claimedBy?.id===me.id;
      update((record,data)=>{
        if(unclaim){delete record.claimedBy;delete record.claimedAt;}
        else {record.claimedBy=me;record.claimedAt=Date.now();pushSharedBoardActivity(data,`${me.name} 認領處理「${record.name}」`);}
      });
      finish();app.toast(unclaim?'已取消認領':`已標記由你處理「${item.name}」`);
      return;
    }
    if(['archive','delete'].includes(action)) {
      const deleting=action==='delete';
      confirmShared(deleting?'刪除物品':'封存物品',deleting?`將「${item.name}」移至最近刪除？`:`確定將「${item.name}」保存至封存紀錄？`,()=>{update((record,data)=>{data.items=data.items.filter(x=>x.id!==id);if(deleting)data.recentlyDeletedItems.unshift({...record,deletedAt:Date.now()});else data.archivedItems.unshift({...record,archivedAt:Date.now()});});finish();app.toast(deleting?'已移至共享最近刪除':'已保存至共享封存紀錄');});
    }
  }
  const sharedCommands={btnSheetEdit:'edit',btnSheetReset:'reset',btnSheetDuplicate:'duplicate',btnSheetPending:'pending',btnSheetStart:'start',btnSheetArchive:'archive',btnSheetDelete:'delete',btnSheetClaim:'claim'};
  document.addEventListener('click',event=>{
    const control=event.target.closest('button');if(!control)return;
    if(control.id==='btnModalDeleteItem'&&app.editorScope()==='shared'&&$('itemModal').style.display==='flex'){event.preventDefault();event.stopImmediatePropagation();sharedAction('delete',app.editorId());return;}
    if(app.sheetScope()!=='shared'||$('actionSheet').style.display!=='flex'||!sharedCommands[control.id])return;
    event.preventDefault();event.stopImmediatePropagation();try{sharedAction(sharedCommands[control.id]);}catch(error){app.toast(error.message);}
  },true);
  function openSharedRecord(item,filter) {
    const room=connection;
    open('共享物品紀錄',`<h3>${esc(item.name)}</h3><p>${esc(item.location||'')} ${esc(item.notes||'')}</p><p>${filter==='deleted'?'刪除':'封存'}時間：${new Date(item.deletedAt||item.archivedAt).toLocaleString('zh-TW',{hour12:false})}</p>${button('sharedRecordRestore','還原至共享物品')}${button('sharedRecordBack','返回清單')}`,'sharedRecord');
    const operator=document.createElement('p');operator.className='shared-operation';operator.textContent=sharedOperationText(item,filter);
    $('sharedRecordRestore').before(operator,sharedEditorDetails(item));
    $('sharedRecordBack').onclick=()=>openSharedRecords(filter);
    $('sharedRecordRestore').onclick=caught(()=>{if(connection!==room)throw new Error('共享空間已變更');mutateShared(data=>{const list=filter==='deleted'?data.recentlyDeletedItems:data.archivedItems,index=list.findIndex(x=>x.id===item.id);if(index<0)throw new Error('紀錄已變更');const [record]=list.splice(index,1);for(const key of ['deletedAt','archivedAt','completedAt','completionStatus'])delete record[key];record.updatedAt=Date.now();data.items.unshift(record);});dialog.close();});
  }
  function openSharedCategories() {
    const room=connection,cats=sharedCategories();
    open('共享分類',`<p>${Object.values(cats).map(x=>esc(x.label)).join(' · ')}</p><label>新增共享分類<input id="sharedCategoryName" maxlength="60" placeholder="例如：公共備品"></label>${button('sharedCategoryAdd','新增分類')}`,'sharedCategories');
    $('sharedCategoryAdd').onclick=caught(()=>{if(connection!==room)throw new Error('共享空間已變更');const name=$('sharedCategoryName').value.trim();if(!name)throw new Error('請輸入分類名稱');const id='shared_'+crypto.randomUUID();mutateShared(data=>{const key='lifespan_tracker_custom_categories_v1',cats=JSON.parse(data.settings[key]||'{}');cats[id]={label:name,emoji:'📦',items:[]};data.settings[key]=JSON.stringify(cats);});app.selectSharedCategory(id);openSharedCategories();});
  }
  // ==========================================
  // 共享空間頂部單行留言板與互動
  // ==========================================
  const BOARD_QUICK_PHRASES=['辛苦了','我來處理','我明天吃','已換好','謝謝'];
  const BOARD_RECENT_LIMIT=8;
  let boardActiveTab='recent', pendingDeleteBoardId='', pendingDeleteBoardTimer=null;
  function deleteSharedBoardMessage(msgId) {
    if(!connection||!msgId)return false;
    let removed=false;
    mutateShared(data=>{
      const before=(data.boardMessages||[]).length;
      data.boardMessages=(data.boardMessages||[]).filter(m=>m.id!==msgId);
      removed=data.boardMessages.length<before;
    });
    if(removed)app.toast('已刪除留言');
    return removed;
  }
  function pushSharedBoardActivity(data,text) {
    const clean=String(text||'').trim().slice(0,120);
    if(!clean)return;
    data.boardMessages=Array.isArray(data.boardMessages)?data.boardMessages:[];
    data.boardMessages.unshift({id:crypto.randomUUID(),type:'activity',text:clean,author:editorIdentity(),createdAt:Date.now(),likes:[]});
    if(data.boardMessages.length>50)data.boardMessages.length=50;
  }
  function postSharedBoardNote(text) {
    if(!connection){openShared();app.toast('請先建立或加入共享空間');return false;}
    const clean=String(text||'').trim().slice(0,120);
    if(!clean){app.toast('請輸入留言內容');return false;}
    mutateShared(data=>{
      data.boardMessages=Array.isArray(data.boardMessages)?data.boardMessages:[];
      data.boardMessages.unshift({id:crypto.randomUUID(),type:'note',text:clean,author:editorIdentity(),createdAt:Date.now(),likes:[]});
      if(data.boardMessages.length>50)data.boardMessages.length=50;
    });
    return true;
  }
  function toggleSharedBoardLike(msgId) {
    if(!connection||!msgId)return;
    const me=editorIdentity().id;
    mutateShared(data=>{
      const target=(data.boardMessages||[]).find(m=>m.id===msgId);
      if(!target)return;
      const likes=Array.isArray(target.likes)?[...target.likes]:[];
      const idx=likes.indexOf(me);
      if(idx>=0)likes.splice(idx,1);else if(likes.length<64)likes.push(me);
      target.likes=likes;
    });
  }
  function formatBoardTime(ts) {
    if(!Number.isFinite(ts)||ts<=0)return '';
    const d=new Date(ts), now=new Date();
    const sameDay=d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()&&d.getDate()===now.getDate();
    return sameDay
      ? d.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false})
      : d.toLocaleDateString('zh-TW',{month:'numeric',day:'numeric'})+' '+d.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false});
  }
  function renderSharedBoardBar() {
    const bar=$('sharedBoardBar');if(!bar)return;
    if(!connection){bar.hidden=true;return;}
    bar.hidden=false;
    const list=Array.isArray(sharedData.boardMessages)?sharedData.boardMessages:[];
    const latest=list[0]||null;
    const avatarWrap=$('sharedBoardAvatar'), textEl=$('sharedBoardText'), likeBtn=$('sharedBoardQuickLike'), likeCount=$('sharedBoardLikeCount');
    if(latest){
      avatarWrap.replaceChildren(editorAvatar(latest.author,'shared-editor-avatar shared-board-mini-avatar'));
      textEl.textContent=latest.type==='note'?`${latest.author?.name||'成員'}：${latest.text}`:latest.text;
      const me=editorIdentity().id;
      const liked=Array.isArray(latest.likes)&&latest.likes.includes(me);
      const count=Array.isArray(latest.likes)?latest.likes.length:0;
      likeBtn.classList.toggle('liked',liked);
      likeBtn.setAttribute('aria-pressed',String(liked));
      likeBtn.setAttribute('aria-label',liked?'取消致意':'致意最新留言');
      likeCount.hidden=count===0;
      likeCount.textContent=String(count);
    } else {
      avatarWrap.replaceChildren();
      textEl.textContent='留言板：留一句話給空間成員';
      likeBtn.classList.remove('liked');
      likeBtn.setAttribute('aria-pressed','false');
      likeBtn.setAttribute('aria-label','開啟留言板');
      likeCount.hidden=true;
    }
    if(dialog.open&&dialogPurpose==='sharedBoard')renderSharedBoardList();
  }
  function renderSharedBoardList() {
    const container=$('sharedBoardList');if(!container)return;
    const all=Array.isArray(sharedData.boardMessages)?sharedData.boardMessages:[];
    const recent=all.slice(0,BOARD_RECENT_LIMIT);
    const history=all.slice(BOARD_RECENT_LIMIT);
    const tabRecent=$('boardTabRecent'), tabHistory=$('boardTabHistory');
    if(tabRecent){tabRecent.textContent=`最新留言 (${recent.length})`;tabRecent.classList.toggle('active',boardActiveTab==='recent');tabRecent.setAttribute('aria-selected',String(boardActiveTab==='recent'));}
    if(tabHistory){tabHistory.textContent=`歷史紀錄 (${history.length})`;tabHistory.classList.toggle('active',boardActiveTab==='history');tabHistory.setAttribute('aria-selected',String(boardActiveTab==='history'));}
    const composer=$('sharedBoardComposer');
    if(composer)composer.hidden=boardActiveTab!=='recent';
    const list=boardActiveTab==='history'?history:recent;
    const me=editorIdentity().id;
    const emptyText=boardActiveTab==='history'
      ? '超過 8 則的留言會自動收納在這裡。'
      : '還沒有留言，留一句簡短的話或點選上方快捷語吧。';
    container.innerHTML=list.length?list.map(msg=>{
      const liked=Array.isArray(msg.likes)&&msg.likes.includes(me);
      const count=Array.isArray(msg.likes)?msg.likes.length:0;
      const confirming=pendingDeleteBoardId===msg.id;
      const confirmBar=confirming
        ? `<div class="board-delete-confirm"><span>確定刪除此則留言？</span><div class="board-delete-confirm-actions"><button type="button" class="board-confirm-cancel" data-del-cancel="${esc(msg.id)}">取消</button><button type="button" class="board-confirm-apply" data-del-confirm="${esc(msg.id)}">確認刪除</button></div></div>`
        : '';
      return `<div class="board-msg-row ${msg.type==='activity'?'is-activity':''} ${confirming?'is-confirming-delete':''}" data-msg-id="${esc(msg.id)}"><div class="board-msg-main"><div class="board-msg-avatar"></div><div class="board-msg-body"><div class="board-msg-meta"><span class="board-msg-author">${esc(msg.author?.name||'成員')}</span><span class="board-msg-time">${esc(formatBoardTime(msg.createdAt))}</span></div><div class="board-msg-text">${esc(msg.text)}</div></div><div class="board-msg-actions"><button type="button" class="board-msg-like ${liked?'liked':''}" data-like-msg="${esc(msg.id)}" aria-pressed="${liked}" aria-label="${liked?'取消致意':'致意'}"><svg width="14" height="14" viewBox="0 0 24 24" fill="${liked?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>${count?`<span>${count}</span>`:''}</button><button type="button" class="board-msg-del ${confirming?'active':''}" data-del-msg="${esc(msg.id)}" aria-label="刪除此則留言" title="刪除此則留言"><svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></div></div>${confirmBar}</div>`;
    }).join(''):`<p class="board-empty-hint">${emptyText}</p>`;
    list.forEach(msg=>{
      const slot=container.querySelector(`[data-msg-id="${CSS.escape(msg.id)}"] .board-msg-avatar`);
      if(slot)slot.replaceChildren(editorAvatar(msg.author));
    });
    container.querySelectorAll('[data-like-msg]').forEach(btn=>{
      btn.onclick=()=>{toggleSharedBoardLike(btn.dataset.likeMsg);renderSharedBoardList();};
    });
    container.querySelectorAll('[data-del-msg]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.dataset.delMsg;
        clearTimeout(pendingDeleteBoardTimer);
        if(pendingDeleteBoardId===id){pendingDeleteBoardId='';renderSharedBoardList();return;}
        pendingDeleteBoardId=id;
        pendingDeleteBoardTimer=setTimeout(()=>{if(pendingDeleteBoardId===id){pendingDeleteBoardId='';renderSharedBoardList();}},5000);
        renderSharedBoardList();
      };
    });
    container.querySelectorAll('[data-del-cancel]').forEach(btn=>{
      btn.onclick=()=>{clearTimeout(pendingDeleteBoardTimer);pendingDeleteBoardId='';renderSharedBoardList();};
    });
    container.querySelectorAll('[data-del-confirm]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.dataset.delConfirm;
        clearTimeout(pendingDeleteBoardTimer);pendingDeleteBoardId='';
        deleteSharedBoardMessage(id);
        renderSharedBoardList();
      };
    });
  }
  function openSharedBoard() {
    if(!connection){openShared();return;}
    boardActiveTab='recent';pendingDeleteBoardId='';clearTimeout(pendingDeleteBoardTimer);
    const chips=BOARD_QUICK_PHRASES.map(p=>`<button type="button" class="board-quick-chip" data-board-phrase="${esc(p)}">${esc(p)}</button>`).join('');
    open('空間留言板',`<div class="board-tabs" role="tablist" aria-label="留言板分頁"><button type="button" id="boardTabRecent" class="board-tab-btn active" role="tab" aria-selected="true">最新留言 (0)</button><button type="button" id="boardTabHistory" class="board-tab-btn" role="tab" aria-selected="false">歷史紀錄 (0)</button></div><div id="sharedBoardComposer"><div class="board-quick-row">${chips}</div><form id="sharedBoardForm" class="board-input-row"><input id="sharedBoardInput" type="text" maxlength="120" autocomplete="off" placeholder="留一句簡短的話給成員…"><button type="submit" class="feature-button board-send-btn">送出</button></form></div><div id="sharedBoardList" class="board-msg-list"></div>`,'sharedBoard');
    $('boardTabRecent').onclick=()=>{boardActiveTab='recent';renderSharedBoardList();};
    $('boardTabHistory').onclick=()=>{boardActiveTab='history';renderSharedBoardList();};
    renderSharedBoardList();
    dialog.querySelectorAll('[data-board-phrase]').forEach(btn=>{
      btn.onclick=()=>{if(postSharedBoardNote(btn.dataset.boardPhrase))renderSharedBoardList();};
    });
    $('sharedBoardForm').onsubmit=e=>{
      e.preventDefault();
      const input=$('sharedBoardInput');
      if(postSharedBoardNote(input.value)){input.value='';renderSharedBoardList();}
    };
  }
  if($('sharedBoardPreview'))$('sharedBoardPreview').onclick=openSharedBoard;
  if($('sharedBoardQuickLike'))$('sharedBoardQuickLike').onclick=()=>{
    const latest=(sharedData.boardMessages||[])[0];
    if(!latest){openSharedBoard();return;}
    toggleSharedBoardLike(latest.id);
    app.toast('已送出致意');
  };

  // ==========================================
  // 主頁成長樹苗、節日花朵與每日澆水提醒
  // ==========================================
  const B=window.ExpiryBotanical;
  const BOTANICAL_DEV_KEY='lifespan_botanical_dev_v1';
  let lastTransitionShown='', lastRenderedDay='', waterFxTimer=null;
  function loadBotanicalDev() {
    const raw=read(BOTANICAL_DEV_KEY,null);
    return {unlocked:!!raw?.unlocked,unlimited:!!raw?.unlimited};
  }
  function saveBotanicalDev(next) {
    localStorage.setItem(BOTANICAL_DEV_KEY,JSON.stringify({unlocked:!!next?.unlocked,unlimited:!!next?.unlimited}));
  }
  function renderBotanicalDev() {
    const dev=loadBotanicalDev();
    const group=$('groupBotanicalDev'), sw=$('toggleUnlimitedWatering'), desc=$('settingsUnlimitedWaterDesc');
    if(group)group.hidden=!dev.unlocked;
    if(sw)sw.checked=dev.unlocked&&dev.unlimited;
    if(desc)desc.textContent=dev.unlimited?'已開啟：每次點擊植物都會立即推進 1 天成長':'開啟後可不限次數點擊植物推進成長';
  }
  let versionTapCount=0, versionTapTimer=null;
  if($('appVersionBadge')){
    $('appVersionBadge').style.cursor='pointer';
    $('appVersionBadge').onclick=()=>{
      versionTapCount++;
      clearTimeout(versionTapTimer);
      versionTapTimer=setTimeout(()=>{versionTapCount=0;},2500);
      if(versionTapCount>=7){
        versionTapCount=0;clearTimeout(versionTapTimer);
        const cur=loadBotanicalDev();
        const next=cur.unlocked?{unlocked:false,unlimited:false}:{unlocked:true,unlimited:cur.unlimited};
        saveBotanicalDev(next);
        renderBotanicalDev();
        if(next.unlocked)$('groupBotanicalDev')?.scrollIntoView({behavior:'smooth',block:'nearest'});
        app.toast(next.unlocked?'已開啟植物測試選項':'已隱藏植物測試選項');
      }
    };
  }
  if($('toggleUnlimitedWatering'))$('toggleUnlimitedWatering').onchange=e=>{
    const cur=loadBotanicalDev();
    saveBotanicalDev({unlocked:cur.unlocked,unlimited:e.target.checked});
    renderBotanicalDev();
    app.toast(e.target.checked?'已開啟無限澆水測試模式':'已關閉無限澆水測試模式');
  };
  if($('btnResetTodayWater'))$('btnResetTodayWater').onclick=()=>{
    if(!B)return;
    const state=loadBotanicalState();
    state.lastWateredDate=null;
    if(state.holiday)state.holiday.lastWateredDate=null;
    saveBotanicalState(state);
    renderBotanical();
    app.syncWateringReminder?.();
    app.toast('已重設今日為未澆水狀態');
  };
  let devVisitorCursor=0;
  if($('btnDevSpawnVisitor'))$('btnDevSpawnVisitor').onclick=()=>{
    if(!B||!Array.isArray(B.VISITORS)||!B.VISITORS.length)return;
    const state=loadBotanicalState();
    const chosen=B.VISITORS[devVisitorCursor%B.VISITORS.length];
    devVisitorCursor=(devVisitorCursor+1)%B.VISITORS.length;
    state.forcedVisitorId=chosen.id;
    if(state.visitorGreetedDate===app.today())state.visitorGreetedDate=null;
    saveBotanicalState(state);
    renderBotanical();
    app.toast(`已召喚「${chosen.name}」來到主頁植物上`);
  };
  const FIRST_FLOWER_GIFT_KEY='lifespan_first_flower_gift_claimed_v1';
  const FIRST_FLOWER_TOPUP_KEY='lifespan_first_flower_topup_v2';
  let v2BonusToastShown=false;
  function loadBotanicalState() {
    if(!B)return null;
    const raw=read(B.STORAGE_KEY,null);
    let synced=B.syncState(raw,app.today());
    let alreadyClaimed=false;
    let topupDone=false;
    try{
      alreadyClaimed=localStorage.getItem(FIRST_FLOWER_GIFT_KEY)==='1';
      topupDone=localStorage.getItem(FIRST_FLOWER_TOPUP_KEY)==='1';
    }catch{}
    const isUnbloomedStarter=!(synced.collection&&synced.collection.length)
      &&!synced.holiday
      &&(synced.bonusWaterCharges||0)===0
      &&(synced.days||0)<14
      &&!topupDone;
    if((synced.v2BonusGranted||alreadyClaimed)&&!isUnbloomedStarter){
      if(!synced.v2BonusGranted)synced.v2BonusGranted=true;
      if(!alreadyClaimed){try{localStorage.setItem(FIRST_FLOWER_GIFT_KEY,'1');}catch{}}
    }else if(typeof B.grantV2UpdateWaterBonus==='function'){
      const giftAmount=Math.max(1,14-(synced.days||0));
      if(isUnbloomedStarter)synced.v2BonusGranted=false;
      const gifted=B.grantV2UpdateWaterBonus(synced,app.today(),giftAmount);
      synced=gifted.state;
      try{
        localStorage.setItem(FIRST_FLOWER_GIFT_KEY,'1');
        localStorage.setItem(FIRST_FLOWER_TOPUP_KEY,'1');
      }catch{}
      if(gifted.granted&&!v2BonusToastShown){
        v2BonusToastShown=true;
        setTimeout(()=>app.toast(`首次種花禮：已贈送 ${giftAmount} 次澆水次數，點擊植物即可培育至完全體`),650);
      }
    }
    if(JSON.stringify(raw)!==JSON.stringify(synced))localStorage.setItem(B.STORAGE_KEY,JSON.stringify(synced));
    return synced;
  }
  function saveBotanicalState(next) {
    if(!B)return;
    localStorage.setItem(B.STORAGE_KEY,JSON.stringify(B.validateState(next)));
  }
  function loadWaterReminder() {
    if(!B)return {enabled:false,time:'09:00'};
    return B.validateWaterReminderConfig(read(B.WATER_REMINDER_KEY,null));
  }
  function saveWaterReminder(next) {
    if(!B)return;
    localStorage.setItem(B.WATER_REMINDER_KEY,JSON.stringify(B.validateWaterReminderConfig(next)));
  }
  function renderBotanical(growFromStep = null) {
    if(!B)return;
    const state=loadBotanicalState();
    const today=app.today();
    lastRenderedDay=today;
    const view=B.describeView(state,today);
    if(Number.isInteger(growFromStep))view.growFromStep=growFromStep;
    const heading=$('homeJournalHeading');
    const isFullBloom=view.stage==='full_bloom'||view.days>=14;
    if(heading){
      heading.classList.toggle('is-watered',view.wateredToday);
      heading.classList.toggle('is-unwatered',!view.wateredToday);
      heading.classList.toggle('is-holiday',view.isHoliday);
      heading.classList.toggle('is-full-bloom',isFullBloom);
      heading.style.setProperty('--botanical-accent',view.accent||'#52796f');
      heading.style.setProperty('--botanical-bloom',view.bloomColor||'#c9a97c');
    }
    const canWaterNow=view.canWaterNow!==undefined?!!view.canWaterNow:!view.wateredToday;
    const bonusLeft=view.bonusWaterCharges||0;
    const isHolidaySwitch=!!view.pendingHolidaySwitch;
    const isFirstGuide=canWaterNow&&(isHolidaySwitch||(!view.isHoliday&&!(state.collection&&state.collection.length)&&view.days<14));
    const bg=$('homeBotanicalBg');
    if(bg){
      const guideText=isHolidaySwitch?'迎接節日花':(view.days===0?'點我澆水':`${view.days}/14`);
      const dropHint=canWaterNow?(isFirstGuide
        ?`<span class="botanical-drop-hint is-first-guide" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg><span class="botanical-drop-label">${guideText}</span></span>`
        :'<span class="botanical-drop-hint" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg></span>'):'';
      let svgWrap=bg.querySelector('.botanical-svg-wrap');
      if(!svgWrap){
        bg.innerHTML='<span class="botanical-svg-wrap"></span>';
        svgWrap=bg.querySelector('.botanical-svg-wrap');
      }
      svgWrap.innerHTML=B.renderBotanicalSvg(view)+dropHint;
      bg.style.color=view.accent||'var(--ink-green)';
      bg.classList.toggle('needs-water',canWaterNow);
      bg.classList.toggle('is-watered',!canWaterNow);
      const waterLabel=canWaterNow?(bonusLeft>0?`點擊${view.plantName}澆水（贈送次數剩餘 ${bonusLeft} 次）`:`點擊${view.plantName}澆水`):`${view.plantName}（今日已澆水）`;
      bg.setAttribute('aria-label',waterLabel);
      bg.title=waterLabel;
    }
    const copy=$('homeJournalCopy');
    if(copy)copy.textContent=B.getDailyCopy(state,app.data().items,today,new Date());
    const btn=$('btnWaterPlant'), label=$('botanicalWaterLabel');
    if(btn&&label){
      label.textContent=bonusLeft>0?`${view.plantName} · +${bonusLeft}`:view.plantName;
      btn.classList.toggle('is-watered',!canWaterNow);
      btn.classList.toggle('is-holiday',view.isHoliday);
      btn.setAttribute('aria-label',`查看${view.plantName}詳細資訊與花朵圖鑑`);
    }
    if(view.transitionNotice?.text&&lastTransitionShown!==view.transitionNotice.date+view.transitionNotice.text){
      lastTransitionShown=view.transitionNotice.date+view.transitionNotice.text;
      app.toast(view.transitionNotice.text);
    }
    // 1. 渲染停駐於植物上的花間小訪客
    const visitorBtn=$('btnBotanicalVisitor');
    if(visitorBtn&&typeof B.getDailyVisitor==='function'){
      const vInfo=B.getDailyVisitor(state,app.data().items,today,new Date());
      if(vInfo&&vInfo.visitor){
        visitorBtn.hidden=false;
        visitorBtn.dataset.visitorId=vInfo.visitor.id;
        visitorBtn.style.left=vInfo.perch.x+'%';
        visitorBtn.style.top=vInfo.perch.y+'%';
        visitorBtn.classList.toggle('is-greeted',!!vInfo.greeted);
        visitorBtn.classList.toggle('is-rare',vInfo.visitor.rarity==='rare');
        visitorBtn.innerHTML=B.renderVisitorSvg(vInfo.visitor.id);
        visitorBtn.setAttribute('aria-label',vInfo.greeted?`${vInfo.visitor.name}（今日已互動）`:`點擊與${vInfo.visitor.name}打招呼`);
        visitorBtn.title=vInfo.visitor.name;
      } else {
        visitorBtn.hidden=true;
        visitorBtn.dataset.visitorId='';
        visitorBtn.innerHTML='';
      }
    }
    // 2. 更新「今日抽籤」按鈕狀態與未抽提示
    const slipBtn=$('btnDailySlip'), slipDot=$('dailySlipUnreadDot'), slipLabel=$('dailySlipBtnLabel');
    if(B.DAILY_SLIPS_KEY){
      const slips=loadDailySlips();
      const todayRec=slips.find(s=>s.date===today);
      if(slipDot)slipDot.hidden=!!todayRec;
      if(slipBtn)slipBtn.classList.toggle('is-drawn',!!todayRec);
      if(slipLabel)slipLabel.textContent=todayRec?`今日・${todayRec.fortuneLevel||'吉'}`:'今日抽籤';
    }
    renderBotanicalDev();
    renderWaterReminderSettings(state);
    if(heading)heading.classList.toggle('has-care-sunlight',!!view.careSunlightActive);
    syncAndroidWidget();
  }
  function openVisitorSpecimen(visitor, rec, locked = false) {
    if(!B||!visitor)return;
    if(locked){
      open('尚未遇見的訪客',`<div class="botanical-specimen-stage is-locked"><div class="botanical-specimen-portrait is-locked-silhouette">${B.renderVisitorSvg(visitor.id,{silhouette:true})}<span class="botanical-lock-mark" aria-hidden="true">?</span></div></div><div class="botanical-modal-head"><h3>？？？</h3><span class="botanical-stage-tag">${esc(visitor.rarityLabel||'花間訪客')}・未遇見</span></div><div class="botanical-lore-card"><div class="botanical-lore-row"><span class="botanical-lore-label">遇見線索</span><span class="botanical-lore-value">${esc(visitor.unlockHint||'定期照料植物與物品就有機會遇見')}</span></div><p class="botanical-lore-intro">當這名小訪客飛到主頁植物上時，點擊它打聲招呼即可點亮圖鑑並留下相遇紀錄。</p></div><div class="feature-actions">${button('visitorSpecimenBack','返回植物與訪客圖鑑')}</div>`,'visitorSpecimen');
      $('visitorSpecimenBack').onclick=openBotanicalDetail;
      return;
    }
    const metaInfo=[visitor.rarityLabel,rec?.firstSeenAt?`首次來訪：${rec.firstSeenAt}`:'',rec?.count?`累計造訪 ${rec.count} 次`:''].filter(Boolean).join(' · ');
    const giftLine=visitor.bonusGrowth?'<div class="botanical-lore-row"><span class="botanical-lore-label">見面小禮</span><span class="botanical-lore-value">初次打招呼可協助植物額外推進 1 天成長</span></div>':'';
    open('花間訪客圖鑑',`<div class="botanical-specimen-stage visitor-stage"><div class="botanical-specimen-portrait visitor-portrait">${B.renderVisitorSvg(visitor.id)}</div></div><div class="botanical-modal-head"><h3>${esc(visitor.name)}</h3><span class="botanical-stage-tag">${esc(visitor.rarityLabel||'訪客')}</span></div>${metaInfo?`<p class="botanical-detail-sub">${esc(metaInfo)}</p>`:''}<div class="botanical-lore-card">${giftLine}<p class="botanical-lore-intro">${esc(visitor.intro||'')}</p><p class="botanical-lore-story">${esc(visitor.greeting||'')}</p></div><div class="feature-actions">${button('visitorSpecimenBack','返回植物與訪客圖鑑')}</div>`,'visitorSpecimen');
    $('visitorSpecimenBack').onclick=openBotanicalDetail;
  }
  function openBotanicalSpecimen(entry, locked = false) {
    if(!B||!entry)return;
    const meta=B.getSpeciesMeta(entry.id||entry.name);
    if(locked){
      const lockedTag=meta.type==='holiday'?'節日限定・未解鎖':'常駐植物・未解鎖';
      open('尚未解鎖的花朵',`<div class="botanical-specimen-stage is-locked"><div class="botanical-specimen-portrait is-locked-silhouette">${B.renderFlowerPortraitSvg(meta.id)}<span class="botanical-lock-mark" aria-hidden="true">?</span></div></div><div class="botanical-modal-head"><h3>？？？</h3><span class="botanical-stage-tag">${esc(lockedTag)}</span></div><div class="botanical-lore-card"><div class="botanical-lore-row"><span class="botanical-lore-label">解鎖方式</span><span class="botanical-lore-value">${esc(meta.unlockHint||'持續澆水盛開即可解鎖')}</span></div><p class="botanical-lore-intro">這株花朵目前處於隱藏狀態。等到它為你完整盛開後，這裡將會點亮彩色花朵插畫，並解鎖完整的植物介紹、花期習性與花語故事。</p></div><div class="feature-actions">${button('botanicalSpecimenBack','返回植物圖鑑')}</div>`,'botanicalSpecimen');
      $('botanicalSpecimenBack').onclick=openBotanicalDetail;
      return;
    }
    const previewView={
      isHoliday:meta.type==='holiday',speciesId:meta.id,holidayId:meta.type==='holiday'?meta.id:null,
      plantName:meta.name,accent:meta.accent,stemDark:meta.stemDark,leafColor:meta.leafColor,leafLight:meta.leafLight,
      bloomColor:meta.bloomColor,petalDeep:meta.petalDeep,petalOuter:meta.petalOuter,petalInner:meta.petalInner,centerColor:meta.centerColor,
      effect:meta.type==='holiday'?(meta.effect||'none'):'none',stage:'full_bloom',days:14,wateredToday:true
    };
    const state=loadBotanicalState();
    const isPreferred=state.preferredFlowerId===meta.id;
    const tag=meta.holidayName?`${meta.holidayName}限定`:'常駐植物';
    const metaInfo=[meta.season,entry.bloomedAt?`最近收錄：${entry.bloomedAt}`:'',entry.count>1?`已盛開 ${entry.count} 次`:''].filter(Boolean).join(' · ');
    open('花朵圖鑑鑑賞',`<div class="botanical-specimen-stage" style="--botanical-accent:${esc(meta.accent)};--botanical-bloom:${esc(meta.bloomColor)};color:${esc(meta.accent)}"><div class="botanical-specimen-portrait">${B.renderFlowerPortraitSvg(meta.id)}</div><div class="botanical-specimen-scene">${B.renderBotanicalSvg(previewView)}</div></div><div class="botanical-modal-head"><h3>${esc(meta.name)}</h3><span class="botanical-stage-tag">${esc(tag)}</span></div>${metaInfo?`<p class="botanical-detail-sub">${esc(metaInfo)}</p>`:''}<div class="botanical-lore-card">${meta.latinName?`<div class="botanical-lore-row"><span class="botanical-lore-label">學名</span><span class="botanical-lore-value" style="font-style:italic">${esc(meta.latinName)}</span></div>`:''}<div class="botanical-lore-row"><span class="botanical-lore-label">花語</span><span class="botanical-lore-value">${esc(meta.language||'')}</span></div><p class="botanical-lore-intro">${esc(meta.intro||'')}</p>${meta.story?`<p class="botanical-lore-story">${esc(meta.story)}</p>`:''}</div><div class="feature-actions">${button('btnTogglePreferredFlower',isPreferred?'取消窗台守護花':'設為窗台守護花')}${button('botanicalSpecimenBack','返回植物圖鑑')}</div>`,'botanicalSpecimen');
    $('btnTogglePreferredFlower').onclick=()=>{
      const cur=loadBotanicalState();
      const res=B.setPreferredFlower(cur,isPreferred?null:meta.id);
      if(res.changed){
        saveBotanicalState(res.state);
        renderBotanical();
        app.toast(isPreferred?'已恢復由今日植物擔任運勢守護花':`已將「${meta.name}」設為窗台守護花與日籤花朵`);
        openBotanicalSpecimen(entry,false);
      }
    };
    $('botanicalSpecimenBack').onclick=openBotanicalDetail;
  }
  function openBotanicalDetail() {
    if(!B)return;
    const state=loadBotanicalState(), today=app.today(), view=B.describeView(state,today);
    const meta=B.getSpeciesMeta(view.speciesId||view.plantName);
    const pct=Math.min(100,Math.round((view.days/view.maxDays)*100));
    const pausedLine=view.pausedRegular
      ? `<p class="botanical-detail-note">暫存中：${esc(view.pausedRegular.name)}（第 ${view.pausedRegular.days}/14 天），節日後將自動接續成長。</p>`
      : '';
    const noticeLine=view.transitionNotice
      ? `<p class="botanical-detail-note">${esc(view.transitionNotice.text)}</p>`
      : '';
    const sunlightBanner=view.careSunlightActive
      ? `<div class="care-sunlight-banner"><strong>今日惜物暖陽加成生效</strong><span>${esc(view.sunlightReason||'完成日常惜物照料')} · 累計 ${view.sunlightCareCount||1} 天暖陽，稀有訪客機率提升</span></div>`
      : `<div class="care-sunlight-banner is-idle"><strong>惜物暖陽加成</strong><span>今日完成任一次「物盡其用 (+1)」或期限內封存，即可為小花點亮額外成長與稀有訪客加成</span></div>`;
    const prefMeta=state.preferredFlowerId&&state.collection.some(c=>c.id===state.preferredFlowerId)?B.getSpeciesMeta(state.preferredFlowerId):null;
    const preferredShelf=prefMeta
      ? `<div class="window-specimen-shelf"><span class="wss-art">${B.renderFlowerPortraitSvg(prefMeta.id)}</span><div class="wss-info"><span class="wss-label">窗台守護花標本</span><strong>${esc(prefMeta.name)}</strong><span>${esc(prefMeta.language||'')}</span></div><button type="button" class="wss-clear-btn" id="btnClearPreferredFlower">改回今日植物</button></div>`
      : '';

    const unlockedMap=new Map();
    for(const c of (state.collection||[])){
      const cm=B.getSpeciesMeta(c.id||c.name);
      const prev=unlockedMap.get(cm.id);
      if(!prev)unlockedMap.set(cm.id,{...c,id:cm.id,count:1});
      else {prev.count++;if(c.bloomedAt&&(!prev.bloomedAt||c.bloomedAt>prev.bloomedAt))prev.bloomedAt=c.bloomedAt;}
    }

    const catalog=B.getAllCatalogEntries();
    const regularCatalog=catalog.filter(x=>x.type==='regular');
    const holidayCatalog=catalog.filter(x=>x.type==='holiday');
    const regularUnlocked=regularCatalog.filter(x=>unlockedMap.has(x.id)).length;
    const holidayUnlocked=holidayCatalog.filter(x=>unlockedMap.has(x.id)).length;
    const totalUnlocked=regularUnlocked+holidayUnlocked;

    const renderCard=entry=>{
      const rec=unlockedMap.get(entry.id);
      if(rec){
        return `<button type="button" class="botanical-card ${entry.type==='holiday'?'is-holiday':''}" data-catalog-id="${esc(entry.id)}" data-locked="false" aria-label="查看${esc(entry.name)}花朵圖鑑與花語"><span class="botanical-card-art">${B.renderFlowerPortraitSvg(entry.id)}</span><span class="botanical-card-info"><span class="botanical-card-title">${esc(entry.name)}</span><span class="botanical-card-meta">${esc(entry.holidayName||'常駐')}${rec.bloomedAt?`・${esc(rec.bloomedAt.slice(5))}`:''}</span><span class="botanical-card-lang">${esc(entry.language||'')}</span></span></button>`;
      }
      return `<button type="button" class="botanical-card is-locked ${entry.type==='holiday'?'is-holiday':''}" data-catalog-id="${esc(entry.id)}" data-locked="true" aria-label="尚未解鎖的${entry.type==='holiday'?'節日':'常駐'}花朵"><span class="botanical-card-art is-locked-silhouette">${B.renderFlowerPortraitSvg(entry.id)}<span class="botanical-lock-mark" aria-hidden="true">?</span></span><span class="botanical-card-info"><span class="botanical-card-title">？？？</span><span class="botanical-card-meta">${entry.type==='holiday'?'節日限定':'常駐花朵'}・尚未解鎖</span><span class="botanical-card-lang">盛開收錄後解鎖介紹與花語</span></span></button>`;
    };

    const allVisitors=typeof B.getAllVisitors==='function'?B.getAllVisitors():[];
    const visitorMap=new Map((state.visitors||[]).map(v=>[v.id,v]));
    const visitorUnlocked=allVisitors.filter(v=>visitorMap.has(v.id)).length;
    const renderVisitorCard=v=>{
      const rec=visitorMap.get(v.id);
      if(rec){
        return `<button type="button" class="botanical-card ${v.rarity==='rare'?'is-holiday':''}" data-visitor-card="${esc(v.id)}" data-locked="false" aria-label="查看${esc(v.name)}訪客介紹"><span class="botanical-card-art visitor-card-art">${B.renderVisitorSvg(v.id)}</span><span class="botanical-card-info"><span class="botanical-card-title">${esc(v.name)}</span><span class="botanical-card-meta">${esc(v.rarityLabel)}・來訪 ${rec.count} 次</span><span class="botanical-card-lang">${v.bonusGrowth?'授粉加速小幫手':'花間日常陪伴'}</span></span></button>`;
      }
      return `<button type="button" class="botanical-card is-locked ${v.rarity==='rare'?'is-holiday':''}" data-visitor-card="${esc(v.id)}" data-locked="true" aria-label="尚未遇見的花間訪客"><span class="botanical-card-art visitor-card-art is-locked-silhouette">${B.renderVisitorSvg(v.id,{silhouette:true})}<span class="botanical-lock-mark" aria-hidden="true">?</span></span><span class="botanical-card-info"><span class="botanical-card-title">？？？</span><span class="botanical-card-meta">${esc(v.rarityLabel)}・尚未遇見</span><span class="botanical-card-lang">在植物上遇見並點擊即可收錄</span></span></button>`;
    };

    const stageDesc=view.isHoliday
      ? (view.phase==='bloom'?`${view.holidayName}盛開中（完整盛開）`:view.phase==='afterglow'?'節後餘韻綻放（明日恢復常駐植物）':`距離${view.holidayName}還有 ${view.daysUntil} 天`)
      : (view.days>=14?'已達完整盛開，下次澆水將換種新植物':view.days>=7?'已進入開花期，每次澆水都會再多開一朵花，第 14 天完整盛開':'第 7 天初綻開花，第 14 天完整盛開並更換新植物');
    open('今日植物與圖鑑',`<div class="botanical-modal-stage" style="--botanical-accent:${esc(view.accent)};--botanical-bloom:${esc(view.bloomColor)};color:${esc(view.accent)}">${B.renderBotanicalSvg(view)}</div><div class="botanical-modal-head"><h3>${esc(view.plantName)}</h3><span class="botanical-stage-tag">${esc(view.stageLabel)}</span></div><p class="botanical-detail-sub">${esc(meta.season?`${meta.season} · ${stageDesc}`:stageDesc)}</p><div class="botanical-progress-track"><div class="botanical-progress-fill" style="width:${pct}%;background:${esc(view.bloomColor)}"></div></div><div class="botanical-stats-row"><span>本輪進度：第 ${view.days}/${view.maxDays} 天</span><span>保留澆水：${view.bonusWaterCharges||0} 次｜累計照料：${state.totalWatered} 天</span></div>${sunlightBanner}${preferredShelf}<div class="botanical-lore-card">${meta.latinName?`<div class="botanical-lore-row"><span class="botanical-lore-label">學名</span><span class="botanical-lore-value" style="font-style:italic">${esc(meta.latinName)}</span></div>`:''}<div class="botanical-lore-row"><span class="botanical-lore-label">花語</span><span class="botanical-lore-value">${esc(meta.language||'')}</span></div><p class="botanical-lore-intro">${esc(meta.intro||'')}</p>${meta.story?`<p class="botanical-lore-story">${esc(meta.story)}</p>`:''}</div>${pausedLine}${noticeLine}<div class="botanical-gallery-section"><div class="botanical-gallery-header"><h4>全植物圖鑑</h4><span class="botanical-gallery-progress">已解鎖 ${totalUnlocked} / ${catalog.length}</span></div><h5 class="botanical-gallery-subhead">常駐花朵（${regularUnlocked} / ${regularCatalog.length}）</h5><div class="botanical-gallery-grid">${regularCatalog.map(renderCard).join('')}</div><h5 class="botanical-gallery-subhead">節日限定花朵（${holidayUnlocked} / ${holidayCatalog.length}）</h5><div class="botanical-gallery-grid">${holidayCatalog.map(renderCard).join('')}</div>${allVisitors.length?`<div class="botanical-gallery-header" style="margin-top:16px;"><h4>花間訪客圖鑑</h4><span class="botanical-gallery-progress">已遇見 ${visitorUnlocked} / ${allVisitors.length}</span></div><div class="botanical-gallery-grid">${allVisitors.map(renderVisitorCard).join('')}</div>`:''}</div>`,'botanicalDetail');
    if($('btnClearPreferredFlower'))$('btnClearPreferredFlower').onclick=()=>{
      const cur=loadBotanicalState();
      const res=B.setPreferredFlower(cur,null);
      saveBotanicalState(res.state);
      renderBotanical();
      app.toast('已恢復由今日植物擔任運勢守護花');
      openBotanicalDetail();
    };
    dialog.querySelectorAll('[data-catalog-id]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.dataset.catalogId, locked=btn.dataset.locked==='true';
        const entry=unlockedMap.get(id)||catalog.find(x=>x.id===id);
        if(entry)openBotanicalSpecimen(entry,locked);
      };
    });
    dialog.querySelectorAll('[data-visitor-card]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.dataset.visitorCard, locked=btn.dataset.locked==='true';
        const v=allVisitors.find(x=>x.id===id);
        if(v)openVisitorSpecimen(v,visitorMap.get(id),locked);
      };
    });
  }
  const SOUND_EFFECTS_KEY='lifespan_sound_effects_v110';
  let audioCtx=null, fortuneAudioBus=null;
  function isSoundEnabled() {
    try { return localStorage.getItem(SOUND_EFFECTS_KEY)!=='0'; } catch { return true; }
  }
  function setSoundEnabled(enabled) {
    try { localStorage.setItem(SOUND_EFFECTS_KEY,enabled?'1':'0'); } catch {}
    renderSoundSettings();
  }
  function renderSoundSettings() {
    const on=isSoundEnabled();
    const sw=$('toggleSoundEffects'), desc=$('settingsSoundEffectsDesc');
    if(sw)sw.checked=on;
    if(desc)desc.textContent=on?'開啟澆水、抽籤與訪客互動音效':'已靜音所有互動音效';
  }
  if($('toggleSoundEffects'))$('toggleSoundEffects').onchange=e=>{
    const on=!!e.target.checked;
    setSoundEnabled(on);
    if(on)playVisitorChimeSound();
    app.toast(on?'已開啟互動音效':'已靜音互動音效');
  };
  renderSoundSettings();
  function getAudioCtx() {
    if(!isSoundEnabled())return null;
    try {
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)return null;
      if(!audioCtx)audioCtx=new Ctx();
      if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
      return audioCtx;
    } catch { return null; }
  }
  function stopFortuneDrawAudio() {
    if(!fortuneAudioBus)return;
    const bus=fortuneAudioBus;
    fortuneAudioBus=null;
    try {
      if(audioCtx){
        const now=audioCtx.currentTime;
        bus.gain.cancelScheduledValues(now);
        bus.gain.setValueAtTime(Math.max(0.0001,bus.gain.value),now);
        bus.gain.exponentialRampToValueAtTime(0.0001,now+0.03);
        setTimeout(()=>{try{bus.disconnect();}catch{}},60);
      } else {
        bus.disconnect();
      }
    } catch {}
  }
  let soundMasterNode=null;
  function getSoundMaster(ctx) {
    if(!ctx)return null;
    if(soundMasterNode&&soundMasterNode.context===ctx)return soundMasterNode;
    try {
      const comp=ctx.createDynamicsCompressor();
      comp.threshold.value=-16;
      comp.knee.value=18;
      comp.ratio.value=4;
      comp.attack.value=0.005;
      comp.release.value=0.16;
      const lp=ctx.createBiquadFilter();
      lp.type='lowpass';
      lp.frequency.value=10500;
      comp.connect(lp);
      lp.connect(ctx.destination);
      soundMasterNode=comp;
      return comp;
    } catch { return ctx.destination; }
  }
  function createNoiseBuffer(ctx, duration = 0.35, pink = true) {
    const len=Math.max(1,Math.floor(ctx.sampleRate*duration));
    const buf=ctx.createBuffer(1,len,ctx.sampleRate);
    const data=buf.getChannelData(0);
    let b0=0,b1=0,b2=0;
    for(let i=0;i<len;i++){
      const w=Math.random()*2-1;
      if(pink){
        b0=0.997*b0+w*0.029;
        b1=0.985*b1+w*0.032;
        b2=0.950*b2+w*0.048;
        data[i]=Math.max(-1,Math.min(1,(b0+b1+b2+w*0.18)*1.6));
      } else {
        data[i]=w;
      }
    }
    return buf;
  }
  function playBellPartial(ctx, out, freq, startTime, dur = 0.65, vol = 0.055, detuneRatio = 2.0) {
    const osc=ctx.createOscillator(), sub=ctx.createOscillator(), g=ctx.createGain(), sg=ctx.createGain();
    osc.type='sine';
    sub.type='triangle';
    osc.frequency.setValueAtTime(freq,startTime);
    sub.frequency.setValueAtTime(freq*detuneRatio,startTime);
    g.gain.setValueAtTime(0.0001,startTime);
    g.gain.linearRampToValueAtTime(vol,startTime+0.012);
    g.gain.exponentialRampToValueAtTime(0.0001,startTime+dur);
    sg.gain.setValueAtTime(vol*0.22,startTime);
    sg.gain.exponentialRampToValueAtTime(0.0001,startTime+dur*0.45);
    osc.connect(g);sub.connect(sg);sg.connect(out);g.connect(out);
    osc.start(startTime);sub.start(startTime);
    osc.stop(startTime+dur+0.03);sub.stop(startTime+dur+0.03);
  }
  function playWaterSound(fullWatering = true) {
    const ctx=getAudioCtx();
    if(!ctx)return;
    try {
      const now=ctx.currentTime, out=getSoundMaster(ctx);
      // 1. 晨露細霧灑水氣流聲（粉紅噪音溫潤濾波）
      const noiseDur=fullWatering?0.36:0.20;
      const noise=ctx.createBufferSource();
      noise.buffer=createNoiseBuffer(ctx,noiseDur,true);
      const bp=ctx.createBiquadFilter();
      bp.type='bandpass';
      bp.frequency.setValueAtTime(720,now);
      bp.frequency.exponentialRampToValueAtTime(2400,now+noiseDur*0.78);
      bp.Q.value=1.5;
      const nGain=ctx.createGain();
      nGain.gain.setValueAtTime(0.0001,now);
      nGain.gain.linearRampToValueAtTime(fullWatering?0.095:0.06,now+0.045);
      nGain.gain.exponentialRampToValueAtTime(0.0001,now+noiseDur);
      noise.connect(bp);bp.connect(nGain);nGain.connect(out);
      noise.start(now);noise.stop(now+noiseDur+0.02);

      // 2. 陶壺水珠共鳴聲（微幅音高滑升 + 泛音）
      const drops=fullWatering
        ? [{t:0.03,f0:490,f1:1120,g:0.095},{t:0.13,f0:620,f1:1380,g:0.088},{t:0.24,f0:780,f1:1680,g:0.075}]
        : [{t:0.03,f0:580,f1:1260,g:0.08},{t:0.12,f0:720,f1:1490,g:0.06}];
      for(const d of drops){
        const osc=ctx.createOscillator(), g=ctx.createGain();
        osc.type='sine';
        osc.frequency.setValueAtTime(d.f0,now+d.t);
        osc.frequency.exponentialRampToValueAtTime(d.f1,now+d.t+0.078);
        g.gain.setValueAtTime(0.0001,now+d.t);
        g.gain.linearRampToValueAtTime(d.g,now+d.t+0.01);
        g.gain.exponentialRampToValueAtTime(0.0001,now+d.t+0.11);
        osc.connect(g);g.connect(out);
        osc.start(now+d.t);osc.stop(now+d.t+0.13);
      }

      // 3. 完整澆水時的木質拇指琴滋養雙音（G5 + B5）
      if(fullWatering){
        playBellPartial(ctx,out,783.99,now+0.25,0.44,0.042,2.0);
        playBellPartial(ctx,out,987.77,now+0.31,0.48,0.038,2.0);
      }
    } catch {}
  }
  function playFullBloomSound(grand = true) {
    const ctx=getAudioCtx();
    if(!ctx)return;
    try {
      const now=ctx.currentTime+0.08, out=getSoundMaster(ctx);
      // 原創植物盛開旋律（Lydian 利底亞調式：C5 - E5 - G5 - B5 - D6 - F#6 - G6 - C7）
      const arp=grand
        ? [523.25,659.25,783.99,987.77,1174.66,1479.98,1567.98,2093.0]
        : [659.25,987.77,1479.98,1567.98];
      arp.forEach((freq,i)=>{
        const t=now+i*(grand?0.065:0.058);
        const peak=(grand?0.064:0.044)*(i===arp.length-1?1.18:1);
        playBellPartial(ctx,out,freq,t,grand?0.92:0.55,peak,2.003);
      });
      if(grand){
        [261.63,392.0,659.25].forEach(freq=>{
          const pad=ctx.createOscillator(), pg=ctx.createGain();
          pad.type='sine';
          pad.frequency.setValueAtTime(freq,now+0.05);
          pg.gain.setValueAtTime(0.0001,now+0.05);
          pg.gain.linearRampToValueAtTime(0.03,now+0.32);
          pg.gain.exponentialRampToValueAtTime(0.0001,now+1.55);
          pad.connect(pg);pg.connect(out);
          pad.start(now+0.05);pad.stop(now+1.6);
        });
      }
    } catch {}
  }
  function playHolidaySound(view, fullIntensity = true) {
    const ctx=getAudioCtx();
    if(!ctx||!view?.isHoliday)return;
    try {
      const now=ctx.currentTime+0.08, out=getSoundMaster(ctx);
      const hid=view.holidayId||view.speciesId||'';
      const eff=view.effect||'none';
      const isPeak=fullIntensity&&view.phase!=='prep';
      const volScale=isPeak?1:0.68;
      const playMotif=(notes,opts={})=>{
        const step=opts.step||0.08, dur=opts.dur||0.72, vol=(opts.vol||0.058)*volScale, ratio=opts.ratio||2.0;
        notes.forEach((freq,i)=>{
          playBellPartial(ctx,out,freq,now+i*step,dur,vol*(i===notes.length-1?1.16:1),ratio);
        });
      };

      if(hid==='christmas'||eff==='snow'){
        // 聖誕節：冬夜鋼片琴與雪鈴和鳴
        playMotif(isPeak?[659.25,987.77,830.61,1318.51,1661.22,1975.53]:[987.77,1318.51,1661.22],{step:0.072,dur:0.8,vol:0.056,ratio:3.0});
      } else if(hid==='halloween'){
        // 萬聖節：神秘木琴小調音型
        playMotif(isPeak?[880.0,1046.5,1244.51,1174.66,830.61,880.0]:[880.0,1046.5,1244.51,1174.66],{step:0.088,dur:0.48,vol:0.058,ratio:2.75});
      } else if(hid==='spring_festival'||hid==='lantern_festival'){
        // 春節／元宵：慶典銅鐘＋五聲弦音
        playMotif(isPeak?[783.99,880.0,1046.5,1174.66,1318.51,1567.98]:[783.99,1046.5,1318.51,1567.98],{step:0.074,dur:0.75,vol:0.06,ratio:2.0});
        if(isPeak)playBellPartial(ctx,out,261.63,now,1.35,0.052,2.41);
      } else if(hid==='mid_autumn'||eff==='moonlight'){
        // 中秋節：月夜古箏五聲流水
        playMotif(isPeak?[587.33,739.99,880.0,987.77,1174.66,1479.98]:[587.33,880.0,1174.66],{step:0.076,dur:0.9,vol:0.056,ratio:2.0});
      } else if(hid==='new_year'||hid==='qixi'||eff==='starlight'){
        // 元旦／七夕：星夜晶鈴琶音
        playMotif(isPeak?[523.25,783.99,987.77,1174.66,1318.51,1975.53]:[783.99,1174.66,1567.98],{step:0.068,dur:0.86,vol:0.056,ratio:3.0});
      } else if(hid==='valentine'||hid==='qingming'||hid==='mothers_day'||eff==='petals'){
        // 情人節／清明／母親節：柔美花瓣八音盒
        playMotif(isPeak?[698.46,880.0,1046.5,1318.51,1567.98,1760.0]:[698.46,1046.5,1567.98],{step:0.084,dur:0.8,vol:0.054,ratio:2.0});
      } else {
        // 端午／父親節及其他節日：暖陽大九和弦
        playMotif(isPeak?[783.99,987.77,1174.66,1479.98,1567.98]:[783.99,1174.66,1567.98],{step:0.078,dur:0.74,vol:0.056,ratio:2.0});
      }
    } catch {}
  }
  function playVisitorChimeSound() {
    const ctx=getAudioCtx();
    if(!ctx)return;
    try {
      const now=ctx.currentTime, out=getSoundMaster(ctx);
      // 輕盈林間陶笛雙音（G5 -> B5 -> D6 微滑音）
      [{t:0,f0:783.99,f1:987.77,g:0.058},{t:0.095,f0:987.77,f1:1174.66,g:0.05}].forEach(n=>{
        const osc=ctx.createOscillator(), g=ctx.createGain();
        osc.type='sine';
        osc.frequency.setValueAtTime(n.f0,now+n.t);
        osc.frequency.exponentialRampToValueAtTime(n.f1,now+n.t+0.075);
        g.gain.setValueAtTime(0.0001,now+n.t);
        g.gain.linearRampToValueAtTime(n.g,now+n.t+0.014);
        g.gain.exponentialRampToValueAtTime(0.0001,now+n.t+0.26);
        osc.connect(g);g.connect(out);
        osc.start(now+n.t);osc.stop(now+n.t+0.28);
      });
    } catch {}
  }
  function playFortuneShakeSound() {
    const ctx=getAudioCtx();
    if(!ctx)return;
    stopFortuneDrawAudio();
    try {
      const now=ctx.currentTime, out=getSoundMaster(ctx);
      const bus=ctx.createGain();
      bus.gain.setValueAtTime(1,now);
      bus.connect(out);
      fortuneAudioBus=bus;

      // 1. 祈福引磬起手式（清亮銅磬單音宣告開始搖籤）
      playBellPartial(ctx,bus,659.25,now,0.85,0.048,2.76);

      // 2. 14 記密集多層竹籤筒搖動聲（節奏漸進、強弱交錯，尾段收束）
      const hits=[0.06,0.14,0.22,0.30,0.37,0.45,0.52,0.60,0.67,0.75,0.83,0.91,1.00,1.10];
      hits.forEach((offset,i)=>{
        const t=now+offset;
        const accent=(i%3===0)?1.22:0.88;

        // 竹筒空腔低頻木共振
        const bodyOsc=ctx.createOscillator(), bodyGain=ctx.createGain();
        const bodyFreq=230+(i%4)*28;
        bodyOsc.type='sine';
        bodyOsc.frequency.setValueAtTime(bodyFreq,t);
        bodyOsc.frequency.exponentialRampToValueAtTime(bodyFreq*0.66,t+0.055);
        bodyGain.gain.setValueAtTime(0.0001,t);
        bodyGain.gain.linearRampToValueAtTime(0.065*accent,t+0.006);
        bodyGain.gain.exponentialRampToValueAtTime(0.0001,t+0.065);
        bodyOsc.connect(bodyGain);bodyGain.connect(bus);
        bodyOsc.start(t);bodyOsc.stop(t+0.075);

        // 竹籤木質撞擊聲
        const osc=ctx.createOscillator(), g=ctx.createGain();
        const base=680+(i%5)*118+Math.random()*75;
        osc.type='triangle';
        osc.frequency.setValueAtTime(base,t);
        osc.frequency.exponentialRampToValueAtTime(base*0.54,t+0.042);
        g.gain.setValueAtTime(0.0001,t);
        g.gain.linearRampToValueAtTime(0.068*accent,t+0.004);
        g.gain.exponentialRampToValueAtTime(0.0001,t+0.052);
        osc.connect(g);g.connect(bus);
        osc.start(t);osc.stop(t+0.06);

        // 竹片彼此碰撞的高頻清脆沙響
        const n=ctx.createBufferSource();
        n.buffer=createNoiseBuffer(ctx,0.048,false);
        const bp=ctx.createBiquadFilter();
        bp.type='bandpass';
        bp.frequency.setValueAtTime(1950+(i%4)*320,t);
        bp.Q.value=4.8;
        const ng=ctx.createGain();
        ng.gain.setValueAtTime(0.0001,t);
        ng.gain.linearRampToValueAtTime(0.078*accent,t+0.004);
        ng.gain.exponentialRampToValueAtTime(0.0001,t+0.044);
        n.connect(bp);bp.connect(ng);ng.connect(bus);
        n.start(t);n.stop(t+0.052);
      });
    } catch {}
  }
  function playFortuneRiseSound() {
    const ctx=getAudioCtx();
    if(!ctx)return;
    try {
      const now=ctx.currentTime;
      const target=fortuneAudioBus||getSoundMaster(ctx);
      // 1. 靈籤滑出竹筒的氣流摩擦與竹管共鳴
      const osc=ctx.createOscillator(), g=ctx.createGain();
      osc.type='triangle';
      osc.frequency.setValueAtTime(390,now);
      osc.frequency.exponentialRampToValueAtTime(980,now+0.18);
      g.gain.setValueAtTime(0.0001,now);
      g.gain.linearRampToValueAtTime(0.088,now+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001,now+0.24);
      osc.connect(g);g.connect(target);
      osc.start(now);osc.stop(now+0.26);

      const n=ctx.createBufferSource();
      n.buffer=createNoiseBuffer(ctx,0.18,true);
      const bp=ctx.createBiquadFilter();
      bp.type='bandpass';
      bp.frequency.setValueAtTime(1250,now);
      bp.frequency.exponentialRampToValueAtTime(2800,now+0.15);
      bp.Q.value=2.2;
      const ng=ctx.createGain();
      ng.gain.setValueAtTime(0.0001,now);
      ng.gain.linearRampToValueAtTime(0.06,now+0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001,now+0.18);
      n.connect(bp);bp.connect(ng);ng.connect(target);
      n.start(now);n.stop(now+0.19);

      // 2. 出籤星芒三連清鈴（A5 -> D6 -> A6）
      [880.0,1174.66,1760.0].forEach((freq,idx)=>{
        playBellPartial(ctx,target,freq,now+0.12+idx*0.075,0.48,0.045,2.0);
      });
    } catch {}
  }
  function playFortuneRevealSound() {
    const ctx=getAudioCtx();
    if(!ctx)return;
    try {
      const now=ctx.currentTime, out=getSoundMaster(ctx);
      // 1. 廟宇深沉銅缽共鳴基底（D4 + A4 非整數泛音）
      playBellPartial(ctx,out,293.66,now,1.35,0.056,2.76);
      playBellPartial(ctx,out,440.0,now+0.02,1.15,0.036,2.41);

      // 2. 五聲竹風鈴雙層琶音（D5 -> E5 -> F#5 -> A5 -> D6 -> F#6 -> A6）
      [587.33,659.25,739.99,880.0,1174.66,1479.98,1760.0].forEach((freq,i)=>{
        playBellPartial(ctx,out,freq,now+0.06+i*0.062,0.72,i>=5?0.058:0.046,2.003);
      });

      // 3. 展開捲軸金色微光尾韻（D7 + A7 星芒閃音）
      playBellPartial(ctx,out,2349.32,now+0.48,0.68,0.026,2.0);
      playBellPartial(ctx,out,3520.0,now+0.58,0.58,0.018,2.0);
    } catch {}
  }
  function bindRoleButtonKeydown(el, handler) {
    if(!el)return;
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();handler();}
    });
  }
  function triggerWaterSplashEffect(fullWatering = true) {
    const heading=$('homeJournalHeading'), bg=$('homeBotanicalBg');
    if(heading&&fullWatering){
      const waves=heading.querySelectorAll('.botanical-burst-wave');
      if(waves.length>=3)waves[0].remove();
      const wave=document.createElement('span');
      wave.className='botanical-burst-wave';
      wave.setAttribute('aria-hidden','true');
      heading.append(wave);
      setTimeout(()=>wave.remove(),2750);
    }
    if(bg){
      // 連點時不中斷正在進行的搖曳，平滑銜接並延長搖曳時間
      if(!bg.classList.contains('watering-pulse'))bg.classList.add('watering-pulse');
      const activeFx=bg.querySelectorAll('.botanical-splash-fx');
      if(activeFx.length>=4)activeFx[0].remove();
      const fx=document.createElement('span');
      fx.className='botanical-splash-fx'+(fullWatering?'':' is-gentle');
      fx.setAttribute('aria-hidden','true');
      fx.innerHTML=fullWatering
        ? '<i class="drop d1"></i><i class="drop d2"></i><i class="drop d3"></i><i class="drop d4"></i><i class="drop d5"></i><i class="drop d6"></i><i class="drop d7"></i>' +
          '<i class="splash sp1"></i><i class="splash sp2"></i><i class="splash sp3"></i><i class="splash sp4"></i><i class="splash sp5"></i><i class="splash sp6"></i>' +
          '<i class="ripple r1"></i><i class="ripple r2"></i><i class="ripple r3"></i>' +
          '<i class="mist m1"></i><i class="mist m2"></i><i class="mist m3"></i><i class="mist m4"></i><i class="mist m5"></i><i class="mist m6"></i>' +
          '<i class="petal pt1"></i><i class="petal pt2"></i><i class="petal pt3"></i><i class="petal pt4"></i>'
        : '<i class="mist m1"></i><i class="mist m2"></i><i class="mist m3"></i><i class="petal pt1"></i><i class="petal pt2"></i>';
      bg.append(fx);
      setTimeout(()=>fx.remove(),fullWatering?3250:2450);
    }
    clearTimeout(waterFxTimer);
    waterFxTimer=setTimeout(()=>{
      bg?.classList.remove('watering-pulse');
    },fullWatering?3000:2400);
  }
  function handlePlantWaterTap() {
    if(!B)return;
    const state=loadBotanicalState(), today=app.today(), dev=loadBotanicalDev();
    const beforeView=B.describeView(state,today);
    const res=B.waterToday(state,today,{unlimited:dev.unlocked&&dev.unlimited});
    const afterView=res.watered?B.describeView(res.state,today):beforeView;
    if(res.watered){
      saveBotanicalState(res.state);
      if(navigator.vibrate)try{navigator.vibrate([14,35,10]);}catch{}
      const growFrom=afterView.speciesId===beforeView.speciesId?beforeView.days:-1;
      renderBotanical(growFrom);
      app.syncWateringReminder?.();
    }
    playWaterSound(res.watered);
    if(afterView.isHoliday){
      playHolidaySound(afterView,res.watered||afterView.stage==='full_bloom'||afterView.stage==='afterglow');
    } else if(afterView.days>=14||afterView.stage==='full_bloom'){
      playFullBloomSound(res.watered);
    }
    triggerWaterSplashEffect(res.watered);
    if(res.message)app.toast(res.message);
  }
  if($('homeBotanicalBg')){
    $('homeBotanicalBg').onclick=handlePlantWaterTap;
    bindRoleButtonKeydown($('homeBotanicalBg'),handlePlantWaterTap);
  }
  if($('btnWaterPlant'))$('btnWaterPlant').onclick=openBotanicalDetail;
  if($('btnBotanicalVisitor'))$('btnBotanicalVisitor').onclick=e=>{
    e.stopPropagation();
    const vid=$('btnBotanicalVisitor')?.dataset.visitorId;
    if(!B||!vid)return;
    const state=loadBotanicalState(), today=app.today();
    const res=B.interactWithVisitor(state,vid,today);
    saveBotanicalState(res.state);
    playVisitorChimeSound();
    const vBtn=$('btnBotanicalVisitor');
    if(vBtn){vBtn.classList.remove('visitor-flutter');void vBtn.offsetWidth;vBtn.classList.add('visitor-flutter');}
    if(res.bonusApplied)triggerWaterSplashEffect(true);
    renderBotanical();
    if(res.message)app.toast(res.message);
  };

  // ==========================================
  // 2. 每日抽籤動畫「今日運勢與生活日籤」＋日籤牆＋圖卡下載
  // ==========================================
  const FORTUNE_DRAW_RESET_KEY='lifespan_fortune_draw_reset_v2';
  let fortuneDrawTimers=[];
  function clearFortuneTimers() {
    for(const t of fortuneDrawTimers)clearTimeout(t);
    fortuneDrawTimers=[];
    stopFortuneDrawAudio();
  }
  function splitTemplePoemLines(text) {
    const raw=String(text||'').trim();
    if(!raw)return [];
    const parts=raw.split('，').filter(Boolean);
    if(parts.length===4)return [`${parts[0]}，${parts[1]}，`,`${parts[2]}，${parts[3]}`];
    return [raw];
  }
  function loadDailySlips() {
    if(!B||!B.DAILY_SLIPS_KEY)return [];
    let list=B.validateDailySlips(read(B.DAILY_SLIPS_KEY,[]));
    if(localStorage.getItem(FORTUNE_DRAW_RESET_KEY)!=='1'){
      const today=app.today();
      list=list.filter(s=>s.date!==today);
      localStorage.setItem(B.DAILY_SLIPS_KEY,JSON.stringify(list));
      localStorage.setItem(FORTUNE_DRAW_RESET_KEY,'1');
    }
    return list;
  }
  function saveDailySlips(list) {
    if(!B||!B.DAILY_SLIPS_KEY)return;
    localStorage.setItem(B.DAILY_SLIPS_KEY,JSON.stringify(B.validateDailySlips(list)));
  }
  function renderFortuneTubeSvg(meta) {
    const accent=meta?.accent||'#496b62';
    const bloom=meta?.bloomColor||'#c9882c';
    return `<svg class="fortune-tube-svg" viewBox="0 0 180 200" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ft_wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#8a623c"/>
          <stop offset="35%" stop-color="#b98a5a"/>
          <stop offset="72%" stop-color="#9e7144"/>
          <stop offset="100%" stop-color="#6e4b2b"/>
        </linearGradient>
        <linearGradient id="ft_rim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#5c3d22"/>
          <stop offset="50%" stop-color="#8c6239"/>
          <stop offset="100%" stop-color="#4e321a"/>
        </linearGradient>
        <linearGradient id="ft_stick" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7e7c1"/>
          <stop offset="100%" stop-color="#d4b077"/>
        </linearGradient>
      </defs>
      <ellipse class="ft-shadow" cx="90" cy="184" rx="44" ry="8" fill="${accent}" opacity=".16"/>
      <g class="ft-cylinder-group">
        <!-- 籤筒後方暗部 -->
        <ellipse cx="90" cy="84" rx="34" ry="9.5" fill="#3b2615"/>
        <!-- 15 支多層竹籤（後排 7 支 + 前排 7 支 + 中央抽出主籤） -->
        <g class="ft-sticks-bundle">
          <g class="ft-stick-item st-5"><rect x="60" y="39" width="5.2" height="54" rx="2.6" transform="rotate(-18 63 66)" fill="#cca66c" stroke="#8a6234" stroke-width=".8"/></g>
          <g class="ft-stick-item st-6"><rect x="69" y="33" width="5.4" height="58" rx="2.7" transform="rotate(-13 72 62)" fill="#d6b278" stroke="#8f6738" stroke-width=".8"/></g>
          <g class="ft-stick-item st-7"><rect x="78" y="29" width="5.4" height="62" rx="2.7" transform="rotate(-7 81 60)" fill="#cfa96f" stroke="#8a6234" stroke-width=".8"/></g>
          <g class="ft-stick-item st-8"><rect x="87" y="27" width="5.4" height="63" rx="2.7" transform="rotate(-1 90 58)" fill="#d8b57c" stroke="#8f6738" stroke-width=".8"/></g>
          <g class="ft-stick-item st-9"><rect x="96" y="29" width="5.4" height="62" rx="2.7" transform="rotate(6 99 60)" fill="#cfa96f" stroke="#8a6234" stroke-width=".8"/></g>
          <g class="ft-stick-item st-10"><rect x="105" y="33" width="5.4" height="58" rx="2.7" transform="rotate(12 108 62)" fill="#d6b278" stroke="#8f6738" stroke-width=".8"/></g>
          <g class="ft-stick-item st-11"><rect x="114" y="39" width="5.2" height="54" rx="2.6" transform="rotate(18 117 66)" fill="#cca66c" stroke="#8a6234" stroke-width=".8"/></g>

          <g class="ft-stick-item st-1"><rect x="64" y="35" width="5.8" height="57" rx="2.9" transform="rotate(-14 67 64)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".85"/><rect x="64" y="35" width="5.8" height="7" rx="2.5" transform="rotate(-14 67 64)" fill="#b34a3a" opacity=".78"/></g>
          <g class="ft-stick-item st-2"><rect x="73" y="30" width="5.8" height="60" rx="2.9" transform="rotate(-9 76 60)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".85"/></g>
          <g class="ft-stick-item st-12"><rect x="81" y="26" width="5.8" height="64" rx="2.9" transform="rotate(-4 84 58)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".85"/><rect x="81" y="26" width="5.8" height="7" rx="2.5" transform="rotate(-4 84 58)" fill="#b34a3a" opacity=".78"/></g>
          <g class="ft-stick-item st-3"><rect x="94" y="27" width="5.8" height="63" rx="2.9" transform="rotate(4 97 58)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".85"/></g>
          <g class="ft-stick-item st-13"><rect x="102" y="30" width="5.8" height="60" rx="2.9" transform="rotate(9 105 60)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".85"/><rect x="102" y="30" width="5.8" height="7" rx="2.5" transform="rotate(9 105 60)" fill="#b34a3a" opacity=".78"/></g>
          <g class="ft-stick-item st-4"><rect x="110" y="35" width="5.8" height="57" rx="2.9" transform="rotate(14 113 64)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".85"/></g>
          <g class="ft-stick-item st-14"><rect x="116" y="42" width="5.2" height="52" rx="2.6" transform="rotate(20 119 68)" fill="url(#ft_stick)" stroke="#9e7642" stroke-width=".8"/></g>

          <!-- 抽出的幸運主籤（紅金頂端） -->
          <g class="ft-stick-chosen">
            <rect x="86.5" y="22" width="7.2" height="74" rx="3.4" fill="#fff5d8" stroke="#a67432" stroke-width="1"/>
            <rect x="86.5" y="22" width="7.2" height="15" rx="3.4" fill="${bloom}"/>
            <line x1="90.1" y1="42" x2="90.1" y2="66" stroke="#8f5d24" stroke-width="1.2" stroke-dasharray="3 3" opacity=".72"/>
          </g>
        </g>
        <!-- 籤筒本體 -->
        <path d="M56 84 L62 172 C63 179 75 184 90 184 C105 184 117 179 118 172 L124 84 Z" fill="url(#ft_wood)" stroke="#593b20" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 竹節箍環 -->
        <path d="M58 106 C67 112 113 112 122 106" stroke="#664527" stroke-width="3.2" stroke-linecap="round" opacity=".65"/>
        <path d="M61 154 C70 160 110 160 119 154" stroke="#664527" stroke-width="3.2" stroke-linecap="round" opacity=".65"/>
        <!-- 筒口前緣 -->
        <path d="M56 84 C56 90 71 94 90 94 C109 94 124 90 124 84" stroke="url(#ft_rim)" stroke-width="4.2" stroke-linecap="round" fill="none"/>
        <!-- 中央紅底金框「籤」字牌 -->
        <rect x="78" y="116" width="24" height="32" rx="4" fill="#9c382c" stroke="#e6c07b" stroke-width="1.4"/>
        <text x="90" y="138" text-anchor="middle" fill="#fff4d6" font-size="16" font-weight="700" font-family="serif">運</text>
      </g>
      <!-- 抽出時散發的放射光芒與星點 -->
      <g class="ft-aura-rays" stroke="${bloom}" stroke-width="1.6" stroke-linecap="round">
        <line x1="90" y1="-2" x2="90" y2="10"/>
        <line x1="72" y1="4" x2="77" y2="15"/>
        <line x1="108" y1="4" x2="103" y2="15"/>
        <line x1="56" y1="15" x2="65" y2="23"/>
        <line x1="124" y1="15" x2="115" y2="23"/>
        <line x1="44" y1="31" x2="56" y2="35"/>
        <line x1="136" y1="31" x2="124" y2="35"/>
        <circle cx="66" cy="8" r="1.8" fill="${bloom}" stroke="none"/>
        <circle cx="114" cy="8" r="1.8" fill="${bloom}" stroke="none"/>
      </g>
    </svg>`;
  }
  function buildFortunePosterCanvas(slip) {
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1920;
    const ctx=canvas.getContext('2d');
    const meta=B.getSpeciesMeta(slip.plantId||slip.plantName);
    const f=slip.fortune||{level:'吉',subtitle:'安穩籤',badgeColor:'#4e7c64',tagline:'',stickNumber:1};
    // 1. 9:16 手機限動專用手作和紙底色 + 雙向柔和水彩花暈
    const bgGrad=ctx.createLinearGradient(0,0,1080,1920);
    bgGrad.addColorStop(0,'#faf6ee');bgGrad.addColorStop(0.5,'#f4ede0');bgGrad.addColorStop(1,'#e9dfcc');
    ctx.fillStyle=bgGrad;ctx.fillRect(0,0,1080,1920);
    const halo1=ctx.createRadialGradient(840,360,40,840,360,480);
    halo1.addColorStop(0,(meta.bloomColor||'#c9a97c')+'40');halo1.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=halo1;ctx.fillRect(0,0,1080,1920);
    const halo2=ctx.createRadialGradient(220,1520,30,220,1520,420);
    halo2.addColorStop(0,(meta.accent||'#52796f')+'22');halo2.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=halo2;ctx.fillRect(0,0,1080,1920);
    // 2. 雙層細緻御守海報框
    ctx.fillStyle='rgba(255,253,249,0.90)';
    ctx.beginPath();ctx.roundRect(72,110,936,1700,44);ctx.fill();
    ctx.strokeStyle='#d4c8b2';ctx.lineWidth=2.5;ctx.stroke();
    ctx.strokeStyle='rgba(196,176,140,0.48)';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.roundRect(96,134,888,1652,32);ctx.stroke();
    // 3. 置中刊頭日期與籤號（動態寬度膠囊）
    ctx.textAlign='center';
    ctx.fillStyle='#8c8170';ctx.font='600 24px Georgia,"Noto Sans TC",sans-serif';
    ctx.fillText(`DAILY FORTUNE   ·   ${slip.year}.${String(slip.monthNum).padStart(2,'0')}.${String(slip.dayNum).padStart(2,'0')}  ${slip.weekday}`,540,204);
    const stickPillText=`第 ${f.stickNumber} 籤${f.ganzhi?' · '+f.ganzhi:''}`;
    ctx.font='700 23px "Noto Sans TC",sans-serif';
    const stickPillW=Math.max(204,Math.ceil(ctx.measureText(stickPillText).width)+56);
    ctx.fillStyle=(f.badgeColor||'#c9543c')+'1c';
    ctx.beginPath();ctx.roundRect(540-stickPillW/2,232,stickPillW,46,23);ctx.fill();
    ctx.fillStyle=f.badgeColor||'#c9543c';
    ctx.fillText(stickPillText,540,264);
    // 4. 置中朱印大運勢印章（無下方小字）
    ctx.fillStyle=f.badgeColor||'#c9543c';
    ctx.beginPath();ctx.roundRect(433,312,214,214,36);ctx.fill();
    ctx.strokeStyle='rgba(255,253,248,0.45)';ctx.lineWidth=2.6;
    ctx.beginPath();ctx.roundRect(448,327,184,184,26);ctx.stroke();
    ctx.fillStyle='#fffdf8';ctx.font='700 88px Georgia,"Noto Serif TC",serif';
    ctx.fillText(f.level,540,450);
    // 5. 詩意短評與守護花
    const wrapLines=(text,maxW,font)=>{
      ctx.font=font;const lines=[];let cur='';
      for(const ch of String(text||'')){if(ctx.measureText(cur+ch).width>maxW){lines.push(cur);cur=ch;}else cur+=ch;}
      if(cur)lines.push(cur);return lines;
    };
    ctx.fillStyle='#2b2620';let ty=590;
    for(const wl of wrapLines(f.tagline,740,'700 34px "Noto Serif TC","Noto Sans TC",serif').slice(0,2)){ctx.fillText(wl,540,ty);ty+=48;}
    ctx.fillStyle=meta.accent||'#3e6b5e';ctx.font='600 24px "Noto Sans TC",sans-serif';
    ctx.fillText(`今日守護花：${slip.plantName}  ·  ${slip.flowerLanguage}`,540,ty+14);
    // 6. 幸運三欄速覽
    const ly=Math.max(ty+62,742);
    ctx.fillStyle='#f7f2e8';ctx.beginPath();ctx.roundRect(136,ly,808,128,24);ctx.fill();
    ctx.strokeStyle='#e5dccb';ctx.lineWidth=1.4;ctx.stroke();
    const cols=[{x:270,l:'幸運數字',v:(slip.luckyNumbers||[]).join(' · '),c:f.badgeColor||'#c9543c',f:'700 33px Georgia,serif'},
      {x:540,l:'幸運色',v:slip.luckyColor?.name||'青瓷綠',c:'#2b2620',f:'700 27px "Noto Sans TC",sans-serif',sw:slip.luckyColor?.hex||'#5c8a78'},
      {x:810,l:'吉時・方位',v:`${(slip.luckyTime||'').replace(/^\S+\s*/,'')} ${slip.luckyDirection||''}`,c:'#2b2620',f:'600 23px "Noto Sans TC",sans-serif'}];
    cols.forEach((col,i)=>{
      if(i>0){ctx.strokeStyle='#e2d9c8';ctx.beginPath();ctx.moveTo(136+269*i,ly+26);ctx.lineTo(136+269*i,ly+102);ctx.stroke();}
      ctx.fillStyle='#857b6b';ctx.font='600 20px "Noto Sans TC",sans-serif';ctx.fillText(col.l,col.x,ly+45);
      ctx.fillStyle=col.c;ctx.font=col.f;
      if(col.sw){ctx.fillText(col.v,col.x+14,ly+94);ctx.fillStyle=col.sw;ctx.beginPath();ctx.arc(col.x-54,ly+85,10,0,Math.PI*2);ctx.fill();}
      else ctx.fillText(col.v,col.x,ly+94);
    });
    // 7. 三項運勢能量條與各自一句話詳解
    const ay=ly+150;
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(136,ay,808,282,24);ctx.fill();
    ctx.strokeStyle='#ebe3d5';ctx.stroke();
    ctx.textAlign='left';
    let aRowY=ay+46;
    (slip.aspects||[]).forEach((a,i)=>{
      if(i>0){ctx.strokeStyle='#efe8dc';ctx.beginPath();ctx.moveTo(168,aRowY-26);ctx.lineTo(912,aRowY-26);ctx.stroke();}
      ctx.fillStyle='#2b2620';ctx.font='700 24px "Noto Sans TC",sans-serif';ctx.fillText(a.label,168,aRowY);
      for(let k=0;k<5;k++){ctx.fillStyle=k<a.score?(f.badgeColor||'#c9543c'):'#e0d8c8';ctx.beginPath();ctx.arc(810+k*22,aRowY-8,7,0,Math.PI*2);ctx.fill();}
      ctx.fillStyle='#5c5448';ctx.font='500 22px "Noto Sans TC",sans-serif';ctx.fillText(a.note,168,aRowY+34);
      aRowY+=90;
    });
    // 8. 雙欄 宜 / 忌
    const by=ay+304;
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(136,by,390,182,22);ctx.fill();ctx.strokeStyle='#ebe3d5';ctx.stroke();
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(554,by,390,182,22);ctx.fill();ctx.strokeStyle='#ebe3d5';ctx.stroke();
    ctx.fillStyle=meta.accent||'#3e6b5e';ctx.font='700 25px "Noto Sans TC",sans-serif';ctx.fillText('宜',168,by+44);
    ctx.fillStyle='#2f2a24';let y1=by+80;
    for(const line of (slip.doList||[]).slice(0,2)){for(const wl of wrapLines(line,326,'500 21px "Noto Sans TC",sans-serif').slice(0,2)){ctx.fillText(wl,168,y1);y1+=28;}y1+=4;}
    ctx.fillStyle='#b34c3c';ctx.font='700 25px "Noto Sans TC",sans-serif';ctx.fillText('忌',586,by+44);
    ctx.fillStyle='#453e37';let y2=by+80;
    for(const line of (slip.avoidList||[]).slice(0,2)){for(const wl of wrapLines(line,326,'500 21px "Noto Sans TC",sans-serif').slice(0,2)){ctx.fillText(wl,586,y2);y2+=28;}y2+=4;}
    // 9. 幸運陪伴物
    const cy=by+202;
    ctx.fillStyle=(meta.bloomColor||'#c9a97c')+'1c';ctx.beginPath();ctx.roundRect(136,cy,808,110,22);ctx.fill();
    ctx.strokeStyle=(meta.bloomColor||'#c9a97c')+'44';ctx.stroke();
    ctx.fillStyle='#786f60';ctx.font='600 20px "Noto Sans TC",sans-serif';ctx.fillText('今日幸運陪伴物',170,cy+38);
    ctx.fillStyle='#2b2620';ctx.font='700 28px "Noto Sans TC",sans-serif';
    ctx.fillText(slip.luckyItem?slip.luckyItem.name:'把身邊每一樣物品都好好照顧',170,cy+80);
    // 10. 公廟四句籤詩（兩行對仗排版）與 9:16 刊尾署名
    ctx.textAlign='center';
    ctx.fillStyle='#4a4339';
    const poemFont='500 26px "Noto Serif TC","Noto Sans TC",serif';
    const poemRaw=f.poem||slip.quote||'';
    const poemLines=splitTemplePoemLines(poemRaw).flatMap(l=>wrapLines(l,760,poemFont)).slice(0,2);
    const poemStartY=poemLines.length>1?Math.min(1612,Math.max(cy+164,1580)):1632;
    ctx.font=poemFont;
    poemLines.forEach((line,idx)=>ctx.fillText(line,540,poemStartY+idx*44));
    ctx.fillStyle='#968c7b';ctx.font='600 21px Georgia,"Noto Sans TC",sans-serif';
    ctx.fillText('期效管家  ·  把日子，照顧好。',540,1738);
    return canvas;
  }
  function canvasToPngBlob(canvas) {
    return new Promise(resolve=>{
      if(typeof canvas.toBlob==='function'){
        canvas.toBlob(blob=>{
          if(blob){resolve(blob);return;}
          try{
            const dataUrl=canvas.toDataURL('image/png');
            const bin=atob(dataUrl.split(',')[1]||'');
            const arr=new Uint8Array(bin.length);
            for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
            resolve(new Blob([arr],{type:'image/png'}));
          }catch{resolve(null);}
        },'image/png');
        return;
      }
      try{
        const dataUrl=canvas.toDataURL('image/png');
        const bin=atob(dataUrl.split(',')[1]||'');
        const arr=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
        resolve(new Blob([arr],{type:'image/png'}));
      }catch{resolve(null);}
    });
  }
  function isIosMobile() {
    const ua=navigator.userAgent||'';
    return /iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  }
  function triggerBlobDownload(blob, dataUrl, fileName) {
    const useBlob=blob&&typeof URL.createObjectURL==='function';
    const url=useBlob?URL.createObjectURL(blob):dataUrl;
    const link=document.createElement('a');
    link.href=url;
    link.download=fileName;
    link.rel='noopener';
    link.style.display='none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    if(useBlob)setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function openPosterImagePreview({dataUrl,blob,fileName,shareTitle,shareText,fallbackCopyText,hint}) {
    document.getElementById('posterImagePreviewOverlay')?.remove();
    const overlay=document.createElement('div');
    overlay.id='posterImagePreviewOverlay';
    overlay.style.cssText='position:fixed;inset:0;z-index:2147483640;background:rgba(12,13,16,.86);backdrop-filter:blur(8px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;box-sizing:border-box;';
    const tip=document.createElement('p');
    tip.textContent=hint||'長按下方圖片即可「複製圖片」或「儲存至相簿」';
    tip.style.cssText='margin:0;color:#f4f5f7;font-size:14px;font-weight:600;text-align:center;';
    const img=document.createElement('img');
    img.src=dataUrl;
    img.alt=shareTitle||'今日運勢籤';
    img.style.cssText='max-width:min(86vw,340px);max-height:66vh;border-radius:18px;box-shadow:0 16px 40px rgba(0,0,0,.45);-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;pointer-events:auto;';
    const actions=document.createElement('div');
    actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;justify-content:center;';
    const makeBtn=(label,primary,onClick)=>{
      const b=document.createElement('button');
      b.type='button';
      b.textContent=label;
      b.style.cssText=`padding:10px 16px;border-radius:999px;border:1px solid ${primary?'rgba(134,212,174,.45)':'rgba(255,255,255,.22)'};background:${primary?'#2b6b4f':'#38383f'};color:#f4f5f7;font-size:14px;font-weight:600;cursor:pointer;`;
      b.onclick=onClick;
      return b;
    };
    const plugin=getWidgetPlugin();
    const canNativeShare=!!(plugin&&typeof plugin.shareImage==='function');
    const canWebShare=!!(navigator.share&&navigator.canShare);
    if(canNativeShare||canWebShare){
      actions.appendChild(makeBtn('系統分享／存相簿',true,async()=>{
        try{
          if(canNativeShare){await plugin.shareImage({dataUrl,fileName,title:shareTitle,text:shareText});return;}
          if(blob){
            const file=new File([blob],fileName,{type:'image/png'});
            if(navigator.canShare({files:[file]})){await navigator.share({files:[file],title:shareTitle,text:shareText});return;}
          }
          app.toast('此裝置不支援系統圖片分享，請直接長按上方圖片');
        }catch(e){if(e?.name!=='AbortError')app.toast('請直接長按上方圖片儲存或複製');}
      }));
    }
    if(fallbackCopyText&&navigator.clipboard?.writeText){
      actions.appendChild(makeBtn('複製文字版',false,async()=>{
        try{await navigator.clipboard.writeText(fallbackCopyText);app.toast('已複製運勢文字');}
        catch{app.toast('無法存取剪貼簿，請長按上方圖片');}
      }));
    }
    actions.appendChild(makeBtn('關閉',false,()=>overlay.remove()));
    overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});
    overlay.append(tip,img,actions);
    document.body.appendChild(overlay);
  }
  async function copyDailySlipImage(slip) {
    try {
      const canvas=buildFortunePosterCanvas(slip);
      const fileName=`今日運勢籤_${slip.date}.png`;
      const dataUrl=canvas.toDataURL('image/png');
      const stickLabel=`第 ${slip.fortune?.stickNumber||1} 籤${slip.fortune?.ganzhi?'・'+slip.fortune.ganzhi:''}`;
      const summary=`【今日運勢：${slip.fortune?.level||'吉'}（${stickLabel}）】\n${slip.fortune?.tagline||''}\n幸運數字：${(slip.luckyNumbers||[]).join('、')}｜幸運色：${slip.luckyColor?.name||''}\n${splitTemplePoemLines(slip.fortune?.poem||slip.quote).join('\n')}`;
      const plugin=getWidgetPlugin();
      if(plugin&&typeof plugin.copyImageToClipboard==='function'){
        try {
          await plugin.copyImageToClipboard({dataUrl,fileName});
          app.toast('已複製運勢圖片，可直接貼上分享');
          return;
        } catch {}
      }
      if(navigator.clipboard&&typeof window.ClipboardItem==='function'){
        try {
          const blobPromise=canvasToPngBlob(canvas).then(b=>{if(!b)throw new Error('empty');return b;});
          await navigator.clipboard.write([new window.ClipboardItem({'image/png':blobPromise})]);
          app.toast('已複製運勢圖片，可直接貼上分享');
          return;
        } catch {
          try {
            const blob=await canvasToPngBlob(canvas);
            if(blob){
              await navigator.clipboard.write([new window.ClipboardItem({'image/png':blob})]);
              app.toast('已複製運勢圖片，可直接貼上分享');
              return;
            }
          } catch {}
        }
      }
      const blob=await canvasToPngBlob(canvas);
      openPosterImagePreview({
        dataUrl,blob,fileName,
        shareTitle:`今日運勢：${slip.fortune?.level||'吉'}`,
        shareText:`${slip.date} 今日抽到「${slip.fortune?.level||'吉'}」`,
        fallbackCopyText:summary,
        hint:'此瀏覽器限制直接寫入圖片剪貼簿，請長按下方圖片選擇「複製」'
      });
    } catch {
      app.toast('無法產生運勢圖片，請稍後再試');
    }
  }
  async function shareOrDownloadDailySlip(slip) {
    try {
      const canvas=buildFortunePosterCanvas(slip);
      const fileName=`今日運勢籤_${slip.date}.png`;
      const dataUrl=canvas.toDataURL('image/png');
      const shareTitle=`今日運勢：${slip.fortune?.level||'吉'}`;
      const shareText=`${slip.date} 今日抽到「${slip.fortune?.level||'吉'}」· 幸運數字 ${(slip.luckyNumbers||[]).join('、')}`;
      const plugin=getWidgetPlugin();
      if(plugin&&typeof plugin.shareImage==='function'){
        try {
          await plugin.shareImage({dataUrl,fileName,title:shareTitle,text:shareText});
          return;
        } catch {}
      }
      const blob=await canvasToPngBlob(canvas);
      if(blob&&navigator.share&&navigator.canShare){
        try {
          const file=new File([blob],fileName,{type:'image/png'});
          if(navigator.canShare({files:[file]})){
            await navigator.share({files:[file],title:shareTitle,text:shareText});
            return;
          }
        } catch(err) {
          if(err?.name==='AbortError')return;
        }
      }
      if(plugin&&typeof plugin.saveImageToGallery==='function'){
        try {
          await plugin.saveImageToGallery({dataUrl,fileName});
          app.toast('已儲存運勢圖片至手機相簿（Pictures/期效管家）');
          return;
        } catch {}
      }
      if(isIosMobile()){
        openPosterImagePreview({
          dataUrl,blob,fileName,shareTitle,shareText,
          hint:'請長按下方圖片並選擇「儲存至照片」'
        });
        return;
      }
      triggerBlobDownload(blob,dataUrl,fileName);
      app.toast('已下載 9:16 運勢圖片');
    } catch(err) {
      if(err?.name==='AbortError')return;
      app.toast('無法匯出運勢圖片，請稍後再試');
    }
  }
  function renderDailySlipResult(slip, slips, justDrawn = false) {
    const meta=B.getSpeciesMeta(slip.plantId||slip.plantName);
    const f=slip.fortune||{level:'吉',subtitle:'安穩籤',badgeColor:'#4e7c64',tagline:'',stickNumber:1};
    const renderDots=score=>`<span class="fortune-dots" aria-label="${score} 分（滿分 5 分）">${[1,2,3,4,5].map(i=>`<i class="${i<=score?'on':''}"></i>`).join('')}</span>`;
    const aspectsHtml=(slip.aspects||[]).map(a=>`<div class="fortune-aspect-row"><div class="fortune-aspect-head"><span>${esc(a.label)}</span>${renderDots(a.score)}</div><p>${esc(a.note)}</p></div>`).join('');
    const luckyHtml=slip.luckyItem
      ? `<div class="slip-lucky-strip"><div class="slip-lucky-strip-copy"><span class="sls-tag">幸運物</span><strong>${esc(slip.luckyItem.name)}</strong><span class="sls-sub">陪伴 ${slip.luckyItem.elapsedDays} 天</span></div><button type="button" class="slip-lucky-open" id="btnSlipOpenLucky">查看</button></div>`
      : '';
    const doText=(slip.doList||[])[0]||'';
    const avoidText=(slip.avoidList||[])[0]||'';
    const poemHtml=splitTemplePoemLines(f.poem||slip.quote).map(esc).join('<br>');
    open('今日運勢籤',`<div class="paper-slip-card is-editorial ${justDrawn?'is-just-drawn':''}" style="--slip-accent:${esc(meta.accent)};--slip-bloom:${esc(meta.bloomColor)};--fortune-color:${esc(f.badgeColor)}"><div class="paper-slip-inner"><div class="fortune-compact-hero"><div class="fortune-seal-box"><span class="fortune-seal-level">${esc(f.level)}</span></div><div class="fortune-hero-mid"><div class="fortune-hero-meta"><span>${slip.year}.${String(slip.monthNum).padStart(2,'0')}.${String(slip.dayNum).padStart(2,'0')} ${esc(slip.weekday)}</span><span class="fortune-stick-no">第 ${f.stickNumber} 籤${f.ganzhi?`・${esc(f.ganzhi)}`:''}</span></div><p class="fortune-tagline">${esc(f.tagline)}</p><div class="fortune-flower-caption"><strong>${esc(slip.plantName)}</strong> · ${esc(slip.flowerLanguage)}</div></div><div class="fortune-flower-medallion">${B.renderFlowerPortraitSvg(slip.plantId)}</div></div><div class="fortune-lucky-grid"><div class="fortune-lucky-cell"><span class="flc-label">幸運數字</span><strong class="flc-value flc-num">${esc((slip.luckyNumbers||[]).join(' · '))}</strong></div><div class="fortune-lucky-cell"><span class="flc-label">幸運色</span><strong class="flc-value"><i class="flc-swatch" style="background:${esc(slip.luckyColor?.hex||'#5c8a78')}"></i>${esc(slip.luckyColor?.name||'青瓷綠')}</strong></div><div class="fortune-lucky-cell"><span class="flc-label">吉時・方位</span><strong class="flc-value flc-small">${esc((slip.luckyTime||'').replace(/^\S+\s*/,''))} ${esc(slip.luckyDirection||'')}</strong></div></div><div class="fortune-aspects-box">${aspectsHtml}</div><div class="paper-slip-almanac is-two-col"><div class="slip-col"><span class="slip-badge is-do">宜</span><span class="slip-col-text">${esc(doText)}</span></div><div class="slip-col"><span class="slip-badge is-avoid">忌</span><span class="slip-col-text">${esc(avoidText)}</span></div></div>${luckyHtml}<p class="paper-slip-quote">${poemHtml}</p></div></div><div class="fortune-action-row"><button type="button" class="fortune-share-primary" id="btnShareSlipNative">分享 / 下載</button>${button('btnCopySlipImg','複製圖片')}${button('btnReplayFortuneDraw','重播')}${button('btnOpenSlipWall',`日籤牆(${slips.length})`)}</div>`,'dailySlip');
    $('btnShareSlipNative').onclick=()=>shareOrDownloadDailySlip(slip);
    $('btnCopySlipImg').onclick=()=>copyDailySlipImage(slip);
    $('btnReplayFortuneDraw').onclick=()=>openDailySlip(false,true);
    $('btnOpenSlipWall').onclick=()=>openDailySlip(true,false);
    if($('btnSlipOpenLucky')&&slip.luckyItem?.id){
      $('btnSlipOpenLucky').onclick=()=>{dialog.close();app.openLocalSheet?.(slip.luckyItem.id);};
    }
  }
  function openDailySlip(showWall = false, forceAnimate = false) {
    if(!B||typeof B.generateDailySlip!=='function')return;
    clearFortuneTimers();
    const state=loadBotanicalState(), today=app.today();
    const slip=B.generateDailySlip(state,app.data().items,today,new Date());
    const existingSlips=loadDailySlips();
    const alreadyDrawn=existingSlips.some(s=>s.date===today);

    if(showWall){
      const slips=B.upsertDailySlip(existingSlips,slip);
      saveDailySlips(slips);
      const wallCards=slips.map(s=>{
        const stickBadge=s.stickNumber?`第 ${s.stickNumber} 籤${s.ganzhi?`・${esc(s.ganzhi)}`:''} · `:'';
        const wallPoemHtml=splitTemplePoemLines(s.quote).map(esc).join('<br>');
        return `<div class="slip-wall-item"><div class="slip-wall-art">${B.renderFlowerPortraitSvg(s.plantId||'eucalyptus')}</div><div class="slip-wall-body"><div class="slip-wall-head"><strong>${esc(s.date)} ${esc(s.weekday)}</strong><span class="slip-wall-fortune" style="--wf-color:${esc(s.fortuneColor||'#4e7c64')}">${esc(s.fortuneLevel||'吉')}</span></div><div class="slip-wall-meta">${stickBadge}${esc(s.plantName)}${s.luckyNumbers?.length?` · 幸運數 ${esc(s.luckyNumbers.join(' / '))}`:''}</div>${s.luckyName?`<div class="slip-wall-lucky">幸運陪伴物：${esc(s.luckyName)}</div>`:''}<p class="slip-wall-quote">${wallPoemHtml}</p></div></div>`;
      }).join('');
      open('生活日籤牆',`<p class="slip-wall-sub">已收藏最近 ${slips.length} 張每日運勢籤（最多保留 30 天）</p><div class="slip-wall-list">${wallCards||'<p class="board-empty-hint">尚無抽籤紀錄</p>'}</div><div class="feature-actions">${button('btnBackToTodaySlip','回到今日運勢籤')}</div>`,'dailySlipWall');
      $('btnBackToTodaySlip').onclick=()=>openDailySlip(false,false);
      return;
    }

    if(!alreadyDrawn||forceAnimate){
      const meta=B.getSpeciesMeta(slip.plantId||slip.plantName);
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      open('今日抽籤',`<div class="fortune-draw-stage is-shaking" id="fortuneDrawStage" style="--slip-accent:${esc(meta.accent)};--slip-bloom:${esc(meta.bloomColor)}"><span class="fortune-ritual-halo" aria-hidden="true"></span><span class="fortune-sparks" aria-hidden="true"><i class="fs1"></i><i class="fs2"></i><i class="fs3"></i><i class="fs4"></i><i class="fs5"></i><i class="fs6"></i><i class="fs7"></i><i class="fs8"></i><i class="fs9"></i><i class="fs10"></i><i class="fs11"></i><i class="fs12"></i></span>${renderFortuneTubeSvg(meta)}<p class="fortune-draw-status" id="fortuneDrawStatus">正在搖動籤筒，替你抽出今日運勢…</p><button type="button" class="fortune-skip-btn" id="btnSkipFortuneDraw">立即揭曉</button></div>`,'dailySlipDraw');
      if(!reduced)playFortuneShakeSound();
      if(navigator.vibrate)try{navigator.vibrate([12,45,14,45,18]);}catch{}
      const finishReveal=()=>{
        clearFortuneTimers();
        if(!dialog.open||dialogPurpose!=='dailySlipDraw')return;
        playFortuneRevealSound();
        const nextSlips=B.upsertDailySlip(loadDailySlips(),slip);
        saveDailySlips(nextSlips);
        let bonusMsg='';
        if(!alreadyDrawn&&typeof B.grantFortuneWaterBonus==='function'){
          const curState=loadBotanicalState();
          const beforeV=B.describeView(curState,today);
          const bonus=B.grantFortuneWaterBonus(curState,today);
          if(bonus.granted){
            saveBotanicalState(bonus.state);
            const afterV=B.describeView(bonus.state,today);
            const growFrom=afterV.speciesId===beforeV.speciesId?beforeV.days:-1;
            renderBotanical(growFrom);
            if(bonus.justFullBloom)playFullBloomSound(true);
            bonusMsg=bonus.message||'';
          } else {
            renderBotanical();
          }
        } else {
          renderBotanical();
        }
        renderDailySlipResult(slip,nextSlips,true);
        if(bonusMsg)setTimeout(()=>app.toast(bonusMsg),420);
      };
      $('btnSkipFortuneDraw').onclick=finishReveal;
      $('fortuneDrawStage').onclick=e=>{if(e.target.id!=='btnSkipFortuneDraw')finishReveal();};
      if(reduced){
        fortuneDrawTimers.push(setTimeout(finishReveal,260));
      } else {
        fortuneDrawTimers.push(setTimeout(()=>{
          const stage=$('fortuneDrawStage'), status=$('fortuneDrawStatus');
          if(!stage||!dialog.open||dialogPurpose!=='dailySlipDraw')return;
          stage.classList.remove('is-shaking');
          stage.classList.add('is-rising');
          if(status)status.textContent=`抽出第 ${slip.fortune.stickNumber} 籤，展開今日運勢…`;
          playFortuneRiseSound();
          if(navigator.vibrate)try{navigator.vibrate(22);}catch{}
        },1150));
        fortuneDrawTimers.push(setTimeout(finishReveal,2000));
      }
      return;
    }

    const slips=B.upsertDailySlip(existingSlips,slip);
    saveDailySlips(slips);
    renderBotanical();
    renderDailySlipResult(slip,slips,false);
  }
  dialog.addEventListener('close',clearFortuneTimers);
  if($('btnDailySlip'))$('btnDailySlip').onclick=()=>openDailySlip(false,false);

  // ==========================================
  // 4. 物盡其用：卡片快速打卡 (+1)、單次成本、長情里程碑與惜物暖陽加成
  // ==========================================
  function awardCareSunlight(reason) {
    if(!B||typeof B.recordCareSunlight!=='function')return null;
    const state=loadBotanicalState(), today=app.today();
    const before=B.describeView(state,today);
    const res=B.recordCareSunlight(state,today,reason);
    if(res.triggered){
      saveBotanicalState(res.state);
      const after=B.describeView(res.state,today);
      const growFrom=after.speciesId===before.speciesId?before.days:-1;
      renderBotanical(growFrom);
      if(res.bonusGrowth){
        playVisitorChimeSound();
        triggerWaterSplashEffect(true);
      }
      if(res.message)setTimeout(()=>app.toast(res.message),350);
    }
    return res;
  }
  function onItemArchived(archiveEntry) {
    if(!archiveEntry)return;
    const today=app.today();
    const onTime=!archiveEntry.endDate||archiveEntry.endDate>=today;
    if(onTime)awardCareSunlight(`期限內用完「${archiveEntry.name||'物品'}」`);
    syncAndroidWidget();
  }
  function logItemUsage(itemId) {
    const item=app.data().items.find(it=>it.id===itemId);
    if(!item)return false;
    const today=app.today(), ym=today.slice(0,7);
    item.usageCount=(Number.isInteger(item.usageCount)&&item.usageCount>0?item.usageCount:0)+1;
    item.lastUsedDate=today;
    if(!item.usageByMonth||typeof item.usageByMonth!=='object')item.usageByMonth={};
    item.usageByMonth[ym]=(Number.isInteger(item.usageByMonth[ym])?item.usageByMonth[ym]:0)+1;
    item.updatedAt=Date.now();
    app.save();
    app.render();
    const price=typeof item.price==='number'&&Number.isFinite(item.price)&&item.price>0?item.price:0;
    const costNote=price>0?`・每次約 $${Math.round(price/item.usageCount)}`:'';
    if(navigator.vibrate)try{navigator.vibrate(12);}catch{}
    const hitMilestone=[10,30,100].includes(item.usageCount);
    if(hitMilestone){
      playVisitorChimeSound();
      app.toast(`達成里程碑！「${item.name}」累計使用滿 ${item.usageCount} 次${costNote}`);
    } else {
      app.toast(`已記錄使用「${item.name}」（累計 ${item.usageCount} 次${costNote}）`);
    }
    awardCareSunlight(`完成「${item.name}」物盡其用打卡`);
    renderBotanical();
    return true;
  }
  function decorateCard(card, item) {
    if(!card||!item||item.usageState==='pending')return;
    const uses=Number.isInteger(item.usageCount)&&item.usageCount>0?item.usageCount:0;
    const price=typeof item.price==='number'&&Number.isFinite(item.price)&&item.price>0?item.price:0;
    const milestone=B&&typeof B.getItemMilestone==='function'?B.getItemMilestone(item,app.today()):null;
    if(!item.trackUsage&&uses===0&&price===0&&!milestone)return;
    const summary=card.querySelector('.card-summary');if(!summary)return;
    summary.querySelector('.card-usage-row')?.remove();
    const row=document.createElement('div');row.className='card-usage-row';
    const left=document.createElement('div');left.className='card-usage-left';
    if(milestone){
      const chip=document.createElement('span');
      chip.className=`card-milestone-chip is-${milestone.tier}`;
      chip.textContent=milestone.label;
      chip.title=milestone.detail;
      left.append(chip);
    }
    if(item.trackUsage||uses>0||price>0){
      const info=document.createElement('span');info.className='card-usage-meta';
      if(uses>0&&price>0)info.textContent=`已用 ${uses} 次・每次 $${Math.round(price/uses)}`;
      else if(uses>0)info.textContent=`已用 ${uses} 次`;
      else if(price>0)info.textContent=`購入 $${Math.round(price)}・待打卡`;
      else info.textContent='尚未打卡';
      left.append(info);
    }
    row.append(left);
    if(item.trackUsage){
      const plus=document.createElement('button');
      plus.type='button';
      plus.className='card-usage-plus-btn'+(item.lastUsedDate===app.today()?' is-used-today':'');
      plus.textContent='+1';
      plus.setAttribute('aria-label',`記錄今日使用 ${item.name}`);
      plus.title='記錄今日使用 (+1)';
      const stop=e=>{e.stopPropagation();};
      plus.addEventListener('pointerdown',stop);
      plus.addEventListener('touchstart',stop,{passive:true});
      plus.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();logItemUsage(item.id);});
      row.append(plus);
    }
    const metricMain=summary.querySelector('.card-metric-main');
    if(metricMain)summary.insertBefore(row,metricMain);
    else summary.append(row);
  }
  if($('btnSheetUseToday'))$('btnSheetUseToday').onclick=()=>{
    if(app.sheetScope()!=='local')return;
    const id=app.activeId();if(!id)return;
    if(logItemUsage(id)){
      const item=app.data().items.find(it=>it.id===id);
      if(item)sheet(item);
    }
  };

  // ==========================================
  // 4B. 月度惜物生活誌（Monthly Digest ＋ 9:16 社群分享圖卡）
  // ==========================================
  function shiftMonthStr(monthStr, delta) {
    const [y,m]=String(monthStr||app.today().slice(0,7)).split('-').map(Number);
    const d=new Date(Date.UTC(y,(m-1)+delta,1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`;
  }
  function buildMonthlyDigestPosterCanvas(digest) {
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1920;
    const ctx=canvas.getContext('2d');
    const bg=ctx.createLinearGradient(0,0,1080,1920);
    bg.addColorStop(0,'#f8f4ec');bg.addColorStop(0.55,'#f1eadc');bg.addColorStop(1,'#e6dcc8');
    ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1920);
    const halo=ctx.createRadialGradient(840,340,40,840,340,460);
    halo.addColorStop(0,'rgba(92,138,120,0.22)');halo.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=halo;ctx.fillRect(0,0,1080,1920);
    ctx.fillStyle='rgba(255,253,249,0.92)';
    ctx.beginPath();ctx.roundRect(72,110,936,1700,44);ctx.fill();
    ctx.strokeStyle='#d4c8b2';ctx.lineWidth=2.5;ctx.stroke();
    ctx.strokeStyle='rgba(196,176,140,0.45)';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.roundRect(96,134,888,1652,32);ctx.stroke();

    ctx.textAlign='center';
    ctx.fillStyle='#8c8170';ctx.font='600 24px Georgia,"Noto Sans TC",sans-serif';
    ctx.fillText('MONTHLY JOURNAL  ·  月度惜物生活誌',540,214);
    ctx.fillStyle='#2b2620';ctx.font='700 62px "Noto Serif TC","Noto Sans TC",serif';
    ctx.fillText(digest.monthLabel,540,308);
    ctx.fillStyle='#5c7b6e';ctx.font='600 26px "Noto Sans TC",sans-serif';
    ctx.fillText('把每一份日常都妥善安放，時間自會回報豐盈',540,364);

    // 4 大核心指標卡（2x2，依該月份實際資料顯示）
    const kpis=[
      {l:'零浪費達成率',v:digest.zeroWasteRate!=null?`${digest.zeroWasteRate}%`:'—',s:digest.archivedTotalCount>0?`期限內完用 ${digest.archivedOnTimeCount}/${digest.archivedTotalCount} 件`:'該月尚無封存紀錄',c:'#3e6b5e'},
      {l:'估計守住金額',v:digest.savedValue>0?`$${digest.savedValue.toLocaleString()}`:'$0',s:'期限內用完物品價值',c:'#c9882c'},
      {l:'當月物盡其用',v:`${digest.totalUsageCheckins} 次`,s:`當月暖陽加成 ${digest.careSunlightDays} 天`,c:'#c9543c'},
      {l:'當月花園收穫',v:`${digest.bloomedThisMonth.length} 朵`,s:`新訪客 ${digest.visitorsMetCount} 位 · 日籤 ${digest.slipsCount} 張`,c:'#5a7fb8'}
    ];
    kpis.forEach((k,idx)=>{
      const col=idx%2, row=Math.floor(idx/2);
      const x=136+col*418, y=428+row*226;
      ctx.fillStyle='#faf6ee';ctx.beginPath();ctx.roundRect(x,y,390,198,26);ctx.fill();
      ctx.strokeStyle='#e5dccb';ctx.lineWidth=1.4;ctx.stroke();
      ctx.textAlign='left';
      ctx.fillStyle='#786f60';ctx.font='600 23px "Noto Sans TC",sans-serif';ctx.fillText(k.l,x+30,y+50);
      ctx.fillStyle=k.c;ctx.font='700 54px Georgia,"Noto Sans TC",sans-serif';ctx.fillText(k.v,x+30,y+122);
      ctx.fillStyle='#5c5448';ctx.font='500 21px "Noto Sans TC",sans-serif';ctx.fillText(k.s,x+30,y+166);
    });

    // 最高 CP 值好物 Top 3
    const by=908;
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(136,by,808,350,26);ctx.fill();
    ctx.strokeStyle='#ebe3d5';ctx.stroke();
    ctx.textAlign='left';
    ctx.fillStyle='#2b2620';ctx.font='700 28px "Noto Sans TC",sans-serif';
    ctx.fillText(`${digest.monthLabel} 高 CP 值愛用好物`,170,by+56);
    if(digest.bestValueItems.length){
      digest.bestValueItems.forEach((it,i)=>{
        const ry=by+122+i*82;
        if(i>0){ctx.strokeStyle='#efe8dc';ctx.beginPath();ctx.moveTo(170,ry-36);ctx.lineTo(910,ry-36);ctx.stroke();}
        ctx.fillStyle='#c9882c';ctx.font='700 26px Georgia,serif';ctx.fillText(`0${i+1}`,170,ry);
        ctx.fillStyle='#2b2620';ctx.font='700 26px "Noto Sans TC",sans-serif';ctx.fillText(String(it.name).slice(0,16),226,ry);
        ctx.textAlign='right';
        ctx.fillStyle='#3e6b5e';ctx.font='700 25px "Noto Sans TC",sans-serif';ctx.fillText(`每次 $${it.unitCost}（累計 ${it.uses} 次）`,910,ry);
        ctx.textAlign='left';
      });
    } else {
      ctx.fillStyle='#786f60';ctx.font='500 24px "Noto Sans TC",sans-serif';
      ctx.fillText('該月份尚無填寫金額與打卡紀錄的愛用好物',170,by+142);
    }

    // 最長情陪伴物 & 本月花朵紀錄
    const cy=1292;
    ctx.fillStyle='#f7f2e8';ctx.beginPath();ctx.roundRect(136,cy,808,290,26);ctx.fill();
    ctx.strokeStyle='#e5dccb';ctx.stroke();
    ctx.fillStyle='#786f60';ctx.font='600 22px "Noto Sans TC",sans-serif';
    ctx.fillText('當月最長情陪伴物',170,cy+52);
    ctx.fillStyle='#2b2620';ctx.font='700 32px "Noto Sans TC",sans-serif';
    ctx.fillText(digest.longestCompanion?`${digest.longestCompanion.name} · 陪伴達 ${digest.longestCompanion.days} 天`:'該月份尚無陪伴天數紀錄',170,cy+102);
    ctx.strokeStyle='#e2d9c8';ctx.beginPath();ctx.moveTo(170,cy+142);ctx.lineTo(910,cy+142);ctx.stroke();
    ctx.fillStyle='#786f60';ctx.font='600 22px "Noto Sans TC",sans-serif';
    ctx.fillText(`當月盛開花朵（${digest.bloomedThisMonth.length} 朵） · 日籤收藏 ${digest.slipsCount} 張`,170,cy+192);
    ctx.fillStyle='#3e6b5e';ctx.font='600 27px "Noto Serif TC","Noto Sans TC",serif';
    const flowerNames=digest.bloomedThisMonth.length?digest.bloomedThisMonth.slice(0,5).map(f=>f.name).join(' · '):'該月份尚無盛開花朵紀錄';
    ctx.fillText(flowerNames,170,cy+244);

    ctx.textAlign='center';
    ctx.fillStyle='#968c7b';ctx.font='600 22px Georgia,"Noto Sans TC",sans-serif';
    ctx.fillText('期效管家  ·  把日子，照顧好。',540,1736);
    return canvas;
  }
  async function copyDigestImage(digest) {
    try {
      const canvas=buildMonthlyDigestPosterCanvas(digest);
      const fileName=`月度惜物生活誌_${digest.month}.png`;
      const plugin=getWidgetPlugin();
      if(plugin&&typeof plugin.copyImageToClipboard==='function'){
        await plugin.copyImageToClipboard({dataUrl:canvas.toDataURL('image/png'),fileName});
        app.toast('已複製月度生活誌圖片，可直接貼上分享');
        return;
      }
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(blob&&navigator.clipboard&&typeof window.ClipboardItem==='function'){
        await navigator.clipboard.write([new window.ClipboardItem({'image/png':blob})]);
        app.toast('已複製月度生活誌圖片');
        return;
      }
      app.toast('此瀏覽器不支援複製圖片，請改用「下載圖片」');
    } catch { app.toast('無法複製圖片，請改用「下載圖片」'); }
  }
  async function shareOrDownloadDigest(digest, preferShare = false) {
    try {
      const canvas=buildMonthlyDigestPosterCanvas(digest);
      const fileName=`月度惜物生活誌_${digest.month}.png`;
      const shareTitle=`${digest.monthLabel} 惜物生活誌`;
      const shareText=`${digest.monthLabel} 盛開 ${digest.bloomedThisMonth.length} 朵花・物盡其用 ${digest.totalUsageCheckins} 次`;
      const plugin=getWidgetPlugin();
      if(preferShare&&plugin&&typeof plugin.shareImage==='function'){
        await plugin.shareImage({dataUrl:canvas.toDataURL('image/png'),fileName,title:shareTitle,text:shareText});
        return;
      }
      if(!preferShare&&plugin&&typeof plugin.saveImageToGallery==='function'){
        await plugin.saveImageToGallery({dataUrl:canvas.toDataURL('image/png'),fileName});
        app.toast('已儲存月度生活誌至手機相簿（Pictures/期效管家）');
        return;
      }
      if(preferShare&&navigator.share&&navigator.canShare){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(blob){
          const file=new File([blob],fileName,{type:'image/png'});
          if(navigator.canShare({files:[file]})){
            await navigator.share({files:[file],title:shareTitle,text:shareText});
            return;
          }
        }
      }
      const link=document.createElement('a');
      link.download=fileName;link.href=canvas.toDataURL('image/png');link.click();
      app.toast('已下載 9:16 月度生活誌圖卡');
    } catch(err) {
      if(err?.name==='AbortError')return;
      app.toast('無法匯出月度生活誌，請稍後再試');
    }
  }
  function openMonthlyDigestModal(monthStr = '') {
    if(!B||typeof B.buildMonthlyDigest!=='function')return;
    const today=app.today(), curMonth=today.slice(0,7);
    const targetMonth=monthStr||curMonth;
    const d=app.data();
    const digest=B.buildMonthlyDigest(loadBotanicalState(),d.items,d.archivedItems,loadDailySlips(),targetMonth,today);
    const canWebShare=!!((navigator.share&&navigator.canShare)||typeof getWidgetPlugin()?.shareImage==='function');
    const emptyBanner=!digest.hasRecords
      ? `<p class="botanical-detail-note">${esc(digest.monthLabel)} 尚無封存、打卡、抽籤或開花紀錄。</p>`
      : '';
    const topHtml=digest.bestValueItems.length
      ? digest.bestValueItems.map((it,i)=>`<div class="digest-rank-row"><span class="digest-rank-no">0${i+1}</span><strong class="digest-rank-name">${esc(it.name)}</strong><span class="digest-rank-cost">每次 $${it.unitCost}（累計 ${it.uses} 次）</span></div>`).join('')
      : `<p class="digest-empty-note">${targetMonth===curMonth?'在物品中填寫金額並開啟「物盡其用打卡」，就會自動整理高 CP 值好物排行。':'該月份尚無填寫金額與打卡的紀錄。'}</p>`;
    const flowersHtml=digest.bloomedThisMonth.length
      ? `<div class="digest-flower-chips">${digest.bloomedThisMonth.slice(0,8).map(f=>`<span class="digest-flower-chip"><span class="dfc-art">${B.renderFlowerPortraitSvg(f.id)}</span><span>${esc(f.name)}</span></span>`).join('')}</div>`
      : `<p class="digest-empty-note">${targetMonth===curMonth?'本月尚未收錄新盛開花朵，持續澆水與惜物很快就能解鎖。':'該月份沒有收錄盛開花朵紀錄。'}</p>`;
    const compHtml=digest.longestCompanion
      ? `<div class="digest-companion-strip"><span class="sls-tag">當月最長情陪伴</span><strong>${esc(digest.longestCompanion.name)}</strong><span class="sls-sub">陪伴達 ${digest.longestCompanion.days} 天</span></div>`
      : '';
    open('月度惜物生活誌',`<div class="digest-month-nav"><button type="button" class="digest-nav-btn" id="btnDigestPrev" aria-label="上個月">‹ 上月</button><h3>${esc(digest.monthLabel)}</h3><button type="button" class="digest-nav-btn" id="btnDigestNext" ${targetMonth>=curMonth?'disabled':''} aria-label="下個月">下月 ›</button></div>${emptyBanner}<div class="digest-kpi-grid"><div class="digest-kpi-card"><span class="dk-label">零浪費率</span><strong class="dk-val is-green">${digest.zeroWasteRate!=null?`${digest.zeroWasteRate}%`:'—'}</strong><span class="dk-sub">${digest.archivedTotalCount>0?`期限內用完 ${digest.archivedOnTimeCount}/${digest.archivedTotalCount} 件`:'該月無封存紀錄'}</span></div><div class="digest-kpi-card"><span class="dk-label">守住金額</span><strong class="dk-val is-amber">${digest.savedValue>0?`$${digest.savedValue.toLocaleString()}`:'$0'}</strong><span class="dk-sub">該月準時用完總值</span></div><div class="digest-kpi-card"><span class="dk-label">物盡其用</span><strong class="dk-val is-red">${digest.totalUsageCheckins} 次</strong><span class="dk-sub">當月暖陽加成 ${digest.careSunlightDays} 天</span></div><div class="digest-kpi-card"><span class="dk-label">當月盛開</span><strong class="dk-val is-blue">${digest.bloomedThisMonth.length} 朵</strong><span class="dk-sub">新訪客 ${digest.visitorsMetCount} 位 · 日籤 ${digest.slipsCount} 張</span></div></div><div class="digest-section-box"><h4>高 CP 值愛用好物 Top 3</h4>${topHtml}</div>${compHtml}<div class="digest-section-box"><h4>當月盛開花朵（${digest.bloomedThisMonth.length} 朵）</h4>${flowersHtml}</div><div class="fortune-action-row">${canWebShare?'<button type="button" class="fortune-share-primary" id="btnShareDigestNative">分享月誌</button>':''}${button('btnCopyDigestImg','複製圖片')}${button('btnDownloadDigestPng','下載 9:16 圖卡')}</div>`,'monthlyDigest');
    $('btnDigestPrev').onclick=()=>openMonthlyDigestModal(shiftMonthStr(targetMonth,-1));
    if($('btnDigestNext')&&targetMonth<curMonth)$('btnDigestNext').onclick=()=>openMonthlyDigestModal(shiftMonthStr(targetMonth,1));
    if($('btnShareDigestNative'))$('btnShareDigestNative').onclick=()=>shareOrDownloadDigest(digest,true);
    $('btnCopyDigestImg').onclick=()=>copyDigestImage(digest);
    $('btnDownloadDigestPng').onclick=()=>shareOrDownloadDigest(digest,false);
  }
  if($('rowMonthlyDigest'))$('rowMonthlyDigest').onclick=()=>openMonthlyDigestModal();

  // ==========================================
  // 4C. Android 桌面小工具橋接與預覽（精巧 4x1 縮圖版，快過期排最前）
  // ==========================================
  function getWidgetPlugin() {
    return window.Capacitor?.Plugins?.ExpiryWidget||null;
  }
  async function rasterizeWidgetThumb(item) {
    try {
      const size=96;
      const canvas=document.createElement('canvas');
      canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext('2d');
      if(!ctx)return '';
      const loadImg=src=>new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=reject;
        img.src=src;
      });
      if(item?.image&&/^data:image\//.test(item.image)){
        const img=await loadImg(item.image);
        const side=Math.min(img.naturalWidth||size,img.naturalHeight||size);
        const sx=((img.naturalWidth||size)-side)/2, sy=((img.naturalHeight||size)-side)/2;
        ctx.drawImage(img,sx,sy,side,side,0,0,size,size);
        return canvas.toDataURL('image/jpeg',0.78);
      }
      ctx.fillStyle='#f6f1e7';
      ctx.fillRect(0,0,size,size);
      const html=typeof window.renderItemIconHtml==='function'?window.renderItemIconHtml(item):'';
      const svgMatch=html.match(/<svg[\s\S]*?<\/svg>/i);
      if(svgMatch){
        let svg=svgMatch[0]
          .replace(/var\(--[^,)]+,\s*([^)]+)\)/g,'$1')
          .replace(/currentColor/g,'#3d544c');
        if(!/xmlns=/.test(svg))svg=svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
        svg=svg.replace(/<svg\b([^>]*)>/,(_,attrs)=>{
          const clean=attrs.replace(/\s(?:width|height)="[^"]*"/gi,'');
          return `<svg${clean} width="72" height="72">`;
        });
        const img=await loadImg('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
        ctx.drawImage(img,12,12,72,72);
        return canvas.toDataURL('image/png');
      }
      ctx.fillStyle='#5c7b6e';
      ctx.font='700 42px "Noto Sans TC",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(Array.from(String(item?.name||'物'))[0]||'物',size/2,size/2+2);
      return canvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }
  const WIDGET_CONFIG_KEY='lifespan_widget_config_v2';
  function loadWidgetConfig() {
    const raw=read(WIDGET_CONFIG_KEY,null);
    const mode=raw?.mode==='custom'?'custom':'auto';
    const validSort=['expiry_asc','expiry_desc','recent','name'];
    const sortBy=validSort.includes(raw?.sortBy)?raw.sortBy:'expiry_asc';
    const includeUndated=raw?.includeUndated!==false;
    const pinnedIds=Array.isArray(raw?.pinnedIds)?raw.pinnedIds.map(String).filter(Boolean).slice(0,4):[];
    return {mode,sortBy,includeUndated,pinnedIds};
  }
  function saveWidgetConfig(next) {
    const clean={
      mode:next?.mode==='custom'?'custom':'auto',
      sortBy:['expiry_asc','expiry_desc','recent','name'].includes(next?.sortBy)?next.sortBy:'expiry_asc',
      includeUndated:next?.includeUndated!==false,
      pinnedIds:Array.isArray(next?.pinnedIds)?[...new Set(next.pinnedIds.map(String).filter(Boolean))].slice(0,4):[]
    };
    localStorage.setItem(WIDGET_CONFIG_KEY,JSON.stringify(clean));
    return clean;
  }
  function buildWidgetPayload(includeRaw = false) {
    const today=app.today();
    const state=B?loadBotanicalState():null;
    const view=B&&state?B.describeView(state,today):null;
    const slips=B?loadDailySlips():[];
    const todaySlip=slips.find(s=>s.date===today);
    const cfg=loadWidgetConfig();
    const active=(app.data().items||[]).filter(it=>it&&it.usageState!=='pending'&&it.usageState!=='archived');
    const entries=active.map(it=>{
      const hasEnd=!!(it.endDate&&B?.validDate?.(it.endDate));
      const left=hasEnd?B.diffDays(today,it.endDate):99999;
      const ts=Date.parse(it.createdAt||it.updatedAt||it.startDate||'')||0;
      const metrics=app.metrics(it);
      return {
        id:String(it.id||''),
        raw:it,
        name:String(it.name||'').slice(0,18),
        startDate:typeof it.startDate==='string'?it.startDate:'',
        endDate:hasEnd?it.endDate:'',
        left,
        isExpired:metrics.hasEndDate&&metrics.status==='expired',
        isUrgent:metrics.hasEndDate&&metrics.status==='urgent',
        createdTs:ts
      };
    });
    const dated=entries.filter(x=>x.endDate);
    const expiredCount=dated.filter(x=>x.isExpired).length;
    const urgentCount=dated.filter(x=>x.isUrgent).length;
    const allEndDates=dated.map(x=>x.endDate);
    const allStartDates=dated.map(x=>x.startDate||'');

    let ordered=[];
    if(cfg.mode==='custom'&&cfg.pinnedIds.length>0){
      const map=new Map(entries.map(x=>[x.id,x]));
      ordered=cfg.pinnedIds.map(id=>map.get(id)).filter(Boolean).slice(0,4);
    }
    if(ordered.length===0){
      let pool=cfg.includeUndated?entries.slice():dated.slice();
      if(cfg.sortBy==='expiry_desc'){
        pool.sort((a,b)=>(b.endDate?b.left:-1e9)-(a.endDate?a.left:-1e9));
      } else if(cfg.sortBy==='recent'){
        pool.sort((a,b)=>b.createdTs-a.createdTs||a.left-b.left);
      } else if(cfg.sortBy==='name'){
        pool.sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'));
      } else {
        pool.sort((a,b)=>a.left-b.left);
      }
      ordered=pool.slice(0,4);
    }
    const topItems=ordered.map(x=>({
      ...(includeRaw?{raw:x.raw}:{}),
      id:x.id,
      name:x.name,
      startDate:x.startDate,
      endDate:x.endDate,
      createdTs:x.createdTs,
      badge:x.left===99999?'使用中':x.left<-99?'過期99+':x.left<0?`過期${Math.abs(x.left)}天`:x.left===0?'今天':x.left>99?'剩99+':`剩${x.left}天`,
      urgent:x.isExpired||x.isUrgent
    }));
    // 同步全部進行中物品清單（最多 60 項）供 Android 原生小工具配置畫面自由排序與自選釘選
    const allItems=entries.slice(0,60).map(x=>({
      ...(includeRaw?{raw:x.raw}:{}),
      id:x.id,
      name:x.name,
      startDate:x.startDate,
      endDate:x.endDate,
      createdTs:x.createdTs,
      badge:x.left===99999?'使用中':x.left<-99?'過期99+':x.left<0?`過期${Math.abs(x.left)}天`:x.left===0?'今天':x.left>99?'剩99+':`剩${x.left}天`,
      urgent:x.isExpired||x.isUrgent
    }));
    const theme=document.documentElement.dataset.theme||'light';
    return {
      date:today,
      plantName:view?.plantName||'地中海橄欖枝',
      plantStage:view?.stageLabel||'成長中',
      days:view?.days||0,
      maxDays:view?.maxDays||14,
      wateredToday:view?(view.canWaterNow!==undefined?!view.canWaterNow:!!view.wateredToday):false,
      isHoliday:!!view?.isHoliday,
      holidayName:view?.holidayName||'',
      careSunlight:!!view?.careSunlightActive,
      fortuneDrawn:!!todaySlip,
      fortuneLevel:todaySlip?.fortuneLevel||'',
      urgentCount,
      expiredCount,
      allEndDates,
      allStartDates,
      items:topItems,
      allItems,
      theme,
      updatedAt:new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false})
    };
  }
  async function rasterizeWidgetBackground(view, theme) {
    if(!B)return '';
    try {
      const w=760, h=400;
      const canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      if(!ctx)return '';
      const isDark=theme==='dark'||theme==='amoled';
      const meta=B.getSpeciesMeta(view?.speciesId||view?.holidayId||view?.plantName||'camellia');
      const bloom=view?.bloomColor||meta.bloomColor||'#e58fa0';
      const accent=view?.accent||meta.accent||'#4e7c64';
      const petalOuter=meta.petalOuter||bloom;
      const petalInner=meta.petalInner||'#fff4f0';

      // 1. 華麗和紙水彩底色＋多層花色光暈
      const bg=ctx.createLinearGradient(0,0,w,h);
      if(isDark){
        bg.addColorStop(0,'#272c28');
        bg.addColorStop(0.52,'#1e2320');
        bg.addColorStop(1,'#151917');
      } else {
        bg.addColorStop(0,'#fdf9f1');
        bg.addColorStop(0.55,'#f6eedf');
        bg.addColorStop(1,'#ecdfc9');
      }
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);

      const halo1=ctx.createRadialGradient(w*0.76,h*0.44,18,w*0.76,h*0.44,360);
      halo1.addColorStop(0,bloom+(isDark?'24':'44'));
      halo1.addColorStop(0.55,petalOuter+(isDark?'10':'24'));
      halo1.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=halo1;ctx.fillRect(0,0,w,h);

      const halo2=ctx.createRadialGradient(w*0.14,h*0.78,12,w*0.14,h*0.78,260);
      halo2.addColorStop(0,bloom+(isDark?'18':'30'));
      halo2.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=halo2;ctx.fillRect(0,0,w,h);

      // 輔助：將 SVG 轉為可繪製 Image
      const svgToImg=(rawSvg,tw,th)=>{
        let s=String(rawSvg||'')
          .replace(/var\(--[^,)]+,\s*([^)]+)\)/g,'$1')
          .replace(/currentColor/g,accent);
        if(!s.includes('<svg'))return Promise.resolve(null);
        if(!/xmlns=/.test(s))s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
        s=s.replace(/<svg\b([^>]*)>/,(_,attrs)=>{
          const clean=attrs.replace(/\s(?:width|height)="[^"]*"/gi,'');
          return `<svg${clean} width="${tw}" height="${th}">`;
        });
        return new Promise(resolve=>{
          const el=new Image();
          el.onload=()=>resolve(el);
          el.onerror=()=>resolve(null);
          el.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
        });
      };

      // 2. 不論目前是否已種出花，一律以「14 天滿開版」呈現淡雅水彩花影（降低不透明度避免干擾前景）
      const fullBloomView={
        ...(view||{}),
        speciesId:meta.id,
        plantName:view?.plantName||meta.name,
        bloomColor:bloom,
        accent,
        stage:'full_bloom',
        days:14,
        maxDays:14,
        wateredToday:true
      };
      const rawPortrait=B.renderFlowerPortraitSvg(meta.id).replace(/<circle[^>]*r="35"[^>]*\/>/,'');
      const [fullImg,portraitImg]=await Promise.all([
        svgToImg(B.renderBotanicalSvg(fullBloomView),640,360),
        svgToImg(rawPortrait,220,220)
      ]);

      // 左下角點綴單朵水彩花影（淺色模式加深顯色，深色維持柔和）
      if(portraitImg){
        ctx.save();
        ctx.globalAlpha=isDark?0.22:0.44;
        ctx.translate(78,h-76);
        ctx.rotate(-0.22);
        ctx.drawImage(portraitImg,-104,-104,208,208);
        ctx.restore();
      }

      // 右側滿開主枝條（淺色模式加深花色層次，深色保持清透不刺眼）
      if(fullImg){
        ctx.save();
        ctx.globalAlpha=isDark?0.34:0.58;
        ctx.drawImage(fullImg,w-540,26,600,346);
        ctx.restore();
      }

      // 3. 柔和薄紗（淺色模式極輕微保留花朵鮮明度，深色微壓低以免干擾白字）
      ctx.fillStyle=isDark?'rgba(24,28,26,0.22)':'rgba(252,248,240,0.08)';
      ctx.fillRect(0,0,w,h);

      return canvas.toDataURL('image/jpeg',0.84);
    } catch {
      return '';
    }
  }
  const widgetThumbCache=new Map();
  async function getCachedWidgetThumb(item) {
    const key=`${item?.id||''}|${item?.name||''}|${item?.icon||''}|${item?.category||''}|${String(item?.image||'').slice(0,48)}|${String(item?.image||'').length}`;
    if(widgetThumbCache.has(key))return widgetThumbCache.get(key);
    const dataUri=await rasterizeWidgetThumb(item);
    if(widgetThumbCache.size>120)widgetThumbCache.clear();
    widgetThumbCache.set(key,dataUri);
    return dataUri;
  }
  async function buildWidgetPayloadWithThumbs() {
    const p=buildWidgetPayload(true);
    const view=B?B.describeView(loadBotanicalState(),app.today()):null;
    const [allWithThumbs,bgArt]=await Promise.all([
      Promise.all((p.allItems||[]).map(async it=>{
        const thumb=await getCachedWidgetThumb(it.raw);
        return {id:it.id,name:it.name,badge:it.badge,urgent:it.urgent,endDate:it.endDate||'',createdTs:it.createdTs||0,thumb};
      })),
      rasterizeWidgetBackground(view,p.theme)
    ]);
    const thumbMap=new Map(allWithThumbs.map(x=>[x.id,x]));
    const itemsWithThumbs=(p.items||[]).map(it=>{
      const found=thumbMap.get(it.id);
      return found||{id:it.id,name:it.name,badge:it.badge,urgent:it.urgent,endDate:it.endDate||'',createdTs:it.createdTs||0,thumb:''};
    });
    return {...p,items:itemsWithThumbs,allItems:allWithThumbs,bgArt};
  }
  let widgetSyncTimer=null;
  function syncAndroidWidget() {
    clearTimeout(widgetSyncTimer);
    widgetSyncTimer=setTimeout(async()=>{
      const plugin=getWidgetPlugin();
      if(!plugin||typeof plugin.syncWidgetData!=='function')return;
      try {
        const payload=await buildWidgetPayloadWithThumbs();
        await plugin.syncWidgetData(payload);
      } catch {}
    },140);
  }
  async function checkWidgetLaunchAction() {
    const plugin=getWidgetPlugin();
    if(!plugin||typeof plugin.consumeLaunchAction!=='function')return;
    try {
      const res=await plugin.consumeLaunchAction();
      const action=res?.action||'';
      if(!action)return;
      if(action==='water'){
        $('dockTabToday')?.click();
        setTimeout(handlePlantWaterTap,120);
      } else if(action==='fortune'){
        openDailySlip(false,false);
      } else if(action==='digest'){
        openMonthlyDigestModal();
      }
    } catch {}
  }
  function openWidgetPreviewModal(preservePickerScroll = 0) {
    const p=buildWidgetPayload(true);
    const cfg=loadWidgetConfig();
    const view=B?B.describeView(loadBotanicalState(),app.today()):null;
    const isNative=app.native();
    const headerTitle=p.expiredCount>0?`已過期 ${p.expiredCount} 項`:p.urgentCount>0?`即將到期 ${p.urgentCount} 項`:'期效管家';
    const fullBloomPreviewView=view?{...view,stage:'full_bloom',days:14,maxDays:14,wateredToday:true}:null;
    const flowerBgHtml=fullBloomPreviewView?`<div class="wp-flower-bg-left" aria-hidden="true">${B.renderFlowerPortraitSvg(fullBloomPreviewView.speciesId||fullBloomPreviewView.plantName).replace(/<circle[^>]*r="35"[^>]*\/>/,'')}</div><div class="wp-flower-bg" aria-hidden="true" style="color:${esc(fullBloomPreviewView.accent||'#4e7c64')}">${B.renderBotanicalSvg(fullBloomPreviewView)}</div>`:'';
    const now=new Date();
    const dayRatio=Math.max(0.08,Math.min(0.98,(now.getHours()*60+now.getMinutes())/1440));
    const ringProgress=p.wateredToday?dayRatio:1;
    const ringCircum=2*Math.PI*10.8;
    const ringOffset=(ringCircum*(1-ringProgress)).toFixed(1);
    const isDarkTheme=p.theme==='dark'||p.theme==='amoled';
    const dropColor=p.wateredToday?(isDarkTheme?'#c2cad2':'#6b747e'):'#2684e8';
    const dropStroke=p.wateredToday?(isDarkTheme?'rgba(28,34,40,.45)':'rgba(52,60,68,.35)'):'rgba(18,78,140,.4)';
    const arcColor=p.wateredToday?'#74b3e8':'#2b86e6';
    const waterRingSvg=`<span class="wp-water-ring ${p.wateredToday?'is-cooling':'is-ready'}" aria-hidden="true"><svg width="27" height="27" viewBox="0 0 28 28"><circle cx="14" cy="14" r="10.8" fill="none" stroke="rgba(138,148,158,.36)" stroke-width="2.2"/><circle cx="14" cy="14" r="10.8" fill="none" stroke="${arcColor}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="${ringCircum.toFixed(1)}" stroke-dashoffset="${ringOffset}" transform="rotate(-90 14 14)"/><path d="M14 8.2C14 8.2 9.8 13.1 9.8 15.8a4.2 4.2 0 0 0 8.4 0C18.2 13.1 14 8.2 14 8.2z" fill="${dropColor}" stroke="${dropStroke}" stroke-width=".7"/><circle cx="12.6" cy="15.3" r=".95" fill="#ffffff" fill-opacity="${p.wateredToday?'.55':'.78'}"/></svg></span>`;
    const fProgress=p.fortuneDrawn?dayRatio:1;
    const fCircum=2*Math.PI*11.8;
    const fOffset=(fCircum*(1-fProgress)).toFixed(1);
    const fBadge=(p.fortuneLevel||'吉').slice(0,2);
    const fPal=fBadge.includes('大吉')?{bg:'#c93d28',arc:'#f8c95e'}:fBadge.includes('上吉')?{bg:'#cc8024',arc:'#fce08b'}:fBadge.includes('中吉')?{bg:'#3d7b63',arc:'#9ad8be'}:fBadge.includes('小吉')?{bg:'#4b74a8',arc:'#a6c8f2'}:{bg:'#b85d43',arc:'#f2c09a'};
    const fortuneRingSvg=p.fortuneDrawn
      ? `<span class="wp-fortune-ring is-drawn" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.2" fill="${fPal.bg}"/><circle cx="14" cy="14" r="11.8" fill="none" stroke="rgba(255,244,223,.34)" stroke-width="1.9"/><circle cx="14" cy="14" r="11.8" fill="none" stroke="${fPal.arc}" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="${fCircum.toFixed(1)}" stroke-dashoffset="${fOffset}" transform="rotate(-90 14 14)"/><text x="14" y="14.5" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="${fBadge.length===1?'12.5':'10.2'}" font-weight="800" letter-spacing="-0.5">${esc(fBadge)}</text></svg></span>`
      : `<span class="wp-fortune-ring" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.2" fill="#4b5158"/><circle cx="14" cy="14" r="11.8" fill="none" stroke="#6b737c" stroke-width="1.9"/><path d="M11.6 12.6L10.3 7.6M14 12.3V6.8M16.4 12.6L17.7 7.9" stroke="#31363c" stroke-width="1.95" stroke-linecap="round"/><path d="M11.6 12.6L10.3 7.6M14 12.3V6.8M16.4 12.6L17.7 7.9" stroke="#b5bdc6" stroke-width="1.05" stroke-linecap="round"/><path d="M9.1 12.6H18.9L17.6 20.3H10.4Z" fill="#8b939c" stroke="#31363c" stroke-width=".9" stroke-linejoin="round"/><line x1="10.5" y1="15.7" x2="17.5" y2="15.7" stroke="#c2c9d1" stroke-width=".85"/></svg></span>`;
    const tilesHtml=p.items.length
      ? `<div class="wp-tiles-grid">${p.items.map(it=>{
          const iconHtml=typeof window.renderItemIconHtml==='function'?window.renderItemIconHtml(it.raw,'wp-tile-photo'):'';
          return `<div class="wp-tile"><span class="wp-tile-badge ${it.urgent?'is-urgent':''}">${esc(it.badge)}</span><div class="wp-tile-thumb">${iconHtml}</div><span class="wp-tile-name">${esc(it.name)}</span></div>`;
        }).join('')}</div>`
      : '<div class="wp-empty">物品都還很新鮮，安心過好今天</div>';

    // 小工具顯示設定區塊（自動排序 / 自選物品）
    const activeItems=(app.data().items||[]).filter(it=>it&&it.usageState!=='pending'&&it.usageState!=='archived');
    const today=app.today();
    const sortOptions=[
      {id:'expiry_asc',label:'最快到期優先'},
      {id:'expiry_desc',label:'效期最長優先'},
      {id:'recent',label:'最近新增優先'},
      {id:'name',label:'名稱順序'}
    ];
    const autoSettingsHtml=`
      <div class="wp-cfg-group">
        <span class="wp-cfg-label">排序方式</span>
        <div class="wp-cfg-chips">${sortOptions.map(opt=>`<button type="button" class="wp-cfg-chip ${cfg.sortBy===opt.id?'active':''}" data-wp-sort="${opt.id}">${opt.label}</button>`).join('')}</div>
      </div>
      <label class="wp-cfg-toggle-row">
        <span>包含無到期日（使用中）物品</span>
        <input type="checkbox" id="wpIncludeUndated" ${cfg.includeUndated?'checked':''}>
      </label>
    `;
    const pickerListHtml=activeItems.length
      ? `<div class="wp-picker-list" id="wpPickerList">${activeItems.map(it=>{
          const id=String(it.id||'');
          const orderIdx=cfg.pinnedIds.indexOf(id);
          const selected=orderIdx>=0;
          const hasEnd=!!(it.endDate&&B?.validDate?.(it.endDate));
          const left=hasEnd?B.diffDays(today,it.endDate):99999;
          const sub=left===99999?'使用中':left<0?`已過期 ${Math.abs(left)} 天`:left===0?'今天到期':`剩 ${left} 天`;
          const iconHtml=typeof window.renderItemIconHtml==='function'?window.renderItemIconHtml(it,'wp-picker-photo'):'';
          return `<button type="button" class="wp-picker-item ${selected?'is-selected':''}" data-wp-pick="${esc(id)}"><span class="wp-picker-thumb">${iconHtml}</span><span class="wp-picker-info"><strong>${esc(it.name||'未命名物品')}</strong><span>${esc(sub)}</span></span><span class="wp-picker-check">${selected?String(orderIdx+1):'+'}</span></button>`;
        }).join('')}</div>`
      : '<p class="botanical-detail-note">目前沒有可釘選的進行中物品。</p>';
    const customSettingsHtml=`
      <div class="wp-cfg-group">
        <div class="wp-cfg-head-row">
          <span class="wp-cfg-label">自選釘選物品（已選 ${cfg.pinnedIds.length} / 4，依點選順序顯示）</span>
          ${cfg.pinnedIds.length?`<button type="button" class="wp-cfg-clear" id="btnWpClearPins">清空</button>`:''}
        </div>
        ${pickerListHtml}
      </div>
    `;
    const settingsHtml=`
      <div class="wp-cfg-box">
        <div class="wp-cfg-tabs">
          <button type="button" class="wp-cfg-tab ${cfg.mode==='auto'?'active':''}" data-wp-mode="auto">自動排序</button>
          <button type="button" class="wp-cfg-tab ${cfg.mode==='custom'?'active':''}" data-wp-mode="custom">自選放置物品</button>
        </div>
        ${cfg.mode==='custom'?customSettingsHtml:autoSettingsHtml}
        <p class="wp-cfg-sync-note">桌面小工具會隨時間自動推進倒數環，並在跨日後自動重設澆水／抽籤與重新計算到期天數。</p>
      </div>
    `;

    open('Android 桌面小工具與設定',`<div class="widget-preview-card is-compact" style="--wp-bloom:${esc(view?.bloomColor||'#c9a97c')};--wp-accent:${esc(view?.accent||'#4e7c64')}">${flowerBgHtml}<div class="wp-content"><div class="wp-mini-head"><strong class="wp-mini-title">${esc(headerTitle)}</strong><div class="wp-pills">${waterRingSvg}<span class="wp-pill ${p.wateredToday?'is-done':'is-todo'}"><span>${p.wateredToday?'已澆':'澆水'}</span></span>${fortuneRingSvg}<span class="wp-pill is-fortune ${p.fortuneDrawn?'is-drawn':'is-idle'}"><span>${p.fortuneDrawn?'已抽':'抽籤'}</span></span></div></div>${tilesHtml}</div></div>${settingsHtml}<p class="botanical-detail-note">${isNative?'點下方「加入手機桌面」即可直接釘選小工具，或在手機桌面長按空白處 → 小工具 → 期效管家。':'此功能適用於 Android App 版本。安裝並開啟 Android App 後，即可於此處一鍵釘選或在手機桌面長按加入「期效管家」精巧小工具。'}</p><div class="feature-actions">${isNative?button('btnPinAndroidWidget','加入手機桌面'):''}${button('btnSyncWidgetNow','立即同步小工具')}</div>`,'androidWidget');

    if(preservePickerScroll>0&&$('wpPickerList'))$('wpPickerList').scrollTop=preservePickerScroll;
    document.querySelectorAll('[data-wp-mode]').forEach(btn=>{
      btn.onclick=()=>{
        const nextMode=btn.getAttribute('data-wp-mode')==='custom'?'custom':'auto';
        if(nextMode===cfg.mode)return;
        saveWidgetConfig({...cfg,mode:nextMode});
        syncAndroidWidget();
        openWidgetPreviewModal();
      };
    });
    document.querySelectorAll('[data-wp-sort]').forEach(btn=>{
      btn.onclick=()=>{
        const sortBy=btn.getAttribute('data-wp-sort')||'expiry_asc';
        saveWidgetConfig({...cfg,mode:'auto',sortBy});
        syncAndroidWidget();
        openWidgetPreviewModal();
      };
    });
    if($('wpIncludeUndated'))$('wpIncludeUndated').onchange=e=>{
      saveWidgetConfig({...cfg,includeUndated:!!e.target.checked});
      syncAndroidWidget();
      openWidgetPreviewModal();
    };
    if($('btnWpClearPins'))$('btnWpClearPins').onclick=()=>{
      saveWidgetConfig({...cfg,pinnedIds:[]});
      syncAndroidWidget();
      openWidgetPreviewModal();
    };
    document.querySelectorAll('[data-wp-pick]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.getAttribute('data-wp-pick')||'';
        if(!id)return;
        const scrollTop=$('wpPickerList')?.scrollTop||0;
        const cur=[...cfg.pinnedIds];
        const idx=cur.indexOf(id);
        if(idx>=0){
          cur.splice(idx,1);
        } else {
          if(cur.length>=4){app.toast('最多可選擇 4 項物品，請先取消一項');return;}
          cur.push(id);
        }
        saveWidgetConfig({...cfg,mode:'custom',pinnedIds:cur});
        syncAndroidWidget();
        openWidgetPreviewModal(scrollTop);
      };
    });
    if($('btnPinAndroidWidget'))$('btnPinAndroidWidget').onclick=async()=>{
      const plugin=getWidgetPlugin();
      if(!plugin||typeof plugin.requestPinWidget!=='function'){app.toast('請在手機桌面長按空白處 → 小工具 → 期效管家');return;}
      try {
        const payload=await buildWidgetPayloadWithThumbs();
        await plugin.syncWidgetData(payload);
        const res=await plugin.requestPinWidget();
        app.toast(res?.pinned?'已送出桌面釘選請求，請依系統提示確認':'此桌面不支援一鍵釘選，請長按桌面空白處手動加入「期效管家」小工具');
      } catch { app.toast('請長按桌面空白處 → 小工具 → 期效管家'); }
    };
    $('btnSyncWidgetNow').onclick=()=>{syncAndroidWidget();app.toast('已立即同步小工具資料與時間狀態');openWidgetPreviewModal();};
  }
  if($('rowAndroidWidget'))$('rowAndroidWidget').onclick=openWidgetPreviewModal;

  // ==========================================
  // 5. 共享空間「共同養成植物」＋ 雙人暖陽加成
  // ==========================================
  let sharedWaterFxTimer=null;
  function triggerSharedWaterSplashEffect(fullWatering = true) {
    const heading=$('sharedJournalHeading'), bg=$('sharedBotanicalBg');
    if(heading&&fullWatering){
      const waves=heading.querySelectorAll('.botanical-burst-wave');
      if(waves.length>=3)waves[0].remove();
      const wave=document.createElement('span');
      wave.className='botanical-burst-wave';
      wave.setAttribute('aria-hidden','true');
      heading.append(wave);
      setTimeout(()=>wave.remove(),2750);
    }
    if(bg){
      if(!bg.classList.contains('watering-pulse'))bg.classList.add('watering-pulse');
      const activeFx=bg.querySelectorAll('.botanical-splash-fx');
      if(activeFx.length>=4)activeFx[0].remove();
      const fx=document.createElement('span');
      fx.className='botanical-splash-fx'+(fullWatering?'':' is-gentle');
      fx.setAttribute('aria-hidden','true');
      fx.innerHTML=fullWatering
        ? '<i class="drop d1"></i><i class="drop d2"></i><i class="drop d3"></i><i class="drop d4"></i><i class="drop d5"></i><i class="splash sp1"></i><i class="splash sp2"></i><i class="splash sp3"></i><i class="splash sp4"></i><i class="ripple r1"></i><i class="ripple r2"></i><i class="mist m1"></i><i class="mist m2"></i><i class="mist m3"></i><i class="petal pt1"></i><i class="petal pt2"></i>'
        : '<i class="mist m1"></i><i class="mist m2"></i><i class="petal pt1"></i>';
      bg.append(fx);
      setTimeout(()=>fx.remove(),fullWatering?3150:2250);
    }
    clearTimeout(sharedWaterFxTimer);
    sharedWaterFxTimer=setTimeout(()=>{
      bg?.classList.remove('watering-pulse');
    },fullWatering?3000:2200);
  }
  let pendingSharedGrowFrom=null;
  function renderSharedGarden() {
    if(!B||typeof B.describeSharedGardenView!=='function')return;
    const today=app.today();
    const garden=connection?(sharedData.sharedGarden||B.createDefaultSharedGarden()):B.createDefaultSharedGarden();
    const view=B.describeSharedGardenView(garden,today);
    const growFrom=pendingSharedGrowFrom;
    pendingSharedGrowFrom=null;
    const me=editorIdentity();
    const iWateredToday=connection&&view.wateredByToday.some(m=>m.id===me.id);
    const heading=$('sharedJournalHeading'), bg=$('sharedBotanicalBg'), label=$('sharedPlantLabel'), copy=$('sharedJournalCopy'), pill=$('btnSharedPlantName');
    if(heading){
      heading.classList.toggle('is-watered',view.wateredToday);
      heading.classList.toggle('is-unwatered',!view.wateredToday);
      heading.classList.toggle('is-double-sunlight',view.doubleSunlight);
      heading.classList.toggle('is-full-bloom',view.stage==='full_bloom');
      heading.style.setProperty('--botanical-accent',view.species.accent||'#376258');
      heading.style.setProperty('--botanical-bloom',view.species.bloomColor||'#5a8fd4');
    }
    if(bg){
      const dropHint=(!connection||!iWateredToday)?'<span class="botanical-drop-hint" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg></span>':'';
      let svgWrap=bg.querySelector('.botanical-svg-wrap');
      if(!svgWrap){
        bg.innerHTML='<span class="botanical-svg-wrap"></span>';
        svgWrap=bg.querySelector('.botanical-svg-wrap');
      }
      svgWrap.innerHTML=B.renderSharedGardenSvg(garden,today,growFrom)+dropHint;
      bg.style.color=view.species.accent||'#376258';
      bg.classList.toggle('needs-water',!iWateredToday);
      bg.classList.toggle('is-watered',view.wateredToday);
      bg.setAttribute('aria-label',iWateredToday?`共同植物「${view.plantName}」（今日已澆水）`:`點擊共同植物「${view.plantName}」澆水`);
    }
    if(label)label.textContent=view.plantName;
    if(pill){
      pill.classList.toggle('is-watered',view.wateredToday);
      pill.classList.toggle('is-holiday',view.doubleSunlight);
    }
    if(copy){
      if(!connection)copy.textContent='和家人一起記下期限，也能輪流澆水共育空間植物。';
      else if(view.doubleSunlight)copy.textContent=`今日雙人暖陽加成生效！${view.wateredByToday.map(m=>m.name).slice(0,2).join('與')}一起灌溉了「${view.plantName}」（${view.progress}/${view.maxProgress}）`;
      else if(view.wateredByToday.length===1)copy.textContent=`${view.wateredByToday[0].name}今日已澆水（${view.progress}/${view.maxProgress}），另一位成員同日澆水可觸發暖陽加成。`;
      else copy.textContent=`點擊右側「${view.plantName}」即可澆水（進度 ${view.progress}/${view.maxProgress}），兩人同日澆水享暖陽加成。`;
    }
  }
  function handleSharedPlantWater() {
    if(!B)return;
    if(!connection){openShared();app.toast('建立或加入共享空間後，即可和成員一起澆水培育植物');return;}
    const today=app.today(), me=editorIdentity(), dev=loadBotanicalDev();
    let res=null;
    const beforeSharedView=B.describeSharedGardenView(sharedData.sharedGarden||B.createDefaultSharedGarden(),today);
    mutateShared(data=>{
      const current=data.sharedGarden||B.createDefaultSharedGarden();
      res=B.waterSharedGarden(current,me,today,{unlimited:dev.unlocked&&dev.unlimited});
      data.sharedGarden=res.garden;
      if(res.watered){
        const afterSharedView=B.describeSharedGardenView(res.garden,today);
        pendingSharedGrowFrom=afterSharedView.speciesId===beforeSharedView.speciesId?beforeSharedView.days:-1;
        if(res.triggeredDoubleSunlight)pushSharedBoardActivity(data,`雙人暖陽加成！${res.garden.wateredByToday.map(m=>m.name).slice(0,2).join('與')}同日一起灌溉了「${res.species.name}」`);
        else if(res.justBloomed)pushSharedBoardActivity(data,`共同培育的「${res.species.name}」已滿分盛開並收錄至空間圖鑑`);
      }
    });
    if(res?.watered&&navigator.vibrate)try{navigator.vibrate([14,35,10]);}catch{}
    playWaterSound(!!res?.watered);
    if(res?.justBloomed)playFullBloomSound(true);
    triggerSharedWaterSplashEffect(!!res?.watered);
    if(res?.message)app.toast(res.message);
  }
  function openSharedGardenSpecimen(sp, rec, locked = false) {
    if(!B||!sp)return;
    if(locked){
      open('尚未解鎖的共享花朵',`<div class="botanical-specimen-stage is-locked"><div class="botanical-specimen-portrait is-locked-silhouette">${B.renderFlowerPortraitSvg(sp.id)}<span class="botanical-lock-mark" aria-hidden="true">?</span></div></div><div class="botanical-modal-head"><h3>？？？</h3><span class="botanical-stage-tag">共享限定・未解鎖</span></div><div class="botanical-lore-card"><div class="botanical-lore-row"><span class="botanical-lore-label">解鎖方式</span><span class="botanical-lore-value">在共享空間共同澆水累積達 10 點即可盛開收錄（同日雙人澆水享暖陽加成 +1）</span></div><p class="botanical-lore-intro">這株共享空間限定花朵目前處於隱藏狀態。等到與成員一同培育至完整盛開後，這裡將會點亮彩色花朵插畫，並解鎖完整的植物介紹、花期習性與花語故事。</p></div><div class="feature-actions">${button('sharedSpecimenBack','返回共享空間圖鑑')}</div>`,'sharedGardenSpecimen');
      $('sharedSpecimenBack').onclick=openSharedGardenDetail;
      return;
    }
    const previewView={
      isHoliday:false,speciesId:sp.id,holidayId:null,
      plantName:sp.name,accent:sp.accent,stemDark:sp.stemDark,leafColor:sp.leafColor,leafLight:sp.leafLight,
      bloomColor:sp.bloomColor,petalDeep:sp.petalDeep,petalOuter:sp.petalOuter,petalInner:sp.petalInner,centerColor:sp.centerColor,
      effect:'none',stage:'full_bloom',days:14,wateredToday:true
    };
    const metaInfo=[sp.season,rec?.bloomedAt?`最近收錄：${rec.bloomedAt}`:'',rec?.count>1?`已盛開 ${rec.count} 次`:''].filter(Boolean).join(' · ');
    open('共享花朵圖鑑鑑賞',`<div class="botanical-specimen-stage" style="--botanical-accent:${esc(sp.accent)};--botanical-bloom:${esc(sp.bloomColor)};color:${esc(sp.accent)}"><div class="botanical-specimen-portrait">${B.renderFlowerPortraitSvg(sp.id)}</div><div class="botanical-specimen-scene">${B.renderBotanicalSvg(previewView)}</div></div><div class="botanical-modal-head"><h3>${esc(sp.name)}</h3><span class="botanical-stage-tag">共享空間限定</span></div>${metaInfo?`<p class="botanical-detail-sub">${esc(metaInfo)}</p>`:''}<div class="botanical-lore-card">${sp.latinName?`<div class="botanical-lore-row"><span class="botanical-lore-label">學名</span><span class="botanical-lore-value" style="font-style:italic">${esc(sp.latinName)}</span></div>`:''}<div class="botanical-lore-row"><span class="botanical-lore-label">花語</span><span class="botanical-lore-value">${esc(sp.language||'')}</span></div><p class="botanical-lore-intro">${esc(sp.intro||'')}</p>${sp.story?`<p class="botanical-lore-story">${esc(sp.story)}</p>`:''}</div><div class="feature-actions">${button('sharedSpecimenBack','返回共享空間圖鑑')}</div>`,'sharedGardenSpecimen');
    $('sharedSpecimenBack').onclick=openSharedGardenDetail;
  }
  function openSharedGardenDetail() {
    if(!B)return;
    const today=app.today();
    const garden=connection?(sharedData.sharedGarden||B.createDefaultSharedGarden()):B.createDefaultSharedGarden();
    const view=B.describeSharedGardenView(garden,today);
    const pct=Math.min(100,Math.round((view.progress/view.maxProgress)*100));
    const unlockedMap=new Map();
    for(const c of (view.collection||[])){
      const prev=unlockedMap.get(c.id);
      if(!prev)unlockedMap.set(c.id,{...c,count:1});
      else {prev.count++;if(c.bloomedAt&&(!prev.bloomedAt||c.bloomedAt>prev.bloomedAt))prev.bloomedAt=c.bloomedAt;}
    }
    const membersHtml=view.wateredByToday.length
      ? `<div class="shared-garden-members"><span class="shared-garden-members-label">今日已澆水成員（${view.wateredByToday.length} 位${view.doubleSunlight?'・雙人暖陽加成生效':''}）</span><div class="shared-garden-chips">${view.wateredByToday.map(m=>`<span class="shared-garden-chip">${esc(m.name)}</span>`).join('')}</div></div>`
      : '<p class="botanical-detail-note">今日尚無成員澆水。任兩位成員在同一天輪流澆水，就會觸發「雙人暖陽加成」額外成長 +1。</p>';
    const gallery=B.SHARED_SPECIES.map(sp=>{
      const rec=unlockedMap.get(sp.id);
      if(rec)return `<button type="button" class="botanical-card" data-shared-catalog-id="${esc(sp.id)}" data-locked="false" aria-label="查看${esc(sp.name)}共享花朵圖鑑與花語"><span class="botanical-card-art">${B.renderFlowerPortraitSvg(sp.id)}</span><span class="botanical-card-info"><span class="botanical-card-title">${esc(sp.name)}</span><span class="botanical-card-meta">共享限定${rec.bloomedAt?`・${esc(rec.bloomedAt.slice(5))}`:'・已盛開'}</span><span class="botanical-card-lang">${esc(sp.language)}</span></span></button>`;
      return `<button type="button" class="botanical-card is-locked" data-shared-catalog-id="${esc(sp.id)}" data-locked="true" aria-label="尚未解鎖的共享限定花朵"><span class="botanical-card-art is-locked-silhouette">${B.renderFlowerPortraitSvg(sp.id)}<span class="botanical-lock-mark" aria-hidden="true">?</span></span><span class="botanical-card-info"><span class="botanical-card-title">？？？</span><span class="botanical-card-meta">共享限定・尚未解鎖</span><span class="botanical-card-lang">共同澆水達 10 點即收錄</span></span></button>`;
    }).join('');
    open('共享空間共同植物',`<div class="botanical-modal-stage" style="--botanical-accent:${esc(view.species.accent)};--botanical-bloom:${esc(view.species.bloomColor)};color:${esc(view.species.accent)}">${B.renderSharedGardenSvg(garden,today)}</div><div class="botanical-modal-head"><h3>${esc(view.plantName)}</h3><span class="botanical-stage-tag">${esc(view.doubleSunlight?'雙人暖陽加成中':view.stageLabel)}</span></div><p class="botanical-detail-sub">${esc(view.species.season)} · 累積 10 點成長即完整盛開</p><div class="botanical-progress-track"><div class="botanical-progress-fill" style="width:${pct}%;background:${esc(view.species.bloomColor)}"></div></div><div class="botanical-stats-row"><span>共同進度：${view.progress} / ${view.maxProgress}</span><span>累計共育：${view.totalWatered} 次</span></div><div class="botanical-lore-card">${view.species.latinName?`<div class="botanical-lore-row"><span class="botanical-lore-label">學名</span><span class="botanical-lore-value" style="font-style:italic">${esc(view.species.latinName)}</span></div>`:''}<div class="botanical-lore-row"><span class="botanical-lore-label">花語</span><span class="botanical-lore-value">${esc(view.species.language)}</span></div><p class="botanical-lore-intro">${esc(view.species.intro)}</p><p class="botanical-lore-story">${esc(view.species.story)}</p></div>${membersHtml}<div class="botanical-gallery-section"><div class="botanical-gallery-header"><h4>共享限定花朵圖鑑</h4><span class="botanical-gallery-progress">已解鎖 ${unlockedMap.size} / ${B.SHARED_SPECIES.length}</span></div><div class="botanical-gallery-grid">${gallery}</div></div>`,'sharedGarden');
    dialog.querySelectorAll('[data-shared-catalog-id]').forEach(btn=>{
      btn.onclick=()=>{
        const id=btn.dataset.sharedCatalogId, locked=btn.dataset.locked==='true';
        const sp=B.SHARED_SPECIES.find(x=>x.id===id);
        if(sp)openSharedGardenSpecimen(sp,unlockedMap.get(id),locked);
      };
    });
  }
  if($('sharedBotanicalBg')){
    $('sharedBotanicalBg').onclick=handleSharedPlantWater;
    bindRoleButtonKeydown($('sharedBotanicalBg'),handleSharedPlantWater);
  }
  if($('btnSharedPlantName'))$('btnSharedPlantName').onclick=openSharedGardenDetail;
  setInterval(()=>{if(B&&!document.hidden&&lastRenderedDay&&lastRenderedDay!==app.today()){renderBotanical();renderSharedGarden();syncAndroidWidget();}},60000);
  setInterval(()=>{if(!document.hidden)syncAndroidWidget();},15*60*1000);
  function renderWaterReminderSettings(botanicalState) {
    if(!B)return;
    const cfg=loadWaterReminder();
    const sw=$('toggleWateringReminder'), timeInput=$('wateringReminderTime'), desc=$('settingsWateringReminderDesc');
    if(sw)sw.checked=cfg.enabled;
    if(timeInput){timeInput.value=cfg.time;timeInput.disabled=!cfg.enabled;}
    if(desc){
      if(!cfg.enabled)desc.textContent='每天固定時間提醒為植物澆水（已關閉）';
      else {
        const next=B.nextWateringReminderDate(cfg,botanicalState||loadBotanicalState(),new Date());
        const nextStr=next?next.toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):cfg.time;
        desc.textContent=app.native()?`下次提醒：${nextStr}（當日已澆水會自動順延）`:`已開啟 ${cfg.time}（網頁版需開啟頁面；Android App 支援背景提醒）`;
      }
    }
  }
  if($('toggleWateringReminder'))$('toggleWateringReminder').onchange=async e=>{
    if(!B)return;
    const enabled=e.target.checked;
    if(enabled){
      const ok=await app.permission();
      if(!ok&&typeof app.requestPermission==='function'){
        const granted=await app.requestPermission();
        if(!granted&&app.native()){e.target.checked=false;app.toast('尚未取得通知權限，請在系統設定開啟');return;}
      }
    }
    const cfg=loadWaterReminder();
    saveWaterReminder({enabled,time:cfg.time});
    renderWaterReminderSettings();
    await app.syncWateringReminder?.();
    app.toast(enabled?`已開啟每日 ${cfg.time} 澆水提醒`:'已關閉每日澆水提醒');
  };
  if($('wateringReminderTime'))$('wateringReminderTime').onchange=async e=>{
    if(!B)return;
    const cfg=loadWaterReminder();
    const next=B.validateWaterReminderConfig({enabled:cfg.enabled,time:e.target.value});
    saveWaterReminder(next);
    renderWaterReminderSettings();
    await app.syncWateringReminder?.();
    app.toast(`澆水提醒時間已更新為 ${next.time}`);
  };

  function updateSharedSyncTime() {
    const label=$('sharedLastSyncTime');if(!label)return;
    label.textContent=connection?.lastSyncedAt
      ? '上次同步：'+new Date(connection.lastSyncedAt).toLocaleString('zh-TW',{hour12:false,timeZone:'Asia/Taipei'})
      : '尚未同步';
  }
  function refresh() {
    updateSharedSyncTime();
    const list=document.documentElement.dataset.screenFit==='tablet';document.body.classList.toggle('compact-list-mode',list);
    const last=read(BACKUP,null);$('lastBackupText').textContent=last?'上次備份：'+new Date(last).toLocaleString('zh-TW',{hour12:false}):'尚未備份，建議定期匯出';
    $('syncStatus').textContent=connection?(connection.status||'待同步')+(connection.lastSyncedAt?' · '+new Date(connection.lastSyncedAt).toLocaleString('zh-TW',{hour12:false}):''):'尚未連線；資料儲存在本機';
    renderBotanical();
    renderSharedGarden();
    renderSharedBoardBar();
    renderShared();
    syncAndroidWidget();
    startLiveUpdates();
  }
  document.addEventListener('expiry-data-change',()=>{changed();syncAndroidWidget();});
  window.addEventListener('online',()=>{startLiveUpdates();if(connection?.dirty)sync(false);});
  window.addEventListener('offline',stopLiveUpdates);
  window.addEventListener('pagehide',stopLiveUpdates);
  window.addEventListener('focus',checkWidgetLaunchAction);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopLiveUpdates();else {if(B&&lastRenderedDay!==app.today()){renderBotanical();renderSharedGarden();}syncAndroidWidget();startLiveUpdates();if(connection?.dirty)sync(false);checkWidgetLaunchAction();}});
  cleanupSharedDeleted();backfillCachedEditors();refresh();if(connection)setTimeout(()=>sync(false),500);setTimeout(checkWidgetLaunchAction,350);
  return {snapshot,backup,previewImport,fillForm,validateForm,decorate,decorateCard,logItemUsage,onItemArchived,openMonthlyDigestModal,openWidgetPreviewModal,syncWidget:syncAndroidWidget,openDailySlip,openSharedGardenDetail,refresh,sheet,changed,sync,applySnapshot,openSharedItem,prepareSharedEditor,quickShared,sharedSnapshot:()=>structuredClone(sharedData),applySharedSnapshot,sharedCategories,sharedIcon,saveSharedItem,sharedAction,openSharedCategories,openSharedPicker};
};
