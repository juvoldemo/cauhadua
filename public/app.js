import {foodPhotos} from './food.js';
import artwork from './icons.js';
import {printReceipt} from './receipt.js';
const $=s=>document.querySelector(s), money=n=>n.toLocaleString('vi-VN')+'đ', esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let staff=null,expiresAt=0,expiryTimer;
let menu=[],tables=[],orders=[],view='menu',table=1,category='Tất cả',categoryOverview=false,query='',modal=false,sending=false,connected=false;
let carts={};try{carts=JSON.parse(localStorage.getItem('chd-carts')||'{}')}catch{}
const cart=()=>carts[table]||[],total=items=>items.reduce((s,i)=>s+i.price*i.qty,0),count=()=>cart().reduce((s,i)=>s+i.qty,0),active=()=>orders.filter(o=>o.table===table&&!o.paid);
const icons={...artwork,menu:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',tables:'<path d="M3 10h18M5 10V5h14v5M5 10v11M19 10v11M5 16h14"/>',bills:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`;
const emoji=d=>d.category.includes('COMBO')?'🍲':d.category.includes('ỐC')?'🐚':d.category==='NGHÊU'?'🦪':d.category==='HÀU'?'🦪':d.category==='GỎI'?'🥗':d.category==='LẨU'?'🥘':d.category.includes('NƯỚC')?'🥤':d.category.includes('TÀU')?'🍮':d.category.includes('TOPPING')?'🥬':'🍟';
const short=c=>({'COMBO GIÁ HỜI':'Combo','GỌI THÊM – MÓN ĂN':'Ăn thêm','TOPPING – THÊM NGON':'Topping','NƯỚC GIẢI KHÁT':'Nước uống'}[c]||c.charAt(0)+c.slice(1).toLowerCase());
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',3200)}
async function api(url,options){const r=await fetch(url,options);if(!r.ok){if(r.status===401&&staff)lockStaff();let e;try{e=await r.json()}catch{}throw new Error(e?.error||'Không thể xử lý. Vui lòng thử lại.')}return r.json()}
function save(){localStorage.setItem('chd-carts',JSON.stringify(carts))}
function qty(id,delta){if(sending)return;carts[table]??=[];let i=cart().find(i=>i.id===id);if(!i&&delta>0){const d=menu.find(d=>d.id===id);if(!d){toast('Món này không còn bán.');return;}cart().push({id,name:d.name,price:d.price,qty:1,note:''})}else if(i){i.qty=Math.min(99,i.qty+delta);carts[table]=cart().filter(i=>i.qty>0)}save();render();if(modal)showCart()}
const groupIcon=c=>({'Combo':'layers','Ốc hương':'shell','Ốc móng tay':'pill','Nghêu':'shell','Hàu':'shell','Gỏi':'salad','Lẩu':'soup','Topping':'beef','Ăn thêm':'utensils','Tàu hũ':'cooking-pot','Nước uống':'cup-soda'}[short(c)]||'fish');
const samples=['Combo Lẩu 1','Combo Lẩu 2','Combo Lẩu 3','Ốc hương sốt me'];
function thumbnail(d){
 const photo=d.image||foodPhotos.get(d.name.trim());
 if(photo)return '<img src="'+esc(photo)+'" alt="" loading="lazy">';
 const i=samples.indexOf(d.name);
 return i<0?svg(groupIcon(d.category)):'<i class="sample sample-'+i+'"></i>';
}
function tablebar(){return `<div class="tablebar"><span class="tableicon">${svg("store")}</span><div><select id="table" aria-label="Chọn bàn">${tables.map(n=>`<option value="${n}" ${table===n?'selected':''}>Bàn ${String(n).padStart(2,'0')}</option>`).join('')}</select></div><span class="pill ${active().length?'serving':''}">${svg("concierge-bell")}${active().length?'Đang phục vụ':'Sẵn sàng gọi món'}</span></div>`}
function categoryGrid(){
 const groups=new Map();
 for(const dish of menu){
   if(!groups.has(dish.category))groups.set(dish.category,[]);
   groups.get(dish.category).push(dish);
 }
 return `<div class="sectionhead"><h2>${svg('menu')}Tổng quan danh mục</h2><span>${groups.size} danh mục</span></div>
 <div class="category-grid">${[...groups].map(([name,items])=>{
   const cover=items.find(d=>d.image)||items.find(d=>foodPhotos.has(d.name.trim())||samples.includes(d.name))||items[0];
   return `<button data-category="${esc(name)}"><span class="group-photo" aria-hidden="true">${thumbnail(cover)}</span>
   <span class="group-label"><strong>${esc(short(name))}</strong><small>${items.length} món ${svg('arrow-right')}</small></span></button>`;
 }).join('')}</div>`;
}

function dishes(){if(categoryOverview)return categoryGrid();const list=menu.filter(d=>(category==='Tất cả'||d.category===category)&&d.name.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')));return `<div class="sectionhead"><h2>${svg("utensils")}${category==='Tất cả'?'Thực đơn hôm nay':esc(short(category))}</h2><span>${list.length} món ngon</span></div>${list.length?list.map(d=>{const n=cart().find(i=>i.id===d.id)?.qty||0;return `<article class="dish"><div class="dish-art" aria-hidden="true">${thumbnail(d)}</div><div class="dishinfo"><h3>${esc(d.name)}</h3><p>${d.details.length?esc(d.details.join(' · ')):esc(short(d.category))+' · Chế biến khi gọi'}</p><div class="dishbottom"><span class="price">${money(d.price)} <small>${d.unit||'/ phần'}</small></span><div class="quantity"><button class="add" data-minus="${d.id}" aria-label="Bớt ${esc(d.name)}" ${n?"":"disabled"}>−</button><span>${n}</span><button class="add" data-plus="${d.id}" aria-label="Thêm ${esc(d.name)}">+</button></div></div></div></article>`}).join(''):'<div class="empty">Không tìm thấy món phù hợp.</div>'}`}
let selectedBill=null,updatingQuantity=false,deletingBill=false;
function billQuantity(item){return `<span class="quantity bill-quantity" role="group" aria-label="Số lượng ${esc(item.name)}"><button class="add" data-quantity-order="${esc(item.orderId)}" data-quantity-index="${item.index}" data-delta="-1" aria-label="Giảm ${esc(item.name)}" ${item.qty<=1||updatingQuantity?'disabled':''}>−</button><span>${item.qty}</span><button class="add" data-quantity-order="${esc(item.orderId)}" data-quantity-index="${item.index}" data-delta="1" aria-label="Tăng ${esc(item.name)}" ${item.qty>=99||updatingQuantity?'disabled':''}>+</button></span>`;}
const billTime=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',second:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}):'Chưa có thời gian thanh toán';
function invoices(){const groups=new Map();for(const order of orders){const key=order.paid?'paid:'+order.table+':'+(order.paymentId||order.id):'open:'+order.table;if(!groups.has(key))groups.set(key,{key,table:order.table,paid:order.paid,time:order.paid?order.paidAt:order.createdAt,orders:[]});groups.get(key).orders.push(order);}return [...groups.values()].sort((a,b)=>(Date.parse(b.time)||0)-(Date.parse(a.time)||0));}
function invoiceStartedAt(entry){const times=entry.orders.map(o=>Date.parse(o.createdAt)).filter(Number.isFinite);return times.length?Math.min(...times):null;}
function orderTime(start){return start===null?'Chưa có thời gian tạo':'Order lúc '+new Date(start).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});}
let tableFilter='all';
icons.dining='<path d="M6 8h12v3H6zM12 11v8M9 19h6M2 6l1 9h4v5M3 15v5M22 6l-1 9h-4v5M21 15v5"/>';
icons.recent='<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>';
icons.checkBill='<path d="M5 3h14v19l-3-2-4 2-4-2-3 2zM8 8h8M9 13l2 2 4-4"/>';
function tablePage(){
 const open=new Map(invoices().filter(o=>!o.paid).map(o=>[o.table,o]));
 const busy=tables.filter(n=>open.has(n)).length;
 const filters=[['all','Tất cả',tables.length],['free','Bàn trống',tables.length-busy],['busy','Đang phục vụ',busy]];
 const list=tables.filter(n=>tableFilter==='all'||open.has(n)===(tableFilter==='busy'));
 return `<div class="sectionhead room-title"><h2>${svg('dining')}Sơ đồ bàn</h2><span>${busy}/${tables.length} đang phục vụ</span></div>
 <div class="room-tabs">${filters.map(([key,label,num])=>`<button data-filter="${key}" aria-pressed="${key===tableFilter}">${label} <b>${num}</b></button>`).join('')}</div>
 ${list.length?`<div class="tablegrid">${list.map(n=>{
 const entry=open.get(n);
 return `<button class="tabletile ${entry?'busy':''}" data-table="${n}">
 ${svg('dining')}<b>Bàn ${String(n).padStart(2,'0')}</b>
 <small>${entry?'Đang phục vụ':'Bàn trống'}</small>
 ${entry?`<strong>${money(total(entry.orders.flatMap(o=>o.items)))}</strong>`:''}</button>`;
 }).join('')}</div>`:`<div class="quiet">${svg('dining')}<b>${tableFilter==='busy'?'Chưa có bàn đang phục vụ':'Không còn bàn trống'}</b></div>`}`;
}
function invoiceList(entries){
 const pending=entries.filter(o=>!o.paid),paid=entries.filter(o=>o.paid);
 return `<div class="sectionhead open-head"><h2>${svg('clipboard-list')}Chưa thanh toán</h2><span>${pending.length} bàn</span></div>
 ${pending.length?`<div class="unpaid-total"><span>Tổng chưa thanh toán</span><strong>${money(total(pending.flatMap(entry=>entry.orders.flatMap(order=>order.items))))}</strong></div>${pending.map(invoiceCard).join('')}`:
 `<div class="quiet"><i>${svg('checkBill')}</i><b>Không có hóa đơn chưa thanh toán</b>Các bàn đang phục vụ sẽ xuất hiện tại đây.</div>`}
 <div class="sectionhead history-head"><h2>${svg('recent')}Lịch sử hôm nay</h2><span>${paid.length} hóa đơn</span></div>
 ${paid.length?paid.map(invoiceCard).join(''):`<div class="quiet compact">${svg('bills')}Chưa có hóa đơn đã thanh toán hôm nay.</div>`}`;
}

function invoiceCard(entry){return `<button class="invoice-card ${entry.paid?'settled':'outstanding'}" data-bill="${esc(entry.key)}"><i>${svg(entry.paid?"checkBill":"dining")}</i><span><strong>Bàn ${String(entry.table).padStart(2,'0')}</strong><small>${entry.paid?billTime(entry.time):'Chưa thanh toán'}</small>${entry.paid?'':`<small>${orderTime(invoiceStartedAt(entry))}</small>`}</span><b>${money(total(entry.orders.flatMap(o=>o.items)))}</b>${svg("chevron-right")}</button>`}
icons.trash='<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>';
icons.printer='<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 13h12v8H6zM17 11h1"/>';
function detailLine(i,paid){
 const dish=menu.find(d=>d.id===i.id&&d.name===i.name)||i;
 return `<div class="orderline">
   <div class="line-main"><span class="group-photo" aria-hidden="true">${thumbnail(dish)}</span>
   <div class="line-name"><strong>${esc(i.name)}</strong><small>${i.qty} × ${money(i.price)}</small></div>
   <strong class="line-price">${money(i.price*i.qty)}</strong></div>
   ${i.note?`<div class="line-note">${svg('clipboard-list')}${esc(i.note)}</div>`:''}
   ${paid?'':`<div class="line-edit"><button class="remove-item" data-remove-order="${esc(i.orderId)}" data-remove-index="${i.index}" aria-label="Xóa ${esc(i.name)}">${svg('trash')} Xóa món</button>${billQuantity(i)}</div>`}
 </div>`;
}
function bill(){
 const entries=invoices(),entry=entries.find(o=>o.key===selectedBill);
 if(!entry){selectedBill=null;return invoiceList(entries)}
 const items=entry.orders.flatMap(o=>o.items.map((i,index)=>({...i,orderId:o.id,index})));
 const qty=items.reduce((n,i)=>n+i.qty,0);
 return `<button id="backbills">${svg('chevron-right')} Danh sách hóa đơn</button>
 <article class="bill-detail ${entry.paid?'is-paid':''}">
 <div class="bill-title"><h2>${svg('dining')} Bàn ${String(entry.table).padStart(2,'0')}</h2><span>${entry.paid?'Đã thanh toán':'Hóa đơn tạm tính'}</span></div>
 <div class="bill-meta">${svg('recent')} ${orderTime(invoiceStartedAt(entry))} · ${entry.orders.length} lượt gọi</div>
 ${entry.paid?`<div class="bill-meta">${svg('checkBill')} Thanh toán lúc ${billTime(entry.time)}</div>`:''}
 <div class="bill-lines">${items.map(i=>detailLine(i,entry.paid)).join('')}</div>
 <div class="bill-summary"><div class="totals"><span>${entry.paid?'Đã thanh toán':'Tổng thanh toán'} <small>${qty} món</small></span><strong>${money(total(items))}</strong></div>
 <div class="bill-buttons"><button id="printbill">${svg('printer')} In bill</button>
 ${entry.paid?'':`<button id="checkout">Xác nhận đã thanh toán</button>`}</div></div>
 <button id="deletebill" class="delete-bill" ${deletingBill?'disabled':''}>${svg('trash')}${deletingBill?'Đang xoá…':'Xoá hoá đơn'}</button></article>`;
}


function render(){if(!staff){renderLogin();return;}$('#app').innerHTML=`<header class="hero"><div class="logo"><i>${svg('chef-hat')}</i>Cầu Hà Dừa</div><button id="alerts" aria-label="Thông báo">${svg('bell')}${orders.some(o=>!o.paid)?'<i></i>':''}</button><button id="account" aria-label="Tài khoản" aria-expanded="false">${svg('user-round')}</button><div id="account-menu" hidden><b>${esc(staff.name)}</b><button id="staff-logout">Đăng xuất ↗</button></div></header><main class="workspace">${view==='menu'?`${tablebar()}<div class="find"><div class="search">${svg("search")}<input id="search" type="search" placeholder="Tìm món ăn..." aria-label="Tìm món" value="${esc(query)}"></div><button id="quick-find" aria-label="Tìm nhanh món ăn">${svg("scan-search")}</button></div><div class="rail"><button id="category-overview" aria-label="Tổng quan" title="Tổng quan" aria-pressed="${categoryOverview}" class="category-overview ${categoryOverview?'active':''}">${svg('menu')}Tổng quan</button><div class="categories">${['Tất cả',...new Set(menu.map(d=>d.category))].map(c=>`<button data-category="${esc(c)}" class="${!categoryOverview&&category===c?'active':''}">${c==="Tất cả"?"":svg(groupIcon(c))}${esc(short(c))}</button>`).join('')}</div><button id="more-cats" aria-label="Xem thêm danh mục">${svg("chevron-right")}</button></div><div id="dishes">${dishes()}</div><div class="footer-note">Tươi ngon mỗi ngày · Vui từng bữa ăn</div>`:view==='bills'?bill():tablePage()}</main>${view==='menu'&&count()?`<button class="cartbar" id="opencart"><span class="basket">${svg('shopping-cart')}<b>${count()}</b></span><span class="summary">Đã chọn: ${count()} món<br>Tổng tiền: <strong>${money(total(cart()))}</strong></span><span class="review">Xem hóa đơn ${svg('arrow-right')}</span></button>`:''}<nav class="nav" aria-label="Điều hướng">${[['menu','Thực đơn'],['tables','Bàn ăn'],['bills','Hóa đơn']].map(([k,n])=>`<button data-view="${k}" class="${view===k?'active':''}">${svg(k==='menu'?'concierge-bell':k==='bills'?'clipboard-list':k)}${n}</button>`).join('')}</nav>`;}
function showCart(){
 if(!staff)return;
 const scroll=$('.chosen-list')?.scrollTop||0;
 modal=true;
 $('#overlay').innerHTML=`<div class="overlay"><section class="sheet chosen" role="dialog" aria-modal="true" aria-label="Món đã chọn">
 <div class="sheethead"><h2>${svg('shopping-cart')}Món đã chọn</h2><b>Bàn ${String(table).padStart(2,'0')}</b>
 <button class="close" id="closecart" aria-label="Đóng" ${sending?'disabled':''}>×</button></div>
 <div class="chosen-list">${cart().map(i=>{
 const dish=menu.find(d=>d.id===i.id)||i;
 return `<div class="cartitem">
 <div class="chosen-row"><span class="group-photo" aria-hidden="true">${thumbnail(dish)}</span>
 <div class="chosen-name"><strong>${esc(i.name)}</strong><b>${money(i.price*i.qty)}</b></div>
 <div class="quantity"><button class="add" data-minus="${esc(i.id)}" aria-label="Bớt ${esc(i.name)}" ${sending?'disabled':''}>−</button><b>${i.qty}</b><button class="add" data-plus="${esc(i.id)}" aria-label="Thêm ${esc(i.name)}" ${sending||i.qty>=99?'disabled':''}>+</button></div></div>
 <label>${svg('clipboard-list')}<textarea data-note="${esc(i.id)}" maxlength="200" rows="1" placeholder="Ghi chú: ít cay, không hành…" aria-label="Ghi chú ${esc(i.name)}" ${sending?'disabled':''}>${esc(i.note)}</textarea></label></div>`;
 }).join('')||'<div class="empty">Chưa chọn món nào.</div>'}</div>
 <div class="chosen-foot"><div class="totals"><span>Tổng cộng <small>${count()} món</small></span><b>${money(total(cart()))}</b></div>
 <button class="primary" id="send" ${!count()||sending?'disabled':''}>${sending?'Đang lưu…':'Lưu đơn gọi món '+svg('arrow-right')}</button></div>
 </section></div>`;
 $('.chosen-list').scrollTop=scroll;
}

function close(){modal=false;$('#overlay').innerHTML=''}
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;if(categoryOverview){categoryOverview=false;category='Tất cả';document.querySelectorAll('.rail .categories button, #category-overview').forEach(el=>el.classList.toggle('active',el.dataset.category===category));$('#category-overview')?.setAttribute('aria-pressed','false')}$('#dishes').innerHTML=dishes()}if(e.target.dataset.note){const item=cart().find(i=>i.id===e.target.dataset.note);if(item){item.note=e.target.value;save()}}});
document.addEventListener('change',e=>{if(e.target.id==='table'){table=Number(e.target.value);render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sending)close()});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;try{
 if(b.id==='account'){const panel=$('#account-menu');panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));return}
 if(b.id==='alerts')toast(orders.filter(o=>!o.paid).length+' phiếu chưa thanh toán · '+(connected?'Đã đồng bộ':'Mất kết nối'));
 if(b.id==='quick-find'){$('#search').focus();$('#search').select()}
 if(b.id==='more-cats'){const row=$('.categories');row.scrollTo({left:row.scrollLeft+row.clientWidth>=row.scrollWidth-2?0:row.scrollLeft+row.clientWidth*.75,behavior:'smooth'})}
 if(d.plus)qty(d.plus,1);if(d.minus)qty(d.minus,-1);
 if(d.quantityOrder){
   if(updatingQuantity)return;
   const order=orders.find(o=>o.id===d.quantityOrder),index=Number(d.quantityIndex),item=order?.items[index],next=item?.qty+Number(d.delta);
   if(!item||order.paid||next<1||next>99)return;
   updatingQuantity=true;render();
   try{
     const updated=await api('/api/orders/'+encodeURIComponent(order.id)+'/items/'+index,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({qty:next,expectedItems:order.items})});
     orders=orders.map(o=>o.id===updated.id?updated:o);
   }catch(error){
     try{orders=await api('/api/orders');}catch{}
     throw error;
   }finally{updatingQuantity=false;render();}
 }
 if(d.bill){selectedBill=d.bill;render();window.scrollTo(0,0)}if(b.id==='backbills'){selectedBill=null;render()}
 if(d.filter){tableFilter=d.filter;render();return}
 if(d.view){tableFilter="all";selectedBill=null;view=d.view;render();window.scrollTo(0,0)}if(d.table){table=Number(d.table);view='menu';render()}
 if(b.id==='category-overview'){
   categoryOverview=!categoryOverview;
   render();
   if(!categoryOverview)document.querySelector('.categories .active')?.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 if(d.category){categoryOverview=false;category=d.category;query='';render();document.querySelector('.categories .active')?.scrollIntoView({block:'nearest',inline:'nearest'})}
 if(b.id==='opencart')showCart();if(b.id==='closecart')close();
 if(b.id==='send'&&!sending){sending=true;showCart();const payload=JSON.stringify({table,items:cart()});let pending=JSON.parse(localStorage.getItem('chd-pending')||'null');if(!pending||pending.payload!==payload){pending={payload,id:crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random()};localStorage.setItem('chd-pending',JSON.stringify(pending))}try{await api('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...JSON.parse(payload),requestId:pending.id})});carts[table]=[];save();localStorage.removeItem('chd-pending');close();orders=await api('/api/orders');toast('Đã lưu đơn gọi món ✓')}finally{sending=false;render();if(modal)showCart()}}
 if(b.id==='printbill'){b.disabled=true;try{const entry=invoices().find(o=>o.key===selectedBill);if(entry)await printReceipt(entry.orders,entry.table);}finally{b.disabled=false;}}
 if(d.removeOrder){const order=orders.find(o=>o.id===d.removeOrder),index=Number(d.removeIndex),item=order?.items[index];if(!item||order.paid)return;if(!confirm(`Xóa ${item.qty} × ${item.name} khỏi hóa đơn bàn ${order.table}?`))return;b.disabled=true;try{await api('/api/orders/'+encodeURIComponent(order.id)+'/items/'+index,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedItems:order.items})});toast('Đã xóa món và cập nhật tổng tiền ✓');}finally{orders=await api('/api/orders');render();}}
 if(b.id==='deletebill'){
   if(deletingBill||updatingQuantity)return;
   const entry=invoices().find(o=>o.key===selectedBill);if(!entry)return;
   if(!confirm(`Xoá hoá đơn bàn ${entry.table} với tổng tiền ${money(total(entry.orders.flatMap(o=>o.items)))}?${entry.paid?' Hoá đơn này sẽ được xoá khỏi lịch sử và báo cáo doanh thu.':''}`))return;
   deletingBill=true;render();
   try{
     await api('/api/invoices',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:entry.key,expectedOrders:entry.orders})});
     const ids=new Set(entry.orders.map(o=>o.id));orders=orders.filter(o=>!ids.has(o.id));
     if(selectedBill===entry.key)selectedBill=null;
     toast('Đã xoá hoá đơn ✓');
   }catch(error){
     try{orders=await api('/api/orders');}catch{}
     throw error;
   }finally{deletingBill=false;render();}
 }
 if(b.id==='checkout'){const entry=invoices().find(o=>o.key===selectedBill);if(!entry||entry.paid)return;const selected=entry.orders;if(!confirm(`Xác nhận bàn ${entry.table} đã thanh toán ${money(total(selected.flatMap(o=>o.items)))}?`))return;b.disabled=true;await api('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:selected.map(o=>o.id)})});orders=await api('/api/orders');selectedBill=null;render();toast('Đã thanh toán. Bàn đã sẵn sàng ✓')}
}catch(error){toast(error.message);b.disabled=false}});
function applyCatalog(catalog){
 const changed=JSON.stringify(menu)!==JSON.stringify(catalog.menu)||JSON.stringify(tables)!==JSON.stringify(catalog.tables);
 menu=catalog.menu;tables=catalog.tables;
 if(!tables.includes(table)){if(modal){close();toast('Bàn đã được xóa. Vui lòng chọn bàn khác.');}table=tables[0]||1;}
 if(category!=='Tất cả'&&!menu.some(d=>d.category===category))category='Tất cả';
 let adjusted=false;
 for(const key of Object.keys(carts)){
   carts[key]=carts[key].filter(i=>{const dish=menu.find(d=>d.id===i.id);if(!dish){adjusted=true;return false;}if(i.price!==dish.price||i.name!==dish.name){adjusted=true;i.price=dish.price;i.name=dish.name;}return true;});
 }
 if(adjusted){save();toast('Thực đơn đã đổi. Vui lòng kiểm tra lại món và giá trong giỏ.');}
 return changed;
}
let syncing=false,lastSyncError='';
async function syncOrders(){
 if(!staff||syncing||sending||document.hidden)return;
 syncing=true;
 try{
   const [next,catalog]=await Promise.all([api('/api/orders'),api('/api/catalog')]);
   if(!staff)return;
   const catalogChanged=applyCatalog(catalog);
   const changed=JSON.stringify(next)!==JSON.stringify(orders)||!connected||catalogChanged;
   orders=next;connected=true;lastSyncError='';
   if(changed){const searching=document.activeElement?.id==='search';const position=searching?document.activeElement.selectionStart:null;render();if(searching&&$('#search')){$('#search').focus();if(position!==null)$('#search').setSelectionRange(position,position);}}
   if(catalogChanged&&modal&&document.activeElement?.tagName!=='TEXTAREA')showCart();
 }catch(error){
   const wasConnected=connected;connected=false;
   if(wasConnected&&document.activeElement?.id!=='search')render();
   if(error.message!==lastSyncError){toast(error.message);lastSyncError=error.message;}
 }finally{syncing=false;}
}
async function init(){
 render();
 try{acceptSession(await api('/api/staff/session'));}catch(error){if(staff)toast(error.message);}
 await syncOrders();
 // Short requests work across serverless instances; no process-local SSE channels.
 setInterval(syncOrders,4000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(staff&&Date.now()>=expiresAt)lockStaff();else syncOrders();}});
}init();

icons.eye='<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
icons.hidden='<path d="M3 3l18 18M9 5.5A11 11 0 0 1 12 5c7 0 10 7 10 7s-.8 2-3 4M6 7C3 9 2 12 2 12s3 7 10 7q2 0 4-1M10 10a3 3 0 0 0 4 4"/>';
function renderLogin(message=''){
 $('#app').innerHTML=`<main class="staff-entry">
 <header class="hero"><h1 class="logo"><i>${svg('chef-hat')}</i>Cầu Hà Dừa</h1></header>
 <div class="entry-body"><section class="entry-card">
 <div class="entry-mark">${svg('user-round')}</div>
 <h2>Đăng nhập nhân viên</h2>
 <p>Nhập mã của bạn để bắt đầu gọi món.</p>
 <form id="staff-login"><label for="staff-code">Mã số nhân viên</label>
 <div class="entry-code"><input id="staff-code" name="code" type="password" inputmode="numeric" pattern="[0-9]*" enterkeyhint="go" autocomplete="current-password" required placeholder="Nhập mã nhân viên" aria-describedby="staff-error">
 <button type="button" id="show-code" aria-label="Hiện mã nhân viên">${svg('eye')}</button></div>
 <p id="staff-error" role="alert">${esc(message)}</p>
 <button class="primary" type="submit">Đăng nhập ${svg('arrow-right')}</button></form>
 <small>${svg('recent')} Phiên đăng nhập có hiệu lực 8 giờ</small>
 </section>
 <a href="/admin">${svg('store')} Đăng nhập quản trị ${svg('chevron-right')}</a></div></main>`;
 $('#staff-code').oninput=()=>{$('#staff-error').textContent=''};
 $('#show-code').onclick=e=>{
   const input=$('#staff-code'),show=input.type==='password';
   input.type=show?'text':'password';
   e.currentTarget.innerHTML=svg(show?'hidden':'eye');
   e.currentTarget.setAttribute('aria-label',show?'Ẩn mã nhân viên':'Hiện mã nhân viên');
 };
}

function lockStaff(message='Phiên đăng nhập đã hết hạn. Vui lòng nhập lại mã.'){staff=null;expiresAt=0;clearTimeout(expiryTimer);orders=[];connected=false;close();$('#print').innerHTML='';renderLogin(message);}
function acceptSession(data){staff=data.employee;expiresAt=data.expiresAt;clearTimeout(expiryTimer);expiryTimer=setTimeout(lockStaff,Math.max(0,expiresAt-Date.now()));render();}
document.addEventListener('submit',async e=>{if(e.target.id!=='staff-login')return;e.preventDefault();const form=e.target,button=form.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;try{const data=await api('/api/staff/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:new FormData(form).get('code')})});form.reset();acceptSession(data);await syncOrders();}catch(error){if($('#staff-error'))$('#staff-error').textContent=error.message;}finally{button.disabled=false;}});
document.addEventListener('click',async e=>{if(!e.target.closest('#staff-logout'))return;try{await api('/api/staff/session',{method:'DELETE'});lockStaff('');}catch(error){toast(error.message);}});

document.addEventListener('click',e=>{if(!e.target.closest('#account,#account-menu')&&$('#account-menu')){$('#account-menu').hidden=true;$('#account').setAttribute('aria-expanded','false')}});
