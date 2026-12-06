/* Page markup and review snapshots. */
(() => {
  const editor=window.johnLockeCopyEditor,shell=document.querySelector('#site-shell');if(!editor||!shell)return;
  const submissions = window.johnLockeReviewSubmissions;
  const query = new URLSearchParams(location.search);
  const PAGE=document.body.dataset.copyPage||'home';
  const ZH = document.documentElement.lang.toLowerCase() === 'zh-cn';
  const localize = (english, chinese) => ZH ? chinese : english;
  const reviewAction = submissions ? localize("Submit edits", "提交修改意见") : localize("Export review", "导出修改意见");
  const noteLabels = {
    Layout: '布局', Text: '文字', 'Colour and styling': '颜色与样式',
    'Something is broken': '功能问题', Other: '其他', Change: '修改',
    pin: '标记', box: '框选', draw: '绘制', selection: '所选文字',
    open: '待处理', done: '已处理'
  };
  function noteLabel(value) {
    return ZH && Object.hasOwn(noteLabels, value) ? noteLabels[value] : value;
  }
  function pageLabel(slug) {
    return editor.pageLabel(slug, slug === 'home' ? 'Homepage' : slug);
  }
  function sectionLabel(note) {
    return (note.page === PAGE && regionFor(note)?.dataset.copyTitle) || note.section;
  }
  const regions=[...shell.querySelectorAll('[data-copy-region]')];
  const NS='http://www.w3.org/2000/svg';
  let tool='pin',active=false,drag=null,pending=null,lastRemoved=null,returnFocus=null,reviewSnapshot=null,attemptId=null;
  const root=document.createElement('div');root.id='page-review';
  root.innerHTML=`
    <dialog id="review-note-dialog" aria-labelledby="review-note-title"><h2 id="review-note-title">${localize("Add a page note", "添加页面批注")}</h2><p id="review-note-location" class="review-muted"></p><blockquote id="review-note-quote" hidden></blockquote>
      <label for="review-note-category">${localize("What needs changing?", "要修改什么？")}</label><select id="review-note-category"><option value="Layout">${localize("Layout", "布局")}</option><option value="Text">${localize("Text", "文字")}</option><option value="Colour and styling">${localize("Colour and styling", "颜色与样式")}</option><option value="Something is broken">${localize("Something is broken", "功能问题")}</option><option value="Other">${localize("Other", "其他")}</option></select>
      <label for="review-note-text">${localize("Instructions", "修改要求")}</label><textarea id="review-note-text" rows="5" maxlength="12000" placeholder="${localize("Describe the fix or change you want.", "说明希望修复或修改的内容。")}"></textarea>
      <label for="review-note-state">${localize("State", "处理状态")}</label><select id="review-note-state"><option value="open">${localize("Open", "待处理")}</option><option value="done">${localize("Done", "已处理")}</option></select>
      <p id="review-note-error" role="status" class="review-muted"></p><div class="review-actions"><button type="button" id="review-note-save" class="review-primary">${localize("Save note", "保存批注")}</button><button type="button" id="review-note-cancel">${localize("Cancel", "取消")}</button></div></dialog>
    <dialog id="review-notes-dialog" aria-labelledby="review-notes-title"><div class="review-heading"><h2 id="review-notes-title">${localize("Page notes", "页面批注")}</h2><button type="button" data-close="review-notes-dialog">${localize("Close", "关闭")}</button></div><p class="review-muted">${localize("Notes save in this browser. Drawings and boxes remain attached to their section as the page resizes.", "批注保存在当前浏览器中。页面尺寸变化时，画线和框选仍会跟随相应区块。")}</p>
      <label for="review-section">${localize("Add a note without drawing", "直接给区块添加批注")}</label><select id="review-section"></select><button type="button" id="review-section-add">${localize("Add section note", "添加区块批注")}</button><div id="review-notes-list"></div><button type="button" id="review-note-undo" hidden>${localize("Undo note removal", "撤销删除批注")}</button></dialog>
    <dialog id="review-submit-dialog" aria-labelledby="review-submit-title"><div class="review-heading"><h2 id="review-submit-title">${reviewAction}</h2><button type="button" data-close="review-submit-dialog">${localize("Close", "关闭")}</button></div>
      <p class="review-muted">${submissions ? localize("Save your draft, markup notes and pasted references together on this private site for review.", "将草稿、页面批注和参考文案一起提交到私有预览，供后续处理。") : localize("Download your copy edits, markup and references in one JSON file. Attach it in your review conversation to share the changes.", "将文案修改、批注和参考内容下载至同一个 JSON 文件，并在审核对话中上传。")}</p>
      <label for="review-title">${localize("Review title", "修改意见标题")}</label><input id="review-title" maxlength="200" value="${localize("Website edits", "网站修改意见")}">
      <label for="review-message">${localize("Anything else to change? (optional)", "其他修改要求（选填）")}</label><textarea id="review-message" rows="3" maxlength="12000" placeholder="${localize("Add an overall instruction or priority.", "说明整体要求或优先处理的事项。")}"></textarea>
      <p id="review-submit-count"></p><details><summary>${localize("Review included changes", "查看本次提交的改动")}</summary><div id="review-submit-preview"></div></details>
      <p id="review-submit-status" role="status" class="review-muted"></p><div class="review-actions">${submissions ? `<button type="button" id="review-send" class="review-primary">${reviewAction}</button>` : ''}<button type="button" id="review-backup"${submissions ? '' : ' class="review-primary"'}>${submissions ? localize("Download backup", "下载备份") : localize("Download review", "下载修改意见")}</button></div><div id="review-receipt" hidden></div></dialog>
    <dialog id="review-history-dialog" aria-labelledby="review-history-title"><div class="review-heading"><h2 id="review-history-title">${localize("Submitted reviews", "已提交的修改意见")}</h2><button type="button" data-close="review-history-dialog">${localize("Close", "关闭")}</button></div><p id="review-history-status" role="status"></p><div id="review-history-list"></div></dialog>`;
  document.body.append(root);
  const $=id=>root.querySelector('#'+id);
  function button(text,handler,cls=''){const el=document.createElement('button');el.type='button';el.textContent=text;el.className=cls;el.onclick=handler;return el;}
  function para(text,cls=''){const p=document.createElement('p');p.textContent=text;p.className=cls;return p;}
  const toolbar=document.querySelector('#copy-toolbar'),exit=document.querySelector('#copy-exit');
  const toggle=button(localize("Mark up page", "添加页面批注"),()=>setActive(!active));toggle.id='review-toggle';toggle.setAttribute('aria-pressed','false');
  const notesButton=button(localize("Notes", "批注"),()=>{renderNotes();$('review-notes-dialog').showModal();});notesButton.id='review-notes-button';
  const selectionButton=button(localize("Comment on selection", "批注所选文字"),selectionNote);selectionButton.id='review-selection';
  const submitButton=button(reviewAction,openSubmit,'review-submit-button');submitButton.id='review-submit';
  toolbar.insertBefore(toggle,exit);toolbar.insertBefore(notesButton,exit);toolbar.insertBefore(submitButton,exit);
  const controls=document.createElement('div');controls.className='review-markup-tools';controls.hidden=true;controls.setAttribute('aria-label',localize("Markup tools", "页面批注工具"));
  for(const [value,label] of [['pin',localize("Pin a note", "标记位置")],['box',localize("Box", "框选区域")],['draw',localize("Draw", "自由绘制")],['browse',localize("Browse", "浏览页面")]]){const b=button(label,()=>setTool(value));b.dataset.markupTool=value;b.setAttribute('aria-pressed',String(value===tool));controls.append(b);}
  const hint=para(localize("Click to place a note. Your draft saves in this browser.", "点击页面添加批注。草稿保存在当前浏览器。"),'review-tool-hint');controls.append(selectionButton,hint);toolbar.append(controls);
  document.querySelector('.copy-draft-tools>div').append(button(localize("Comment on selection", "批注所选文字"),selectionNote));
  for(const region of regions){const option=new Option(region.dataset.copyTitle,region.dataset.copyRegion);$('review-section').add(option);}
  function snapshot(){return editor.snapshot();}
  function notes(){return snapshot().annotations||[];}
  function saveNotes(items){editor.setAnnotations(items);}
  function regionFor(note){return regions.find(r=>r.dataset.copyRegion===note.section);}
  function setTool(value){tool=value;shell.dataset.markupTool=value;controls.querySelectorAll('[data-markup-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.markupTool===value)));hint.textContent=value==='pin'?localize("Click a place on the page to attach instructions.", "点击页面上需要修改的位置，再填写要求。"):value==='box'?localize("Drag a box around the area to change, then add instructions.", "框选要修改的区域，再填写要求。"):value==='draw'?localize("Draw on the page, then describe the change.", "在页面上画出要修改的地方，再说明要求。"):localize("Scroll or follow links. Choose a markup tool to continue.", "可以滚动页面或打开链接。选择批注工具即可继续。");}
  function setActive(value){active=value;if(value)editor.closePanel();document.body.classList.toggle('markup-mode',value);toggle.setAttribute('aria-pressed',String(value));toggle.textContent=value?localize("Stop markup", "结束批注"):localize("Mark up page", "添加页面批注");controls.hidden=!value;setTool(tool);if(!value){drag=null;redraw();}}
  window.addEventListener('john-locke-copy-exit',()=>setActive(false));
  function point(event,region){const box=region.getBoundingClientRect();return [Math.max(0,Math.min(1,(event.clientX-box.left)/box.width)),Math.max(0,Math.min(1,(event.clientY-box.top)/box.height))];}
  function svgShape(svg,note){
    const points=note.points.map(([x,y])=>[x*1000,y*1000]);let shape;
    if(note.kind==='box'){
      const [a,b]=[points[0],points.at(-1)];shape=document.createElementNS(NS,'rect');shape.setAttribute('x',Math.min(a[0],b[0]));shape.setAttribute('y',Math.min(a[1],b[1]));shape.setAttribute('width',Math.abs(b[0]-a[0]));shape.setAttribute('height',Math.abs(b[1]-a[1]));
    }else if(note.kind==='draw'){shape=document.createElementNS(NS,'polyline');shape.setAttribute('points',points.map(p=>p.join(',')).join(' '));}
    if(shape){shape.setAttribute('vector-effect','non-scaling-stroke');shape.classList.add('review-shape');if(note.status==='done')shape.classList.add('review-done');svg.append(shape);}
  }
  function redraw(){
    shell.querySelectorAll('.review-overlay,.review-pin').forEach(el=>el.remove());
    const all=notes();all.filter(n=>n.page===PAGE).forEach(note=>{
      const region=regionFor(note);if(!region)return;
      let svg=region.querySelector('.review-overlay');if(!svg){svg=document.createElementNS(NS,'svg');svg.classList.add('review-overlay');svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');region.append(svg);}
      svgShape(svg,note);
      const pin=button(String(all.findIndex(n=>n.id===note.id)+1),event=>{event.stopPropagation();openNote({...note,points:note.points.map(p=>[...p])});},'review-pin');pin.dataset.reviewId=note.id;pin.style.left=(note.points[0][0]*100)+'%';pin.style.top=(note.points[0][1]*100)+'%';pin.title=note.text;pin.setAttribute('aria-label',localize(`Markup note ${all.findIndex(n=>n.id===note.id)+1}: ${note.text.slice(0,80)}`, `第 ${all.findIndex(n=>n.id===note.id)+1} 条批注：${note.text.slice(0,80)}`));if(note.status==='done')pin.classList.add('review-done');region.append(pin);
    });
    notesButton.textContent=localize(`Notes (${all.length})`, `批注（${all.length}）`);
  }
  function previewDrag(){
    shell.querySelector('.review-drag-preview')?.remove();if(!drag)return;const svg=document.createElementNS(NS,'svg');svg.classList.add('review-overlay','review-drag-preview');svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none');svgShape(svg,{kind:tool,points:drag.points});drag.region.append(svg);
  }
  shell.addEventListener('pointerdown',event=>{
    if(!active||tool==='browse'||event.button!==0||event.target.closest('.review-pin,.copy-region-action'))return;
    const region=event.target.closest('[data-copy-region]');if(!region)return;
    event.preventDefault();event.stopPropagation();
    const p=point(event,region);drag={region,points:[p],elementId:event.target.closest('[data-copy-id]')?.dataset.copyId||'',pointerId:event.pointerId};
    if(tool!=='pin')shell.setPointerCapture(event.pointerId);
  },true);
  shell.addEventListener('pointermove',event=>{if(!drag||tool==='pin')return;event.preventDefault();const p=point(event,drag.region);if(tool==='box')drag.points=[drag.points[0],p];else if(drag.points.length<1000){const last=drag.points.at(-1);if(Math.hypot(last[0]-p[0],last[1]-p[1])>.002)drag.points.push(p);}previewDrag();});
  shell.addEventListener('pointerup',event=>{
    if(!drag)return;event.preventDefault();const saved=drag;drag=null;if(shell.hasPointerCapture(event.pointerId))shell.releasePointerCapture(event.pointerId);
    if(tool==='box'&&saved.points.length===1)saved.points.push(point(event,saved.region));
    openNote({id:crypto.randomUUID(),page:PAGE,section:saved.region.dataset.copyRegion,kind:tool,points:saved.points,text:'',quote:'',elementId:saved.elementId,category:'Layout',status:'open',createdAt:new Date().toISOString()});
  });
  shell.addEventListener('pointercancel',()=>{drag=null;redraw();});
  shell.addEventListener('click',event=>{if(active&&tool!=='browse'&&!event.target.closest('.review-pin')){event.preventDefault();event.stopPropagation();}},true);
  function openNote(note){pending=note;returnFocus=document.activeElement;$('review-note-title').textContent=notes().some(n=>n.id===note.id)?localize("Edit page note", "编辑页面批注"):localize("Add a page note", "添加页面批注");$('review-note-location').textContent=localize(`${note.page==='home'?'Homepage':note.page} · ${regionFor(note)?.dataset.copyTitle||note.section}`, `${pageLabel(note.page)} · ${regionFor(note)?.dataset.copyTitle || note.section}`);$('review-note-text').value=note.text;$('review-note-category').value=note.category||'Layout';$('review-note-state').value=note.status;$('review-note-quote').hidden=!note.quote;$('review-note-quote').textContent=note.quote||'';$('review-note-error').textContent='';$('review-note-dialog').showModal();$('review-note-text').focus();}
  function closeNote(){pending=null;$('review-note-dialog').close();redraw();if(returnFocus?.isConnected)returnFocus.focus();}
  $('review-note-cancel').onclick=closeNote;$('review-note-dialog').addEventListener('cancel',()=>{pending=null;redraw();});
  $('review-note-save').onclick=()=>{
    const text=$('review-note-text').value.trim();if(!text){$('review-note-error').textContent=localize("Describe the fix or change before saving.", "请先说明需要修复或修改的内容。");$('review-note-text').focus();return;}
    const item={...pending,text,category:$('review-note-category').value,status:$('review-note-state').value,updatedAt:new Date().toISOString()};const all=notes();const index=all.findIndex(n=>n.id===item.id);if(index>=0)all[index]=item;else all.push(item);saveNotes(all);closeNote();
  };
  function selectionNote(){
    const selection=window.getSelection(),quote=selection?.toString().trim();const element=selection?.anchorNode?.parentElement;const region=element?.closest('[data-copy-region]');
    if(!quote||!region||!shell.contains(region)){editor.notice(localize("Select text on the page, then choose Comment on selection. You can also add a section note from Notes.", "先选中页面上的文字，再选「批注所选文字」。也可以打开「批注」并给整个区块添加说明。"));return;}
    const rect=selection.getRangeAt(0).getBoundingClientRect();const p=point({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2},region);
    openNote({id:crypto.randomUUID(),page:PAGE,section:region.dataset.copyRegion,kind:'selection',points:[p],text:'',quote:quote.slice(0,1500),elementId:element.closest('[data-copy-id]')?.dataset.copyId||'',category:'Text',status:'open',createdAt:new Date().toISOString()});
  }
  $('review-section-add').onclick=()=>{const region=regions.find(r=>r.dataset.copyRegion===$('review-section').value);$('review-notes-dialog').close();openNote({id:crypto.randomUUID(),page:PAGE,section:region.dataset.copyRegion,kind:'pin',points:[[.5,.15]],text:'',quote:'',elementId:'',category:'Layout',status:'open',createdAt:new Date().toISOString()});};
  function renderNotes(){
    const list=$('review-notes-list');list.replaceChildren();const all=notes();if(!all.length)list.append(para(localize("No markup notes yet. Pin a note, draw on the page or add a section note.", "还没有批注。可以标记位置、在页面上绘制，或给整个区块添加批注。")));
    for(const [index,note] of all.entries()){
      const card=document.createElement('article');card.className='review-note-card';const heading=document.createElement('h3');heading.textContent=localize(`${index+1}. ${note.page==='home'?'Homepage':note.page} · ${note.section}`, `${index+1}. ${pageLabel(note.page)} · ${sectionLabel(note)}`);card.append(heading,para(localize(`${note.category} · ${note.kind} · ${note.status}`, `${noteLabel(note.category)} · ${noteLabel(note.kind)} · ${noteLabel(note.status)}`),'review-muted'),para(note.text));if(note.quote){const quote=document.createElement('blockquote');quote.textContent=note.quote;card.append(quote);}
      card.append(button(localize("Edit note", "编辑批注"),()=>{if(note.page!==PAGE){editor.notice(localize("Open that page with the Page menu to edit this note.", "通过「页面」菜单打开相应页面，再编辑这条批注。"));return;}$('review-notes-dialog').close();openNote({...note,points:note.points.map(p=>[...p])});}),button(localize("Locate on page", "定位到页面"),()=>{const url=editor.pageUrl(note.page);if(note.page!==PAGE){if(!url){editor.notice('That page is no longer in the preview.');return;}url.searchParams.set('edit','1');url.searchParams.set('note',note.id);location.href=url.href;return;}$('review-notes-dialog').close();const region=regionFor(note);region?.scrollIntoView({block:'center',behavior:'instant'});region?.querySelector('[data-review-id="'+CSS.escape(note.id)+'"]')?.focus();}),button(localize("Remove note", "删除批注"),()=>{lastRemoved=note;saveNotes(notes().filter(n=>n.id!==note.id));$('review-note-undo').hidden=false;renderNotes();}));list.append(card);
    }
  }
  $('review-note-undo').onclick=()=>{if(lastRemoved){saveNotes([...notes(),lastRemoved]);lastRemoved=null;$('review-note-undo').hidden=true;renderNotes();}};
  function preview(container,draft){
    container.replaceChildren();for(const [id,edit] of Object.entries(draft.edits)){const card=document.createElement('article');card.className='review-note-card';card.append(para(id,'review-muted'),para(localize("Published: ", "已发布：")+edit.original),para(localize("Proposed: ", "拟修改为：")+edit.text));container.append(card);}
    for(const note of draft.annotations||[]){const card=document.createElement('article');card.className='review-note-card';card.append(para(localize(`${note.page} · ${note.section} · ${note.category} · ${note.kind}`, `${pageLabel(note.page)} · ${sectionLabel(note)} · ${noteLabel(note.category)} · ${noteLabel(note.kind)}`),'review-muted'),para(note.text));if(note.quote)card.append(para(localize("Selected text: ", "所选文字：")+note.quote));container.append(card);}
  }
  function openSubmit(){
    reviewSnapshot=snapshot();
    if (submissions) {
      attemptId=crypto.randomUUID();$('review-title').disabled=false;$('review-message').disabled=false;$('review-receipt').hidden=true;$('review-receipt').replaceChildren();$('review-send').hidden=false;$('review-send').disabled=false;
    }
    $('review-submit-status').textContent='';$('review-submit-count').textContent=localize(`${Object.keys(reviewSnapshot.edits).length} text changes and ${reviewSnapshot.annotations.length} markup notes across the site.`, `本次包含全站 ${Object.keys(reviewSnapshot.edits).length} 处文字改动和 ${reviewSnapshot.annotations.length} 条页面批注。`);preview($('review-submit-preview'),reviewSnapshot);$('review-submit-dialog').showModal();
  }
  function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $('review-backup').onclick=()=>{download({...reviewSnapshot,exportedAt:new Date().toISOString(),reviewTitle:$('review-title').value,reviewMessage:$('review-message').value},'john-locke-review-draft.json');$('review-submit-status').textContent=localize("Review file prepared.", "修改意见文件已生成。");};
  if (submissions) $('review-send').onclick=async()=>{
    if(!Object.keys(reviewSnapshot.edits).length&&!reviewSnapshot.annotations.length){$('review-submit-status').textContent=localize("Add a text edit or a markup note before submitting.", "请先添加一处文字改动或一条页面批注，再提交。");return;}
    const title=$('review-title').value.trim();if(!title){$('review-submit-status').textContent=localize("Give this review a title.", "请为这次修改意见填写标题。");$('review-title').focus();return;}
    $('review-send').disabled=true;$('review-submit-status').textContent=localize("Saving your review…", "正在保存修改意见…");
    const payload={version:1,site:'john-locke-essay-guide',id:attemptId,title,message:$('review-message').value,draft:reviewSnapshot,viewport:{width:innerWidth,height:innerHeight}};
    try{
      const response=await submissions.submit(payload);let data;try{data=await response.json();}catch{throw new Error(localize("The review service did not respond. Your draft is unchanged; download a backup and try again.", "提交服务未响应。草稿仍在，可以先下载备份，再重试。"));}
      if(!response.ok||!data.saved)throw new Error(localize(data.error || 'Your review could not be saved.', '无法保存修改意见。请重试或下载备份。'));
      $('review-submit-status').textContent=localize("Review submitted and saved on this private site. Your browser draft is retained.", "修改意见已提交到私有预览。浏览器里的草稿仍会保留。");$('review-send').hidden=true;$('review-title').disabled=true;$('review-message').disabled=true;const receipt=$('review-receipt');receipt.hidden=false;receipt.append(para(localize("Review ID: ", "修改意见编号：")+data.id),para(localize("Share the review ID or download the saved draft when you want these changes applied.", "请在当前聊天中发送修改意见编号，并说明要应用这份修改。提交后网站不会自动更新。")),button(localize("View submitted reviews", "查看已提交的修改意见"),()=>{$('review-submit-dialog').close();openHistory();}));
    }catch(error){$('review-submit-status').textContent=error.name==='TimeoutError'?localize("Saving timed out. Your draft is unchanged. Download a backup or retry this submission.", "保存超时。草稿仍在，可以下载备份或重新提交。") : error instanceof TypeError && ZH ? '无法连接提交服务。草稿仍在，请重试或下载备份。' : error.message;$('review-send').disabled=false;}
  };
  if (submissions) {
    const historyButton=button(localize("Submitted reviews", "已提交的修改意见"),openHistory);
    document.querySelector('.copy-draft-tools>div').append(historyButton);
  }
  async function openHistory(){
    $('review-history-dialog').showModal();$('review-history-status').textContent=localize("Loading saved reviews…", "正在加载已提交的修改意见…");const list=$('review-history-list');list.replaceChildren();
    try{const response=await submissions.list();if(!response.ok)throw new Error(localize("Saved reviews could not be loaded.", "无法加载已提交的修改意见。请重试。"));const data=await response.json();$('review-history-status').textContent=data.reviews.length?localize("The latest saved reviews on this private site.", "私有预览中最近保存的修改意见。"):localize("No reviews have been submitted yet.", "还没有提交过修改意见。");
      for(const review of data.reviews){const card=document.createElement('article');card.className='review-note-card';const h=document.createElement('h3');h.textContent=review.title;card.append(h,para(localize(`${new Date(review.created_at).toLocaleString()} · ${review.edit_count} text edits · ${review.note_count} notes`, `${new Date(review.created_at).toLocaleString('zh-CN')} · ${review.edit_count} 处文字改动 · ${review.note_count} 条批注`),'review-muted'),para(localize("Review ID: ", "修改意见编号：")+review.id));const show=button(localize("View review", "查看修改意见"),async()=>{show.disabled=true;try{const result=await submissions.read(review.id);if(!result.ok)throw new Error(localize("Review could not be loaded.", "无法加载这份修改意见。请重试。"));const full=await result.json();const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=localize("Saved instructions and changes", "已保存的要求与改动");const content=document.createElement('div');details.append(summary,content);preview(content,full.draft);if(full.message)content.prepend(para(full.message));card.append(details,button(localize("Download saved draft", "下载已保存的草稿"),()=>download(full.draft,'john-locke-saved-review-'+review.id+'.json')));details.open=true;show.hidden=true;}catch(error){$('review-history-status').textContent=localize(error.message, '无法加载修改意见。请重试。');show.disabled=false;}});card.append(show);list.append(card);}
    }catch(error){$('review-history-status').textContent=localize(error.message, '无法加载修改意见。请重试。');list.append(button(localize("Try again", "重试"),()=>{$('review-history-dialog').close();openHistory();}));}
  }
  root.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
  window.addEventListener('john-locke-draft-updated',()=>{redraw();if($('review-notes-dialog').open)renderNotes();});
  redraw();
  const requested=query.get('note');if(requested){const note=notes().find(n=>n.id===requested&&n.page===PAGE);if(note){editor.closePanel();regionFor(note)?.scrollIntoView({block:'center'});openNote({...note,points:note.points.map(p=>[...p])});}}
  else if (query.get('markup') === '1') setActive(true);
})();
