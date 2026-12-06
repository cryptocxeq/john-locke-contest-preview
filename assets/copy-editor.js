/* HIR copy workbench adapted for the John Locke page catalog and browser drafts. */
(() => {
  'use strict';
  const shell = document.querySelector('#site-shell');
  if (!shell || !document.querySelector('[data-copy-region="opening"]')) return;
  const PAGE = document.body.dataset.copyPage || 'home';
  const query = new URLSearchParams(location.search);
  const ZH = document.documentElement.lang.toLowerCase() === 'zh-cn';
  const localize = (english, chinese) => ZH ? chinese : english;
  const pages = JSON.parse(document.getElementById('copy-pages').textContent);
  const siteRoot = new URL('../', document.currentScript.src);
  const findPage = slug => pages.find(page => page.slug === slug);
  const pageLabel = (slug, fallback) => findPage(slug)?.title || fallback;
  const pageUrl = slug => {
    const page = findPage(slug);
    if (!page) return null;
    const url = new URL(page.path, siteRoot);
    if (query.get('review-test') === '1') url.searchParams.set('review-test', '1');
    return url;
  };
  const fieldTitles = {
    Heading: '标题', Link: '链接', Button: '按钮', Label: '标签', Text: '正文',
    'Image description': '图片说明', Placeholder: '字段提示'
  };
  const LOCALE = ZH ? '-zh-cn' : '';
  const KEY = (query.get('review-test')==='1'?'john-locke-copy-workbench-test-v1':'john-locke-copy-workbench-v1') + LOCALE;
  const MODE = 'john-locke-copy-workbench-open' + (query.get('review-test') === '1' ? '-test' : '') + LOCALE;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  let draft = {version:1,site:'john-locke-essay-guide',edits:{},references:{},annotations:[]};
  let storageOK = true, enabled = false, selected = null, selectedRegion = null;
  let showDraft = true;
  let returnFocus = null, saveTimer = null, undo = null;
  const fields = new Map(), regions = new Map();
  const short = (text, n=65) => text.length > n ? text.slice(0,n)+'…' : text;
  function safeUrl(raw) { try { const u = new URL(raw); return /^(https?:)$/.test(u.protocol) ? u.href : null; } catch { return null; } }
  function validate(value) {
    if (!value || value.version !== 1 || value.site !== 'john-locke-essay-guide' || !value.edits || Array.isArray(value.edits) || !value.references || Array.isArray(value.references)) throw new Error(localize("Choose a copy-workbench draft exported from this website.", "请选择从本站导出的文案草稿。"));
    const result = {version:1,site:'john-locke-essay-guide',edits:{},references:{},annotations:validateNotes(value.annotations||[])};
    for (const [key,entry] of Object.entries(value.edits)) {
      if (key.length > 250 || !entry || typeof entry.text !== 'string' || typeof entry.original !== 'string' || entry.text.length > 30000 || entry.original.length > 30000 || !key.includes('::')) throw new Error(localize("This draft contains an invalid text entry.", "草稿中的一项文字改动格式有误。请重新导出草稿后再导入。"));
      Object.defineProperty(result.edits,key,{value:{text:entry.text,original:entry.original,updatedAt:String(entry.updatedAt||'')},enumerable:true,writable:true,configurable:true});
    }
    for (const [key,list] of Object.entries(value.references)) {
      if (!Array.isArray(list) || list.length > 200 || !key.includes(':')) throw new Error(localize("This draft contains an invalid reference.", "草稿中的参考文案格式有误。请重新导出草稿后再导入。"));
      result.references[key] = list.map(item => {
        if (!item || typeof item.text !== 'string' || item.text.length > 200000) throw new Error(localize("A reference passage is too large or invalid.", "一条参考文案过长或格式有误。检查草稿后再导入。"));
        return {title:String(item.title||'My reference').slice(0,250),url:safeUrl(item.url||'')||'',text:item.text};
      });
    }
    return result;
  }
  function validateNotes(notes){
    if(!Array.isArray(notes)||notes.length>500)throw new Error(localize("A review can contain up to 500 markup notes.", "一份修改意见最多可包含 500 条页面批注。"));
    return notes.map(note=>{
      if(!note||typeof note.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(note.id)||!['pin','box','draw','selection'].includes(note.kind)||!['open','done'].includes(note.status)||typeof note.text!=='string'||!note.text.trim()||note.text.length>12000||typeof note.page!=='string'||note.page.length>150||typeof note.section!=='string'||note.section.length>150||!Array.isArray(note.points)||!note.points.length||note.points.length>1000||note.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)))throw new Error(localize("This draft contains an invalid markup note.", "草稿中的一条页面批注格式有误。请检查导出的文件后重试。"));
      return {id:note.id,page:note.page,section:note.section,kind:note.kind,points:note.points,text:note.text,quote:String(note.quote||'').slice(0,1500),elementId:String(note.elementId||'').slice(0,250),category:String(note.category||'Change').slice(0,80),status:note.status,createdAt:String(note.createdAt||''),updatedAt:String(note.updatedAt||'')};
    });
  }
  try { const saved = localStorage.getItem(KEY); if (saved) draft = validate(JSON.parse(saved)); } catch { storageOK = false; }
  const ui = document.createElement('div');
  ui.id = 'copy-workbench';
  ui.innerHTML = `
    <button class="copy-launch" id="copy-launch" type="button" aria-expanded="false" aria-controls="copy-toolbar">${localize("Edit copy", "编辑文案")}</button>
    <div class="copy-toolbar" id="copy-toolbar" hidden role="region" aria-label="${localize("Copy editing tools", "文案编辑工具")}">
      <div><strong>${localize("Copy editing", "编辑文案")}</strong><span id="copy-count"></span></div>
      <label class="copy-page-label">${localize("Page", "页面")}<select id="copy-page"><option>${localize("Loading pages…", "正在加载页面…")}</option></select></label>
      <details class="copy-draft-tools"><summary>${localize("Draft tools", "草稿工具")}</summary><div>
        <button type="button" id="copy-export">${localize("Export draft", "导出草稿")}</button>
        <button type="button" id="copy-import">${localize("Import draft", "导入草稿")}</button>
        <button type="button" id="copy-preview">${localize("Show published copy", "查看已发布文案")}</button>
      </div></details>
      <button type="button" id="copy-exit">${localize("Exit editing", "退出编辑")}</button>
      <p>${localize("Choose Edit & compare on a section. Drafts save in this browser.", "将指针移到相应区块，再选「编辑与对照」。改动只保存在当前浏览器。")}</p>
    </div>
    <aside class="copy-panel" id="copy-panel" hidden aria-labelledby="copy-panel-title">
      <header class="copy-panel-head"><div><p class="eyebrow">${localize("Section editor", "区块编辑")}</p><h2 id="copy-panel-title">${localize("Opening", "页面导语")}</h2></div><button type="button" id="copy-close" aria-label="${localize("Close section editor", "关闭区块编辑")}">${localize("Close", "关闭")}</button></header>
      <div class="copy-panel-body">
        <p class="copy-help">${localize("Click text on the page or choose a passage below. Use the Page menu to browse while editing.", "点击页面文字，或在下方选择要改的内容。编辑时可通过「页面」菜单切换页面。")}</p>
        <label for="copy-field">${localize("Passage", "编辑位置")}</label><select id="copy-field"></select>
        <label for="copy-text">${localize("Your copy", "文案草稿")}</label><textarea id="copy-text" rows="5" maxlength="30000" spellcheck="true" aria-describedby="copy-save-status"></textarea>
        <p id="copy-save-status" class="copy-status" role="status"></p>
        <div class="copy-small-actions"><button type="button" id="copy-restore">${localize("Restore published text", "恢复已发布文案")}</button><button type="button" id="copy-undo" hidden>${localize("Undo", "撤销")}</button></div>
        <details class="copy-original"><summary>${localize("Published text", "已发布文案")}</summary><p id="copy-original"></p></details>
        <h3>${localize("Alternative copy", "参考文案")}</h3>
        <label for="copy-filter">${localize("Filter reference passages", "筛选参考段落")}</label>
        <input id="copy-filter" type="search">
        <p id="copy-match-count" class="copy-help" aria-live="polite"></p>
        <div id="copy-alternatives"></div>
        <details class="copy-add-reference"><summary>${localize("Add your own reference passage", "添加自己的参考文案")}</summary>
          <label for="copy-reference-title">${localize("Reference label", "参考文案标题")}</label><input id="copy-reference-title" maxlength="250" placeholder="${localize("My alternative", "我的参考文案")}">
          <label for="copy-reference-url">${localize("Source link (optional)", "来源链接（选填）")}</label><input id="copy-reference-url" type="url" placeholder="https://">
          <label for="copy-reference-text">${localize("Full reference copy", "参考文案全文")}</label><textarea id="copy-reference-text" rows="7" maxlength="200000"></textarea>
          <button type="button" id="copy-reference-save">${localize("Save reference", "保存参考")}</button><p id="copy-reference-status" class="copy-status" role="status"></p>
        </details>
      </div>
    </aside>
    <input id="copy-import-file" type="file" accept="application/json,.json" hidden>
    <p id="copy-notice" class="copy-notice" role="status" hidden></p>
    <dialog id="copy-confirm"><h2>${localize("Import draft", "导入草稿")}</h2><p id="copy-import-description"></p><div class="copy-small-actions"><button type="button" id="copy-import-apply">${localize("Import changes", "导入改动")}</button><button type="button" id="copy-import-cancel">${localize("Cancel", "取消")}</button></div></dialog>`;
  document.body.append(ui);
  const $ = id => ui.querySelector('#'+id);
  $('copy-page').replaceChildren(...pages.map(page => new Option(page.title, pageUrl(page.slug).href, false, page.slug === PAGE)));
  function notice(message) {
    const box=$('copy-notice');const text=document.createElement('span');text.textContent=message;
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent=localize("Dismiss", "关闭提示");dismiss.setAttribute('aria-label',localize("Dismiss editor notice", "关闭文案编辑提示"));dismiss.onclick=()=>{box.hidden=true;};
    box.replaceChildren(text,dismiss);box.hidden=false;
  }
  function readLatest() { try { const raw=localStorage.getItem(KEY); return raw?validate(JSON.parse(raw)):draft; } catch { return draft; } }
  function persist(mutator) {
    const latest=storageOK?readLatest():draft; mutator(latest); draft=latest;
    try { localStorage.setItem(KEY,JSON.stringify(draft)); storageOK=true; } catch { storageOK=false; notice(localize("Browser storage is unavailable or full. Export your draft before leaving; changes are currently kept in memory.", "浏览器无法保存草稿，或储存空间已满。改动只保留在当前页面，离开前请导出草稿。")); }
    updateCount();
    window.dispatchEvent(new Event('john-locke-draft-updated'));
  }
  function updateCount() {
    const count=Object.keys(draft.edits).length;
    const notes=(draft.annotations||[]).length;
    $('copy-count').textContent=localize(`${count} text change${count===1?'':'s'} · ${notes} note${notes===1?'':'s'} · not published`, `${count} 处文字改动 · ${notes} 条批注 · 未发布`);
    $('copy-launch').textContent=localize(count?`Edit copy · ${count} drafts`:'Edit copy', count ? `编辑文案 · ${count} 处改动` : '编辑文案');
  }
  function contextKey(region) { const id=region.dataset.copyRegion; return `${['header','footer'].includes(id)?'shared':PAGE}:${id}`; }
  function apply(field, value) {
    if (field.attribute) field.node.setAttribute(field.attribute,value);
    else field.node.textContent=field.prefix+value+field.suffix;
  }
  function valueFor(field) {
    const edit=draft.edits[field.id];
    return enabled && showDraft && edit && edit.original===field.original ? edit.text : field.original;
  }
  const ignored='script,style,textarea,select,option,svg,[aria-hidden="true"],[role="status"],.field-error,#enquiry-result,.scroll-hint';
  for (const region of shell.querySelectorAll('[data-copy-region]')) {
    const key=contextKey(region); const list=[]; const walker=document.createTreeWalker(region,NodeFilter.SHOW_TEXT,{acceptNode(node){return node.textContent.trim() && node.parentElement.closest('[data-copy-region]') === region && !node.parentElement.closest(ignored)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
    const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const original=node.textContent.trim(); const span=document.createElement('span'); span.className='copy-fragment';
      const parent=node.parentElement; const kind=parent.closest('h1,h2,h3,h4')?'Heading':parent.closest('a')?'Link':parent.closest('button')?'Button':parent.closest('label,dt')?'Label':'Text';
      const block=parent.closest('p,h1,h2,h3,dd,dt,li,summary,figcaption,label')||parent;
      const field={id:`${key}::${list.length}`,region,node:span,original,kind,context:block.textContent.trim(),prefix:node.textContent.match(/^\s*/)[0],suffix:node.textContent.match(/\s*$/)[0]};
      node.replaceWith(span); list.push(field); fields.set(field.id,field); span.dataset.copyId=field.id;
      apply(field,valueFor(field));
    }
    for (const node of region.querySelectorAll('input[placeholder],textarea[placeholder],img[alt]')) {
      if (node.closest('[data-copy-region]') !== region) continue;
      const attribute=node.matches('img')?'alt':'placeholder'; const original=node.getAttribute(attribute);
      const field={id:`${key}::${list.length}`,region,node,original,kind:attribute==='alt'?'Image description':'Placeholder',attribute,context:original};
      list.push(field); fields.set(field.id,field); apply(field,valueFor(field));
    }
    regions.set(key,{node:region,list}); region.classList.add('copy-region');
    const button=document.createElement('button'); button.type='button'; button.className='copy-region-action';button.textContent=localize("Edit & compare", "编辑与对照");button.setAttribute('aria-label',localize(`Edit copy: ${region.dataset.copyTitle}`, `编辑文案：${region.dataset.copyTitle}`));
    button.addEventListener('click',()=>openRegion(region,null,true)); region.append(button);
  }
  function flush() {
    clearTimeout(saveTimer); saveTimer=null;
    if(!selected || !showDraft)return;
    const text=$('copy-text').value;
    const saved = draft.edits[selected.id];
    // Keep stale edits until the owner actually types a replacement or restores them.
    if (saved && saved.original !== selected.original && text === selected.original) return;
    const current = saved?.text ?? selected.original;
    if(text===current)return;
    const field=selected;
    undo={id:field.id,edit:draft.edits[field.id]?{...draft.edits[field.id]}:null};
    persist(data=>{if(text===field.original)delete data.edits[field.id];else data.edits[field.id]={text,original:field.original,updatedAt:new Date().toISOString()};});
    $('copy-undo').hidden=false;
    $('copy-restore').disabled=!own(draft.edits,field.id);
    $('copy-save-status').textContent=storageOK?localize("Saved in this browser · not published", "已保存到当前浏览器 · 未发布"):localize("Not saved to browser storage. Export your draft.", "浏览器未能保存改动。请导出草稿。");
  }
  function setField(field, focus=false, skipSave=false) {
    if(!skipSave)flush(); if(selected)selected.node.classList.remove('copy-selected');selected=field;field.node.classList.add('copy-selected');
    $('copy-field').value=field.id;$('copy-text').value=valueFor(field);$('copy-text').disabled=!showDraft;
    $('copy-original').textContent=field.original;$('copy-restore').disabled=!own(draft.edits,field.id)||!showDraft;
    $('copy-save-status').textContent=!showDraft?localize("Published preview. Choose Show draft copy to resume editing.", "当前显示已发布文案。选择「查看草稿」继续编辑。"):draft.edits[field.id]&&draft.edits[field.id].original!==field.original?localize("This draft was made against older published text. Review it before importing a replacement.", "这处草稿对应旧版文案。请核对差异后再导入替换文本。"):localize("Autosaves in this browser · not published", "自动保存在当前浏览器 · 未发布");
    $('copy-filter').value='';renderAlternatives();if(focus)$('copy-text').focus();
  }
  const mobile=matchMedia('(max-width: 780px)');
  function mobilePanel() {
    const open=!$('copy-panel').hidden;
    if(mobile.matches && open){$('copy-panel').setAttribute('role','dialog');$('copy-panel').setAttribute('aria-modal','true');shell.inert=true;$('copy-toolbar').inert=true;}
    else{$('copy-panel').removeAttribute('role');$('copy-panel').removeAttribute('aria-modal');shell.inert=false;$('copy-toolbar').inert=false;}
  }
  function openRegion(region, field, focus=false) {
    const list=regions.get(contextKey(region)).list;
    if(!list.length)return;
    flush();returnFocus=region.querySelector('.copy-region-action')||document.activeElement;selectedRegion=region;
    $('copy-panel').hidden=false;document.body.classList.add('copy-panel-open');
    $('copy-panel-title').textContent=region.dataset.copyTitle;
    const select=$('copy-field');select.replaceChildren();
    for(const item of list)select.add(new Option(localize(`${item.kind} · ${short(item.original)}`, `${fieldTitles[item.kind]} · ${short(item.original)}`),item.id));
    setField(field||list.find(f=>f.kind==='Heading')||list[0],focus);mobilePanel();
  }
  function closePanel() {
    flush();$('copy-panel').hidden=true;document.body.classList.remove('copy-panel-open');mobilePanel();
    if(selected)selected.node.classList.remove('copy-selected');
    selected=null;selectedRegion=null;
    if(returnFocus?.isConnected && returnFocus!==document.body)returnFocus.focus();
  }
  function setMode(on) {
    if(!on){closePanel();window.dispatchEvent(new Event('john-locke-copy-exit'));}enabled=on;document.body.classList.toggle('copy-mode',on);
    $('copy-toolbar').hidden=!on;$('copy-launch').hidden=on;$('copy-launch').setAttribute('aria-expanded',String(on));
    try{sessionStorage.setItem(MODE,on?'1':'0');}catch{}
    for(const field of fields.values())apply(field,valueFor(field));
    if(!on)$('copy-launch').focus({preventScroll:true});
  }
  function renderAlternatives() {
    if (!selected) return;
    const container = $('copy-alternatives');
    container.replaceChildren();
    const filter = $('copy-filter').value.trim().toLocaleLowerCase();
    const references = (draft.references[contextKey(selectedRegion)] || [])
      .filter(item => (item.title+' '+item.text).toLocaleLowerCase().includes(filter));
    const count = references.length;
    $('copy-match-count').textContent = count
      ? localize(`${count} reference passage${count===1?'':'s'}`, `${count} 段参考文案`)
      : filter
        ? localize("No reference passages match that filter.", "没有符合筛选条件的参考段落。")
        : localize("Add a reference passage below to compare it with your copy.", "可在下方添加参考段落，以便比较文案。");
    for (const [index, item] of references.entries()) {
      const card = document.createElement('details');
      card.className = 'copy-reference';
      card.open = index === 0;
      const title = document.createElement('summary');
      title.textContent = item.title;
      const quote = document.createElement('blockquote');
      quote.textContent = item.text;
      const use = document.createElement('button');
      use.type = 'button';
      use.textContent = localize("Use this reference", "使用此参考文案");
      const fits = item.text.length <= $('copy-text').maxLength;
      use.disabled = !showDraft || !fits;
      if (!fits) use.title = 'Select a shorter excerpt for this passage.';
      use.onclick = () => {
        $('copy-text').value = item.text;
        apply(selected, $('copy-text').value);
        flush();
        $('copy-text').focus();
      };
      card.append(title, quote, use);
      if (item.url) {
        const link = document.createElement('a');
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Open source';
        card.append(link);
      }
      container.append(card);
    }
  }
  function openEditor(focus) {
    setMode(true);
    openRegion(document.querySelector('[data-copy-region="opening"]'),null,focus);
  }
  $('copy-launch').onclick=()=>openEditor(true);
  $('copy-exit').onclick=()=>{
    setMode(false);
    const url = new URL(location.href);
    for (const flag of ['review', 'markup', 'edit', 'note']) url.searchParams.delete(flag);
    if (url.href !== location.href) history.replaceState(history.state, '', url.href);
  };
  $('copy-close').onclick=closePanel;
  $('copy-filter').oninput=renderAlternatives;
  $('copy-field').onchange=event=>setField(fields.get(event.target.value),true);
  $('copy-text').addEventListener('input',()=>{if(!selected||!showDraft)return;apply(selected,$('copy-text').value);$('copy-save-status').textContent=localize("Saving draft…", "正在保存草稿…");clearTimeout(saveTimer);saveTimer=setTimeout(()=>{flush();$('copy-restore').disabled=!own(draft.edits,selected.id);},350);});
  $('copy-text').addEventListener('blur',flush);
  $('copy-text').addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();flush();}});
  $('copy-page').onchange=event=>{flush();location.href=event.target.value;};
  $('copy-restore').onclick=()=>{if(!selected)return;const field=selected;flush();undo={id:field.id,edit:draft.edits[field.id]?{...draft.edits[field.id]}:null};persist(data=>delete data.edits[field.id]);apply(field,field.original);setField(field,false,true);$('copy-undo').hidden=false;$('copy-save-status').textContent=localize("Published text restored. You can undo this change.", "已恢复发布文案。可以撤销这次恢复。");};
  $('copy-undo').onclick=()=>{flush();if(!undo)return;const previous=undo;undo=null;persist(data=>{if(previous.edit)data.edits[previous.id]=previous.edit;else delete data.edits[previous.id];});const field=fields.get(previous.id);if(field)apply(field,valueFor(field));if(selected)setField(selected,false,true);$('copy-undo').hidden=true;};
  $('copy-preview').onclick=()=>{flush();showDraft=!showDraft;for(const field of fields.values())apply(field,valueFor(field));$('copy-preview').textContent=showDraft?localize("Show published copy", "查看已发布文案"):localize("Show draft copy", "查看草稿");if(selected)setField(selected,false,true);notice(showDraft?localize("Showing your browser-local draft.", "当前显示保存在本浏览器的草稿。"):localize("Showing published copy. Your saved draft is retained.", "当前显示已发布文案。草稿已保留。"));};
  shell.addEventListener('click',event=>{if(!enabled||document.body.classList.contains('markup-mode'))return;if(window.getSelection()?.toString().trim()){if(event.target.closest('a'))event.preventDefault();return;}const fragment=event.target.closest('[data-copy-id]');if(fragment){event.preventDefault();event.stopPropagation();openRegion(fields.get(fragment.dataset.copyId).region,fields.get(fragment.dataset.copyId),true);}},true);
  $('copy-export').onclick=()=>{flush();try{const blob=new Blob([JSON.stringify({...draft,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='john-locke-copy-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notice(localize("Draft export prepared. Keep this file as a backup or share it for review.", "草稿已导出。请留作备份，也可提供此文件以应用改动。"));}catch{notice(localize("The export could not be prepared. Your current draft remains in this browser.", "无法导出。草稿仍保存在当前浏览器。"));}};
  let pendingImport=null;
  $('copy-import').onclick=()=>$('copy-import-file').click();
  $('copy-import-file').onchange=async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>5000000)throw new Error(localize("Choose a draft smaller than 5 MB.", "请选择小于 5 MB 的草稿文件。"));pendingImport=validate(JSON.parse(await file.text()));$('copy-import-description').textContent=localize(`Import ${Object.keys(pendingImport.edits).length} text changes and reference passages? Matching saved entries will be replaced. Your other draft changes will be retained.`, `是否导入 ${Object.keys(pendingImport.edits).length} 处文字改动及参考文案？同一位置已保存的内容将被替换，其他草稿改动会保留。`);$('copy-confirm').showModal();}catch(error){notice(ZH && error instanceof SyntaxError ? '草稿文件无法读取。请先从本站导出一个有效的草稿文件。' : error.message || localize("The draft could not be imported.", "无法导入草稿。请重新选择本站导出的文件。"));}event.target.value='';};
  $('copy-import-cancel').onclick=()=>{$('copy-confirm').close();pendingImport=null;};
  $('copy-import-apply').onclick=()=>{if(!pendingImport)return;flush();persist(data=>{for(const [id,entry] of Object.entries(pendingImport.edits)){if(entry.text===entry.original)delete data.edits[id];else data.edits[id]=entry;}Object.assign(data.references,pendingImport.references);const notes=new Map((data.annotations||[]).map(n=>[n.id,n]));for(const note of pendingImport.annotations||[])notes.set(note.id,note);data.annotations=[...notes.values()];});pendingImport=null;$('copy-confirm').close();let skipped=0;for(const field of fields.values()){const edit=draft.edits[field.id];if(edit&&edit.original!==field.original)skipped++;apply(field,valueFor(field));}if(selected)setField(selected,false,true);notice(skipped?localize(`Draft imported. ${skipped} passages have older base text and were left unchanged. Their text is retained in the exported draft.`, `草稿已导入。${skipped} 处改动对应旧版原文，因此没有应用到页面。导出草稿时仍会包含这些改动。`):localize("Text changes and markup imported into this browser preview. Nothing has been published.", "文字改动与批注已导入当前浏览器的预览，尚未发布。"));};
  $('copy-reference-save').onclick=()=>{const text=$('copy-reference-text').value;const rawUrl=$('copy-reference-url').value.trim();if(!text.trim()){$('copy-reference-status').textContent=localize("Paste a reference passage first.", "请先粘贴参考文案。");$('copy-reference-text').focus();return;}if(rawUrl&&!safeUrl(rawUrl)){$('copy-reference-status').textContent=localize("Use a complete http or https source link.", "请填写完整的 http 或 https 来源链接。");return;}const key=contextKey(selectedRegion);persist(data=>{data.references[key]||=[];data.references[key].push({title:$('copy-reference-title').value.trim()||'My alternative',url:safeUrl(rawUrl)||'',text});});$('copy-reference-text').value='';$('copy-reference-title').value='';$('copy-reference-url').value='';$('copy-reference-status').textContent=storageOK?localize("Reference saved in this browser.", "参考文案已保存在当前浏览器。"):localize("Reference is in memory. Export your draft to keep it.", "参考文案仅保留在当前页面，请导出草稿。");renderAlternatives();};
  mobile.addEventListener('change',mobilePanel);
  ui.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('copy-confirm').open){if(!$('copy-panel').hidden){event.preventDefault();closePanel();}return;}if(event.key==='Tab'&&mobile.matches&&!$('copy-panel').hidden){const items=[...$('copy-panel').querySelectorAll('button,input,textarea,select,summary,a[href]')].filter(el=>!el.disabled&&el.getClientRects().length);const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
  window.addEventListener('pagehide',flush);
  window.addEventListener('beforeunload',event=>{flush();if(!storageOK&&(Object.keys(draft.edits).length||(draft.annotations||[]).length)){event.preventDefault();event.returnValue='';}});
  window.addEventListener('storage',event=>{if(event.key!==KEY)return;if(saveTimer){notice(localize("Another tab changed the draft. Finish this passage before switching tabs.", "另一个标签页更新了草稿。请先完成这段的编辑，再切换标签页。"));return;}draft=readLatest();for(const field of fields.values())apply(field,valueFor(field));updateCount();if(selected)setField(selected,false,true);});
  if('ResizeObserver' in window)new ResizeObserver(()=>document.documentElement.style.setProperty('--copy-toolbar-height',$('copy-toolbar').getBoundingClientRect().height+'px')).observe($('copy-toolbar'));
  window.johnLockeCopyEditor=Object.freeze({snapshot(){flush();return structuredClone(draft);},setAnnotations(notes){const checked=validateNotes(notes);persist(data=>{data.annotations=checked;});},closePanel,setMode,notice,pageLabel,pageUrl});
  updateCount();
  let remembered=false;try{remembered=sessionStorage.getItem(MODE)==='1';}catch{}
  if(query.get('markup')==='1')setMode(true);
  else if(query.get('review')==='1' || query.get('edit')==='1')openEditor(false);
  else if(remembered)setMode(true);
  if(!storageOK)notice(localize("Existing browser draft could not be read. You can still edit and export a backup.", "无法读取浏览器中的原有草稿。仍可编辑并导出备份。"));
})();
