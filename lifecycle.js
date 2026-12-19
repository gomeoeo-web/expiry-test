/* 期效管家 2.0.1: shared, DOM-independent data rules. */
(function (root) {
  'use strict';
  const SETTINGS = ['lifespan_tracker_custom_categories_v1','lifespan_preset_category_overrides',
    'lifespan_deleted_preset_categories','lifespan_tracker_category_order_v1','lifespan_tracker_custom_order_v1',
    'lifespan_tracker_first_page_cat','lifespan_tracker_home_sort','lifespan_tracker_theme','lifespan_screen_fit',
    'lifespan_view_mode_v110','lifespan_botanical_state_v1','lifespan_first_flower_gift_claimed_v1','lifespan_watering_reminder_v1','lifespan_daily_slips_v1','lifespan_sound_effects_v110','lifespan_widget_config_v2'];
  const COLLECTIONS = ['items','archivedItems','recentlyDeletedItems','shoppingList'];
  const SOURCES = {manual:'手動設定',package:'包裝辨識',estimated:'依品類／資料推算',legacy:'既有資料（來源未記錄）'};
  const BOARD_SETTING_KEY = 'lifespan_view_mode_v110';
  const isBoardMirror = value => typeof value === 'string' && value.startsWith('{"__sharedBoardV1":');
  function validateBoardList(list) {
    if (!Array.isArray(list) || list.length > 50) throw new Error('留言板資料格式不正確');
    const seenMsg = new Set();
    return list.map(msg => {
      if (!msg || typeof msg !== 'object' || Array.isArray(msg) ||
        typeof msg.id !== 'string' || !msg.id || msg.id.length > 100 || seenMsg.has(msg.id) ||
        typeof msg.text !== 'string' || !msg.text.trim() || msg.text.length > 120 ||
        !Number.isSafeInteger(msg.createdAt) || msg.createdAt <= 0 || msg.createdAt > 8640000000000000) {
        throw new Error('留言板資料格式不正確');
      }
      seenMsg.add(msg.id);
      const type = msg.type === 'activity' ? 'activity' : 'note';
      const author = validateEditor(msg.author);
      const likes = Array.isArray(msg.likes)
        ? [...new Set(msg.likes.filter(id => typeof id === 'string' && id && id.length <= 100))].slice(0, 64)
        : [];
      return { id: msg.id, type, text: msg.text.trim(), author, createdAt: msg.createdAt, likes };
    });
  }
  function validateSharedGarden(raw) {
    if (raw == null) return null;
    if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('共享植物資料格式不正確');
    const speciesIndex = Number.isInteger(raw.speciesIndex) && raw.speciesIndex >= 0 ? raw.speciesIndex % 20 : 0;
    const progress = Number.isInteger(raw.progress) && raw.progress >= 0 ? Math.min(10, raw.progress) : 0;
    const lastWateredDate = validDate(raw.lastWateredDate) ? raw.lastWateredDate : null;
    const doubleSunlightDate = validDate(raw.doubleSunlightDate) ? raw.doubleSunlightDate : null;
    const totalWatered = Number.isInteger(raw.totalWatered) && raw.totalWatered >= 0 ? Math.min(999999, raw.totalWatered) : 0;
    const seen = new Set();
    const wateredByToday = Array.isArray(raw.wateredByToday)
      ? raw.wateredByToday
        .filter(m => m && typeof m === 'object' && typeof m.id === 'string' && m.id && m.id.length <= 100 && !seen.has(m.id) && seen.add(m.id))
        .slice(0, 24)
        .map(m => ({ id: m.id, name: String(m.name || '成員').trim().slice(0, 30) || '成員' }))
      : [];
    const collection = Array.isArray(raw.collection)
      ? raw.collection
        .filter(c => c && typeof c === 'object' && typeof c.id === 'string' && c.id.length <= 60 && typeof c.name === 'string' && c.name.length <= 40)
        .slice(0, 80)
        .map(c => ({ id: c.id, name: c.name, bloomedAt: validDate(c.bloomedAt) ? c.bloomedAt : '' }))
      : [];
    return { version: 1, speciesIndex, progress, lastWateredDate, wateredByToday, doubleSunlightDate, totalWatered, collection };
  }
  function packBoardSetting(messages = [], sharedGarden = null) {
    const list = validateBoardList(messages);
    const garden = sharedGarden ? validateSharedGarden(sharedGarden) : null;
    const payload = garden ? { __sharedBoardV1: list, __sharedGardenV1: garden } : { __sharedBoardV1: list };
    let encoded = JSON.stringify(payload);
    if (encoded.length > 250000) {
      const compact = list.map(m => ({ ...m, author: { id: m.author.id, name: m.author.name, avatar: '' } }));
      encoded = JSON.stringify(garden ? { __sharedBoardV1: compact, __sharedGardenV1: garden } : { __sharedBoardV1: compact });
    }
    return encoded;
  }
  function validateEditor(editor) {
    if(!editor||typeof editor!=='object'||Array.isArray(editor)||typeof editor.id!=='string'||!editor.id||editor.id.length>100||typeof editor.name!=='string'||!editor.name.trim()||editor.name.length>30)throw new Error('編輯人資料格式不正確');
    const avatar=editor.avatar??'';
    if(typeof avatar!=='string'||avatar.length>100000||(avatar&&!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar)))throw new Error('編輯人頭像格式不正確');
    return {id:editor.id,name:editor.name.trim(),avatar};
  }
  function validDate(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    const d = new Date(v + 'T00:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,10) === v;
  }
  function offset(date, days) {
    if (!validDate(date) || !Number.isInteger(days)) return null;
    const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0,10);
  }
  function normalize(item) {
    if (Object.hasOwn(item,'effectiveEndDate') && item.endDate !== item.effectiveEndDate) {
      item.packageEndDate = validDate(item.endDate) ? item.endDate : null;
    }
    if (!Object.hasOwn(item,'packageEndDate')) item.packageEndDate = item.hasEndDate===false ? null : item.endDate || item.expiryDate || null;
    if (!Object.hasOwn(SOURCES,item.dateSource)) item.dateSource = 'legacy';
    const openEnd = item.usageState !== 'pending' && validDate(item.openedDate) &&
      Number.isInteger(item.openedShelfDays) && item.openedShelfDays > 0 ? offset(item.openedDate,item.openedShelfDays) : null;
    const dates = [item.packageEndDate,openEnd].filter(validDate).sort();
    item.endDate = dates[0] || null; item.hasEndDate = !!item.endDate;
    item.effectiveEndDate = item.endDate;
    if ('expiryDate' in item) item.expiryDate = item.endDate;
    item.openedEndDate = openEnd;
    return item;
  }
  function validateSnapshot(input) {
    const data = Array.isArray(input) ? {items:input} : input;
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) throw new Error('備份必須包含物品清單');
    if (data.schemaVersion != null && data.schemaVersion !== 1) throw new Error('此備份版本尚不支援，請更新 App');
    const out = {schemaVersion:1,version:'2.0.1',exportedAt:data.exportedAt || Date.now(),settings:{}};
    const allIds = new Set();
    for (const key of COLLECTIONS) {
      const list = data[key] || [];
      if (!Array.isArray(list) || list.length > 10000) throw new Error('清單格式或件數不正確');
      const seen = new Set();
      out[key] = list.map(entry => {
        if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id || entry.id.length > 200 ||
          typeof entry.name !== 'string' || entry.name.length > 500 || seen.has(entry.id)) throw new Error('物品名稱或識別碼不正確／重複');
        seen.add(entry.id);
        if (key !== 'shoppingList') {
          if (allIds.has(entry.id)) throw new Error('物品不能同時存在不同清單');
          allIds.add(entry.id);
        }
        for (const field of ['endDate','expiryDate','packageEndDate','openedDate','startDate','plannedStartDate','reminderDate','snoozedUntil','lastUsedDate'])
          if (entry[field] && !validDate(entry[field])) throw new Error('物品日期格式不正確');
        if (entry.openedShelfDays != null && (!Number.isInteger(entry.openedShelfDays) || entry.openedShelfDays < 1 || entry.openedShelfDays > 3650)) throw new Error('開封天數必須為 1–3650');
        if (entry.price != null && (typeof entry.price !== 'number' || !Number.isFinite(entry.price) || entry.price < 0 || entry.price > 10000000)) throw new Error('物品金額或使用次數格式不正確');
        if (entry.trackUsage != null && typeof entry.trackUsage !== 'boolean') throw new Error('物品金額或使用次數格式不正確');
        if (entry.usageCount != null && (!Number.isInteger(entry.usageCount) || entry.usageCount < 0 || entry.usageCount > 100000)) throw new Error('物品金額或使用次數格式不正確');
        if (entry.image && (typeof entry.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(entry.image))) throw new Error('照片格式不正確');
        entry={...entry};
        for(const field of ['createdBy','lastEditedBy','claimedBy'])if(entry[field]!=null)entry[field]=validateEditor(entry[field]);
        for(const field of ['createdByAt','lastEditedAt','deletedAt','claimedAt'])if(entry[field]!=null&&(!Number.isSafeInteger(entry[field])||entry[field]<=0||entry[field]>8640000000000000))throw new Error('物品紀錄時間不正確');
        for(const field of ['createdBySource','lastEditedBySource'])if(entry[field]!=null&&!['legacy-backfill','device-credential','self-reported'].includes(entry[field]))throw new Error('編輯人來源格式不正確');
        return key === 'shoppingList' ? {...entry} : normalize({...entry});
      });
    }
    if (data.settings) {
      if (typeof data.settings !== 'object' || Array.isArray(data.settings)) throw new Error('設定格式不正確');
      for (const key of SETTINGS) if (Object.hasOwn(data.settings,key)) {
        const value = data.settings[key];
        if (typeof value !== 'string' || value.length > 500000) throw new Error('設定內容不正確');
        if (/categories|overrides|order/.test(key)) {
          let parsed; try { parsed=JSON.parse(value); } catch { throw new Error('分類／排序設定不正確'); }
          const array = /deleted|order/.test(key);
          if (array ? !Array.isArray(parsed) || parsed.some(v=>typeof v!=='string') : !parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('分類／排序設定不正確');
          if (!array) for (const [id,cat] of Object.entries(parsed)) {
            if (['__proto__','constructor','prototype'].includes(id) || !cat || typeof cat !== 'object' || typeof cat.label !== 'string') throw new Error('分類設定不正確');
            if (cat.items && (!Array.isArray(cat.items) || cat.items.some(v=>!v || typeof v!=='object'))) throw new Error('分類細項不正確');
          }
        }
        out.settings[key]=value;
      }
    }
    if (data.boardMessages != null) {
      out.boardMessages = validateBoardList(data.boardMessages);
    } else {
      out.boardMessages = [];
    }
    out.sharedGarden = data.sharedGarden != null ? validateSharedGarden(data.sharedGarden) : null;
    if (isBoardMirror(out.settings[BOARD_SETTING_KEY])) {
      try {
        const parsed = JSON.parse(out.settings[BOARD_SETTING_KEY]);
        if (!out.boardMessages.length && parsed.__sharedBoardV1) {
          out.boardMessages = validateBoardList(parsed.__sharedBoardV1);
        }
        if (!out.sharedGarden && parsed.__sharedGardenV1) {
          out.sharedGarden = validateSharedGarden(parsed.__sharedGardenV1);
        }
      } catch {
        throw new Error('留言板資料格式不正確');
      }
    }
    return out;
  }
  // Incoming records win only when the user explicitly selects merge. Moving
  // a record between collections must remove the prior location as well.
  function mergeSnapshots(local, incoming) {
    const a=validateSnapshot(local), b=validateSnapshot(incoming);
    const incomingIds=new Set(['items','archivedItems','recentlyDeletedItems'].flatMap(k=>b[k].map(x=>x.id)));
    const out={...a,settings:{...a.settings,...b.settings}};
    for (const key of COLLECTIONS) {
      const ids=key==='shoppingList'?new Set(b[key].map(x=>x.id)):incomingIds;
      out[key]=[...a[key].filter(x=>!ids.has(x.id)),...b[key]];
    }
    for (const key of ['lifespan_tracker_custom_categories_v1','lifespan_preset_category_overrides']) {
      if (a.settings[key] && b.settings[key]) out.settings[key]=JSON.stringify({...JSON.parse(a.settings[key]),...JSON.parse(b.settings[key])});
    }
    out.boardMessages = mergeBoardMessages(a.boardMessages, b.boardMessages);
    out.sharedGarden = mergeSharedGarden(a.sharedGarden, b.sharedGarden);
    if (isBoardMirror(a.settings[BOARD_SETTING_KEY]) || isBoardMirror(b.settings[BOARD_SETTING_KEY]) || out.sharedGarden) {
      out.settings[BOARD_SETTING_KEY] = packBoardSetting(out.boardMessages, out.sharedGarden);
    }
    return validateSnapshot(out);
  }
  function mergeSharedGarden(ga, gb) {
    if (!ga && !gb) return null;
    if (!ga) return validateSharedGarden(gb);
    if (!gb) return validateSharedGarden(ga);
    const a = validateSharedGarden(ga), b = validateSharedGarden(gb);
    const primary = b.totalWatered > a.totalWatered ? b : (a.totalWatered > b.totalWatered ? a : (b.progress >= a.progress ? b : a));
    const latestDate = [a.lastWateredDate, b.lastWateredDate].filter(Boolean).sort().at(-1) || null;
    const todayMembers = new Map();
    for (const g of [a, b]) {
      if (latestDate && g.lastWateredDate === latestDate) {
        for (const m of g.wateredByToday) if (!todayMembers.has(m.id)) todayMembers.set(m.id, m);
      }
    }
    const wateredByToday = [...todayMembers.values()].slice(0, 24);
    const colMap = new Map();
    for (const c of [...a.collection, ...b.collection]) {
      const k = `${c.id}_${c.bloomedAt}`;
      if (!colMap.has(k)) colMap.set(k, c);
    }
    const doubleSunlightDate = wateredByToday.length >= 2 && latestDate
      ? latestDate
      : ([a.doubleSunlightDate, b.doubleSunlightDate].filter(Boolean).sort().at(-1) || null);
    let progress = primary.progress;
    if (a.speciesIndex === b.speciesIndex) {
      progress = Math.max(a.progress, b.progress);
      // If merging two different members watering on the same day triggered double sunlight for the first time
      if (wateredByToday.length >= 2 && latestDate && a.doubleSunlightDate !== latestDate && b.doubleSunlightDate !== latestDate) {
        progress = Math.min(10, progress + 1);
      }
    }
    return validateSharedGarden({
      version: 1,
      speciesIndex: primary.speciesIndex,
      progress,
      lastWateredDate: latestDate,
      wateredByToday,
      doubleSunlightDate,
      totalWatered: Math.max(a.totalWatered, b.totalWatered),
      collection: [...colMap.values()].slice(0, 80)
    });
  }
  function mergeBoardMessages(listA = [], listB = []) {
    const byId = new Map();
    for (const msg of [...listA, ...listB]) {
      const existing = byId.get(msg.id);
      if (!existing) byId.set(msg.id, { ...msg, likes: [...(msg.likes || [])] });
      else {
        const likes = [...new Set([...(existing.likes || []), ...(msg.likes || [])])].slice(0, 64);
        byId.set(msg.id, { ...(msg.createdAt >= existing.createdAt ? msg : existing), likes });
      }
    }
    return [...byId.values()].sort((x, y) => y.createdAt - x.createdAt).slice(0, 50);
  }
  // Rebase pending edits onto the cloud without overwriting concurrent edits.
  function rebaseShared(base, local, remote) {
    const a=validateSnapshot(base),b=validateSnapshot(local),c=validateSnapshot(remote);
    const keys=['items','archivedItems','recentlyDeletedItems'];
    const records=data=>new Map(keys.flatMap(key=>data[key].map(item=>[item.id,{key,item}])));
    const before=records(a),pending=records(b),cloud=records(c),conflicts=[];
    const content=record=>{if(!record)return null;const item={...record.item};for(const key of ['createdBy','createdByAt','createdBySource','lastEditedBy','lastEditedAt','lastEditedBySource'])delete item[key];return JSON.stringify({key:record.key,item:Object.fromEntries(Object.entries(item).sort(([x],[y])=>x.localeCompare(y)))});};
    const out={...c};for(const key of keys)out[key]=[];
    for(const id of new Set([...before.keys(),...pending.keys(),...cloud.keys()])) {
      const old=before.get(id),mine=pending.get(id),theirs=cloud.get(id);
      const changed=content(mine)!==content(old),remoteChanged=content(theirs)!==content(old);
      if(changed&&remoteChanged&&content(mine)!==content(theirs))conflicts.push(id);
      const chosen=changed&&!remoteChanged?mine:theirs;
      if(chosen)out[chosen.key].push(chosen.item);
    }
    out.settings={...c.settings};
    for(const key of new Set([...Object.keys(a.settings),...Object.keys(b.settings),...Object.keys(c.settings)])) {
      if(key===BOARD_SETTING_KEY&&(isBoardMirror(a.settings[key])||isBoardMirror(b.settings[key])||isBoardMirror(c.settings[key])))continue;
      if(b.settings[key]===a.settings[key])continue;
      if(c.settings[key]!==a.settings[key]&&b.settings[key]!==c.settings[key]){conflicts.push(key);continue;}
      if(b.settings[key]===undefined)delete out.settings[key];else out.settings[key]=b.settings[key];
    }
    out.boardMessages = rebaseBoardMessages(a.boardMessages, b.boardMessages, c.boardMessages);
    out.sharedGarden = mergeSharedGarden(b.sharedGarden, c.sharedGarden);
    if(isBoardMirror(a.settings[BOARD_SETTING_KEY])||isBoardMirror(b.settings[BOARD_SETTING_KEY])||isBoardMirror(c.settings[BOARD_SETTING_KEY])||out.boardMessages.length||out.sharedGarden){
      out.settings[BOARD_SETTING_KEY] = packBoardSetting(out.boardMessages, out.sharedGarden);
    }
    return {snapshot:validateSnapshot(out),conflicts};
  }
  function rebaseBoardMessages(baseList = [], localList = [], remoteList = []) {
    const baseIds = new Set(baseList.map(m => m.id));
    const localMap = new Map(localList.map(m => [m.id, m]));
    const remoteMap = new Map(remoteList.map(m => [m.id, m]));
    const out = [];
    for (const id of new Set([...localMap.keys(), ...remoteMap.keys()])) {
      const mine = localMap.get(id), theirs = remoteMap.get(id);
      // If a message existed in base and either device deleted it, keep it deleted.
      if (baseIds.has(id) && (!mine || !theirs)) continue;
      if (mine && theirs) {
        const likes = [...new Set([...(theirs.likes || []), ...(mine.likes || [])])].slice(0, 64);
        out.push({ ...(theirs.createdAt >= mine.createdAt ? theirs : mine), likes });
      } else {
        out.push({ ...(mine || theirs), likes: [...((mine || theirs).likes || [])] });
      }
    }
    return out.sort((x, y) => y.createdAt - x.createdAt).slice(0, 50);
  }
  function nextReminder(item) {
    if (item.usageState==='pending' || !item.endDate || item.reminderType==='none' || Number(item.warnDays) < 0) return null;
    let date = item.reminderDate || offset(item.endDate,-(Number.isInteger(item.warnDays)?item.warnDays:1));
    const lead=Math.min(Math.max(0,Number(item.warnDays)||0),item.openedEndDate?Math.max(0,item.openedShelfDays-1):Infinity);
    const effective = offset(item.endDate,-lead);
    // Opened expiry can only bring a reminder forward, never postpone it.
    if (item.openedEndDate && effective < date) date=effective;
    if (item.snoozedUntil) date=item.snoozedUntil;
    const time=/^([01]\d|2[0-3]):[0-5]\d$/.test(item.reminderTime || '')?item.reminderTime:'09:00';
    return new Date(date+'T'+time+':00');
  }
  const api={SETTINGS,COLLECTIONS,SOURCES,BOARD_SETTING_KEY,packBoardSetting,validateSharedGarden,mergeSharedGarden,validDate,offset,normalize,validateSnapshot,validateEditor,mergeSnapshots,rebaseShared,nextReminder};
  if (typeof module==='object' && module.exports) module.exports=api;
  root.ExpiryLifecycle=api;
})(typeof window==='object'?window:globalThis);
