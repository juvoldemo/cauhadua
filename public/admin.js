import {printReceipt} from './receipt.js';
import {connectPrinter,useSystemPrinter,usbConfigured} from './usb-printer.js';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),money=n=>n.toLocaleString('vi-VN')+'đ';
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
let employees=[],historyOrders=[],selectedHistory=null,deletedHistory=false;
let password='',view='reports',period='day',date=today(),catalog={menu:[],tables:[]},reportData=null,search='',editing=null,image='',busy=false,reportVersion=0;
function toast(message){$('#toast').textContent=message;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',4000);}
async function api(route,method='GET',body){
  const r=await fetch('/api/admin'+route,{method,headers:{Authorization:'Bearer '+encodeURIComponent(password),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json();if(!r.ok){if(r.status===401){password='';busy=false;closeEditor();render();}throw new Error(data.error||'Không thể xử lý yêu cầu.');}return data;
}
import art from './icons.js';
import {foodPhotos} from './food.js';
const paths={
 reports:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
 tables:'M6 8h12v3H6zM12 11v8M9 19h6M2 6l1 9h4v5M3 15v5M22 6l-1 9h-4v5M21 15v5',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 refresh:'M20 9a8 8 0 1 0 0 6M20 4v5h-5',
 logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 edit:'M4 16 16 4l4 4L8 20H4zM14 6l4 4'
};
function icon(k){
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${art[k]||'<path d="'+paths[k]+'"/>'}</svg>`;
}
function dishPhoto(d){
 const url=d.image||foodPhotos.get(d.name.trim());
 const i=['Combo Lẩu 1','Combo Lẩu 2','Combo Lẩu 3','Ốc hương sốt me'].indexOf(d.name);
 if(url)return `<img class="foodpic" src="${esc(url)}" alt="" loading="lazy">`;
 return i>=0?`<i class="foodpic crop c${i}"></i>`:`<i class="foodpic">${icon('utensils')}</i>`;
}
const header=()=>`<header class="admin-header"><div class="admin-top"><div class="identity"><i>${icon('chef-hat')}</i><div>Cầu Hà Dừa<small>QUẢN TRỊ</small></div></div>
<a class="backlink" href="/">${icon('concierge-bell')} Gọi món</a>
${password?`<button class="signout" id="logout" aria-label="Đăng xuất" title="Đăng xuất">${icon('logout')}</button>`:''}</div></header>`;

function render(){
  $('#admin').innerHTML=header()+`<main class="admin-main">${!password?`<form id="login" class="login"><div class="login-icon">${icon("store")}</div><h2>Đăng nhập quản trị</h2><p>Theo dõi doanh thu và quản lý hoạt động của quán.</p><label class="field">Mật khẩu quản trị<input name="password" type="password" autocomplete="current-password" required placeholder="Nhập mật khẩu của bạn"></label><p id="login-error" class="error" role="alert"></p><button class="primary">Đăng nhập →</button></form>`:view==='reports'?`<div class="report-head"><h2>${icon("reports")} Doanh thu</h2><div class="periods">${[['day','Ngày'],['week','Tuần'],['month','Tháng']].map(([p,n])=>`<button data-period="${p}" class="${p===period?'selected':''}">${n}</button>`).join('')}</div></div><div class="datefilter"><input type="date" id="report-date" aria-label="Chọn ngày báo cáo" value="${date}"><button id="today">Hôm nay</button><button id="refresh" aria-label="Cập nhật báo cáo">${icon("refresh")}</button></div><div id="report-content">${reportData?reportHtml():'<div class="empty">Đang tải báo cáo…</div>'}</div>`:view==='menu'?`<div class="toolbar"><div><h2>Thực đơn</h2><small>${catalog.menu.filter(d=>d.active!==false).length} món đang bán</small></div><button class="primary compact" id="new-dish">+ Thêm món</button></div><div class="search">${icon("search")}<input type="search" id="menu-search" value="${esc(search)}" placeholder="Tìm theo tên hoặc nhóm món" aria-label="Tìm món"></div><div id="menu-list">${menuHtml()}</div>`:view==='history'?historyHtml():view==='employees'?employeesHtml():`<div class="toolbar"><div><h2>Bàn ăn</h2><small>${catalog.tables.length} bàn trong quán</small></div><button class="primary compact" id="new-table">+ Thêm bàn</button></div><p class="note-box">Bàn mới sẽ tự xuất hiện ở trang gọi món. Chỉ có thể xóa bàn đã thanh toán hết đơn.</p><div class="table-admin">${catalog.tables.map(n=>`<article>${icon("tables")}<strong>Bàn ${String(n).padStart(2,"0")}</strong><button data-remove-table="${n}">Xóa bàn</button></article>`).join('')}</div>`}</main>${password?`<nav class="nav admin-tabs" aria-label="Quản trị">${[['reports','▥','Doanh thu'],['menu','☷','Thực đơn'],['tables','▤','Bàn ăn'],['employees','♙','Nhân viên'],['history','▤','Lịch sử']].map(([v,i,n])=>`<button data-view="${v}" class="${v===view?'active':''}">${icon(({menu:"utensils",employees:"user-round"})[v]||v)}${n}</button>`).join('')}</nav>`:''}`;
}
function printerSettings(){
 return `<section class="panel" aria-label="Cài đặt máy in"><h2>Máy in bill</h2><p class="hint">Cài đặt cho trình duyệt trên máy POS này. Trang hóa đơn sẽ dùng chế độ đã chọn.</p><button class="secondary" id="connectusb">Kết nối máy in USB</button><p class="hint">${usbConfigured()?'Chế độ in: USB trực tiếp (ITP5 · 80 mm)':'Chế độ in: hộp thoại hệ thống'}</p><button class="secondary" id="systemprinter">Dùng hộp thoại in hệ thống</button></section>`;
}
function reportHtml(){
  const r=reportData,max=Math.max(1,...r.bins.map(b=>b.revenue));
  return `<section class="revenue-card"><small>DOANH THU ĐÃ THANH TOÁN</small><h2>${money(r.revenue)}</h2><p>${r.from===r.to?r.from:r.from+' → '+r.to} · Giờ Việt Nam</p></section><div class="metrics"><div class="metric">${icon("clipboard-list")}<small>Lượt thanh toán</small><strong>${r.payments}</strong></div><div class="metric">${icon("concierge-bell")}<small>Số phần đã bán</small><strong>${r.quantity}</strong></div></div><section class="panel"><div class="sectionhead"><h2>${icon("reports")} Doanh thu ${r.period==='day'?'theo giờ':'theo ngày'}</h2></div><div class="chart">${r.bins.map(b=>`<button class="bar" data-bar="${esc(b.label+' · '+money(b.revenue))}" aria-label="${esc(b.label+': '+money(b.revenue))}"><i style="height:${Math.max(2,b.revenue/max*100)}px"></i><span>${r.period==='day'?b.label.slice(0,2):b.label.slice(8)}</span></button>`).join('')}</div><p class="chart-note" id="chart-note">Chạm vào cột để xem số tiền.</p><p class="hint">Trung bình mỗi lượt thanh toán: <b>${money(r.average)}</b></p></section><section class="panel"><div class="sectionhead"><h2>${icon("utensils")} Món bán chạy trong ngày</h2></div><p class="hint">${r.date} · Xếp theo số phần đã thanh toán</p>${r.bestsellers.length?r.bestsellers.map((d,i)=>`<div class="rank"><span class="rank-number">${String(i+1).padStart(2,'0')}</span>${dishPhoto(d)}<div><strong>${esc(d.name)}</strong><small>${money(d.revenue)}</small></div><b>${d.quantity} phần</b></div>`).join(''):'<div class="empty">Chưa có món được thanh toán trong ngày này.</div>'}</section><p class="hint">Doanh thu được ghi nhận khi bấm “Xác nhận đã thanh toán”. Tuần tính từ thứ Hai đến Chủ nhật.</p>`;
}
function menuHtml(){const list=catalog.menu.filter(d=>d.active!==false&&(d.name+' '+d.category).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')));return list.map(d=>`<article class="admin-dish">${dishPhoto(d)}<div><h3>${esc(d.name)}</h3><p>${esc(d.category)}</p><strong>${money(d.price)}</strong></div><button class="edit-button" data-edit="${d.id}">${icon("edit")} Sửa</button></article>`).join('')||'<div class="empty">Chưa có món phù hợp.</div>';}
async function loadReport(){
  const version=++reportVersion;
  try{const data=await api('/reports?period='+period+'&date='+date);if(version!==reportVersion||!password)return;reportData=data;if(view==='reports'&&$('#report-content'))$('#report-content').innerHTML=reportHtml();}
  catch(error){if(version!==reportVersion)return;if($('#report-content'))$('#report-content').innerHTML=`<div class="error">${esc(error.message)}</div>`;toast(error.message);}
}
function closeEditor(){if(busy)return;$('#editor').innerHTML='';editing=null;image='';}
function showDish(id){
  const d=id?catalog.menu.find(d=>d.id===id):{name:'',category:'',price:'',unit:'/ phần',details:[],image:''};editing=id||'';image=d.image||'';
  $('#editor').innerHTML=`<div class="overlay"><section class="sheet" role="dialog" aria-modal="true" aria-label="Chỉnh sửa món ăn"><div class="sheethead"><h2>${id?'Chỉnh sửa món':'Thêm món mới'}</h2><button class="close" id="close-editor" aria-label="Đóng">×</button></div><form id="dish-form"><div id="photo-preview">${image?`<img class="photo-preview" src="${esc(image)}" alt="Ảnh món ăn">`:'<div class="photo-empty">Chọn ảnh cho món ăn</div>'}</div><label class="field">Hình ảnh món ăn<input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="edit-button" id="remove-photo">Bỏ ảnh</button><label class="field">Tên món<input name="name" value="${esc(d.name)}" required maxlength="100" placeholder="Ví dụ: Nghêu hấp sả"></label><label class="field">Nhóm món<input name="category" value="${esc(d.category)}" list="groups" required maxlength="80" placeholder="Chọn nhóm hoặc nhập nhóm mới"><datalist id="groups">${[...new Set(catalog.menu.filter(d=>d.active!==false).map(d=>d.category))].map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist></label><label class="field">Giá bán (đồng)<input name="price" type="number" inputmode="numeric" min="0" max="100000000" step="1" value="${d.price}" required placeholder="49000"></label><label class="field">Đơn vị<input name="unit" value="${esc(d.unit)}" maxlength="30" placeholder="/ phần, / cây…"></label><label class="field">Mô tả / món trong combo (mỗi dòng một mục)<textarea name="details" maxlength="2010">${esc(d.details.join('\n'))}</textarea></label><p class="hint">Giá mới áp dụng cho đơn tạo sau khi lưu. Đơn đã lưu giữ nguyên giá cũ.</p><p class="error" id="form-error" role="alert"></p><div class="editor-actions"><button class="primary" type="submit">Lưu món ăn</button>${id?'<button class="secondary danger" type="button" id="delete-dish">Xóa món khỏi thực đơn</button>':''}</div></form></section></div>`;
}
function showTable(){const next=Math.max(0,...catalog.tables)+1;$('#editor').innerHTML=`<div class="overlay"><section class="sheet" role="dialog" aria-modal="true" aria-label="Thêm bàn"><div class="sheethead"><h2>Thêm bàn ăn</h2><button class="close" id="close-editor" aria-label="Đóng">×</button></div><form id="table-form"><label class="field">Số bàn<input name="number" type="number" inputmode="numeric" required min="1" max="999" step="1" value="${Math.min(next,999)}"></label><p class="error" id="form-error" role="alert"></p><button class="primary">Thêm bàn</button></form></section></div>`;}
async function photoData(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('Chọn ảnh JPEG, PNG hoặc WebP không quá 10 MB.');
 const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const ratio=Math.min(1,640/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 let data=canvas.toDataURL('image/jpeg',.8);if(data.length>260000)data=canvas.toDataURL('image/jpeg',.5);if(data.length>260000)throw new Error('Ảnh quá chi tiết, hãy chọn ảnh nhỏ hơn.');return data;
}
function lock(on){busy=on;document.querySelectorAll('#editor button,#editor input,#editor textarea').forEach(el=>el.disabled=on);}
document.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;const form=e.target,values=new FormData(form);
 if(form.id==='login'){
   const button=form.querySelector('button');button.disabled=true;password=values.get('password');
   try{await api('/session','POST');catalog=await api('/catalog');render();await loadReport();}catch(error){password='';render();$('#login-error').textContent=error.message;}finally{button.disabled=false;}return;
 }
 lock(true);
 try{
   if(form.id==='dish-form'){await api('/menu'+(editing?'/'+editing:''),editing?'PUT':'POST',{name:values.get('name'),category:values.get('category'),price:Number(values.get('price')),unit:values.get('unit'),details:values.get('details').split('\n').filter(s=>s.trim()),image});}
   if(form.id==='employee-form'){await api('/employees'+(editing?'/'+editing:''),editing?'PUT':'POST',{name:values.get('name'),code:values.get('code')});employees=await api('/employees');}
   if(form.id==='table-form')await api('/tables','POST',{number:Number(values.get('number'))});
   catalog=await api('/catalog');lock(false);closeEditor();render();toast('Đã lưu thay đổi ✓');
 }catch(error){if($('#form-error'))$('#form-error').textContent=error.message;else toast(error.message);}finally{lock(false);}
});
document.addEventListener('input',e=>{if(e.target.id==='menu-search'){search=e.target.value;$('#menu-list').innerHTML=menuHtml();}});
document.addEventListener('change',async e=>{
 if(e.target.id==='report-date'&&e.target.value){date=e.target.value;reportData=null;render();await loadReport();}
 if(e.target.id==='photo-file'&&e.target.files[0]){lock(true);try{const data=await photoData(e.target.files[0]);const result=await api('/images','POST',{data});image=result.url;$('#photo-preview').innerHTML=`<img class="photo-preview" src="${esc(image)}" alt="Ảnh món ăn">`;}catch(error){toast(error.message);}finally{lock(false);}}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeEditor();});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||busy)return;const d=b.dataset;
 try{
   if(b.id==='connectusb'&&password){busy=true;b.disabled=true;try{await connectPrinter();toast('Đã kết nối máy in USB.');render();}finally{busy=false;b.disabled=false;}}
   if(b.id==='systemprinter'&&password){useSystemPrinter();render();toast('Đã chọn hộp thoại in hệ thống.');}
   if(b.id==='logout'){historyOrders=[];selectedHistory=null;password='';catalog={menu:[],tables:[]};reportData=null;reportVersion++;render();}
   if(d.history){window.scrollTo(0,0);selectedHistory=d.history;render();}
   if(b.id==='history-back'){selectedHistory=null;render();}
   if(b.id==='history-refresh'){historyOrders=await api(deletedHistory?'/deleted-invoices':'/orders');render();}
   if(b.id==='history-mode'){deletedHistory=!deletedHistory;selectedHistory=null;historyOrders=await api(deletedHistory?'/deleted-invoices':'/orders');render();}
   if(b.id==='history-print'){const entry=historyEntries().find(e=>e.key===selectedHistory);if(entry){b.disabled=true;try{await printReceipt(entry.orders,entry.table);}finally{b.disabled=false;}}}
   if(b.id==='history-delete'&&confirm('Xóa hóa đơn đã thanh toán? Doanh thu sẽ được cập nhật.')){const entry=historyEntries().find(e=>e.key===selectedHistory);if(entry){b.disabled=true;await api('/invoices','DELETE',{key:entry.key,expectedOrders:entry.orders});historyOrders=await api('/orders');selectedHistory=null;reportData=null;render();}}
   if(d.view){window.scrollTo(0,0);if(d.view==='history'){deletedHistory=false;historyOrders=await api('/orders');selectedHistory=null;}if(d.view==='employees')employees=await api('/employees');view=d.view;render();if(view==='reports')await loadReport();else{catalog=await api('/catalog');render();}}
   if(d.period){period=d.period;reportData=null;render();await loadReport();}
   if(b.id==='today'){date=today();reportData=null;render();await loadReport();}
   if(b.id==='refresh')await loadReport();
   if(d.bar)$('#chart-note').textContent=d.bar;
   if(b.id==='new-dish')showDish();if(d.edit)showDish(d.edit);
   if(b.id==='new-employee')showEmployee();if(d.employee)showEmployee(d.employee);
   if(d.removeEmployee&&confirm('Xóa nhân viên này? Nhân viên sẽ không thể tiếp tục truy cập.')){await api('/employees/'+d.removeEmployee,'DELETE');employees=await api('/employees');render();}
   if(b.id==='new-table')showTable();if(b.id==='close-editor')closeEditor();
   if(b.id==='remove-photo'){image='';$('#photo-preview').innerHTML='<div class="photo-empty">Chưa có hình ảnh</div>';$('#photo-file').value='';}
   if(b.id==='delete-dish'&&confirm('Xóa món khỏi thực đơn? Các hóa đơn cũ vẫn được giữ lại.')){lock(true);await api('/menu/'+editing,'DELETE');catalog=await api('/catalog');lock(false);closeEditor();render();toast('Đã xóa món khỏi thực đơn.');}
   if(d.removeTable&&confirm('Xóa bàn '+d.removeTable+'?')){b.disabled=true;await api('/tables/'+d.removeTable,'DELETE');catalog=await api('/catalog');render();toast('Đã xóa bàn.');}
 }catch(error){toast(error.message);b.disabled=false;}finally{lock(false);}
});
render();

function employeesHtml(){return `<div class="toolbar"><h2>Nhân viên</h2><button id="new-employee" class="primary compact">+ Thêm nhân viên</button></div><p class="note-box">Mỗi nhân viên dùng một mã số riêng để đăng nhập trong 8 tiếng. Mã không hiển thị lại. Anh chị có thể cấp mã mới nếu nhân viên quên.</p>${employees.length?employees.map(e=>`<article class="employee-row"><i>${icon("user-round")}</i><div><strong>${esc(e.name)}</strong><small>Mã truy cập: ••••••</small></div><button class="edit-button" data-employee="${e.id}">Sửa / Đổi mã</button><button class="edit-button danger" data-remove-employee="${e.id}">Xóa</button></article>`).join(''):'<div class="empty">Chưa có nhân viên. Thêm nhân viên để bắt đầu gọi món.</div>'}`;}
function showEmployee(id){const employee=employees.find(e=>e.id===id);editing=id||'';$('#editor').innerHTML=`<div class="overlay"><section class="sheet" role="dialog" aria-modal="true" aria-label="Nhân viên"><div class="sheethead"><h2>${id?'Sửa nhân viên / Đổi mã':'Thêm nhân viên'}</h2><button class="close" id="close-editor" aria-label="Đóng">×</button></div><form id="employee-form"><label class="field">Họ và tên<input name="name" required maxlength="150" value="${esc(employee?.name||'')}" autocomplete="name"></label><label class="field">Mã số nhân viên${id?' mới':''}<input name="code" type="text" inputmode="numeric" pattern="[0-9]+" required autocomplete="off" placeholder="Nhập dãy số bất kỳ"></label><p class="hint">Giữ nguyên số 0 ở đầu. Không giới hạn số chữ số. Hãy giao mã cho nhân viên trước khi lưu. Đổi mã sẽ đăng xuất các phiên cũ.</p><p class="error" id="form-error" role="alert"></p><button class="primary">Lưu nhân viên</button></form></section></div>`;}

function historyEntries(){const groups=new Map();for(const order of historyOrders.filter(o=>o.paid)){const key='paid:'+order.table+':'+(order.paymentId||order.id);if(!groups.has(key))groups.set(key,{key,table:order.table,time:deletedHistory?order.deletedAt:order.paidAt,orders:[]});groups.get(key).orders.push(order);}return [...groups.values()].sort((a,b)=>(Date.parse(b.time)||0)-(Date.parse(a.time)||0));}
const historyStaff=entry=>[...new Set(entry.orders.map(order=>order.employee?.name||'Không rõ nhân viên'))].join(', ');
const historyTotal=entry=>entry.orders.flatMap(o=>o.items).reduce((sum,i)=>sum+i.price*i.qty,0);
const historyTime=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'Chưa có thời gian thanh toán';
function historyHtml(){const entries=historyEntries(),entry=entries.find(e=>e.key===selectedHistory);if(entry)return `<button class="secondary" id="history-back">← Lịch sử thanh toán</button><article class="panel history-detail"><div class="panelhead"><strong>Bàn ${entry.table}</strong><small>${deletedHistory?'Đã xóa sau thanh toán':'Đã thanh toán'}</small></div><p class="hint">${deletedHistory?`Order lúc: ${esc(historyTime(entry.orders.map(o=>o.createdAt).filter(Boolean).sort()[0]))}<br>Xóa lúc: `:''}${esc(historyTime(entry.time))}<br>Nhân viên tạo: ${esc(historyStaff(entry))}</p>${entry.orders.flatMap(o=>o.items).map(i=>`<div class="dishbottom orderline">${dishPhoto(i)}<span>${i.qty} × ${esc(i.name)}<small>${money(i.price)} / món${i.note?' · '+esc(i.note):''}</small></span><strong>${money(i.qty*i.price)}</strong></div>`).join('')}<div class="totals"><span>Đã thanh toán</span><strong>${money(historyTotal(entry))}</strong></div>${deletedHistory?'':`<button class="primary" id="history-print">▤ In bill</button><button class="secondary danger" id="history-delete">Xóa hóa đơn</button>`}</article>`;return `<div class="toolbar"><div><h2>${deletedHistory?'Hóa đơn đã xóa':'Lịch sử thanh toán'}</h2><small>${entries.length} hóa đơn</small></div><button class="edit-button" id="history-mode">${deletedHistory?'Đang lưu':'Đã xóa'}</button><button class="edit-button" id="history-refresh">${icon("refresh")} Cập nhật</button></div>${entries.length?entries.map(e=>`<button class="invoice-card" data-history="${esc(e.key)}"><i>${icon("clipboard-list")}</i><span><strong>Bàn ${e.table}</strong><small>${esc(historyTime(e.time))} · ${esc(historyStaff(e))}</small></span><b>${money(historyTotal(e))}</b><span>›</span></button>`).join(''):`<div class="empty">${icon("history")}<b>${deletedHistory?'Chưa có hóa đơn đã xóa':'Chưa có lịch sử thanh toán'}</b></div>`}`;}
