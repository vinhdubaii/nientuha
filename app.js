const SO_CAU = 20;      // số câu mỗi lần làm
const DIEM_MOI_CAU = 0.5;

const app = document.getElementById("app"), warn = document.getElementById("warn");
const mP = document.getElementById("mPractice"), mE = document.getElementById("mExam");
let bank = [], mode = "", set = [], cur = 0, done = new Set(), drafts = [];
let examDirty = false;

// Tự nạp de/de1.json, de/de2.json, ... cho đến khi không còn file
async function loadBank(){
  const list = [], warns = [];
  for(let i=1; i<=500; i++){
    const name = "de/de"+i+".json";
    const res = await fetch(name, {cache:"no-store"});
    if(res.status === 404) break;
    if(!res.ok) throw new Error(name+" lỗi "+res.status);
    const text = (await res.text()).trim();
    if(text.startsWith("<")) break;   // máy chủ trả về trang web thay cho file thiếu
    let items;
    try{ items = JSON.parse(text); if(!Array.isArray(items)) throw 0; }
    catch(e){ warns.push(name+": sai cú pháp JSON, cả file bị bỏ qua."); continue; }
    items.forEach((q,k)=>{
      const why = invalid(q);
      if(why) warns.push(name+", câu "+(k+1)+": "+why+".");
      else list.push({...q, dapan:[].concat(q.dapan)});
    });
  }
  warns.forEach(w => warn.append(msg("bad", w)));
  return list;
}

function pick(){
  const a = bank.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a.slice(0, SO_CAU);
}

function el(tag, props={}, ...kids){
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids); return n;
}
function msg(cls, text){ return el("div",{className:"msg "+cls, textContent:text}); }
function num(x){ return x.toLocaleString("vi-VN"); }

// Đề gốc ở trên, ô sửa ở dưới
function question(q, title, value){
  const t = el("textarea",{value, rows:Math.max(3, q.de.split("\n").length+1), spellcheck:false});
  t.setAttribute("autocapitalize","off"); t.setAttribute("autocorrect","off"); t.setAttribute("autocomplete","off");
  t.setAttribute("aria-label","Ô sửa lại: "+title);
  const card = el("section",{className:"card"},
    el("h2",{textContent:title}),
    el("p",{className:"req",textContent:"Yêu cầu: "+q.yeucau}),
    el("div",{className:"label",textContent:"Đề gốc"}), el("pre",{textContent:q.de}),
    el("div",{className:"label",textContent:"Sửa lại"}), t);
  return {card, t};
}
function answerBox(cls, text, q){
  const m = msg(cls, text); m.append(el("pre",{textContent:q.dapan[0]})); return m;
}

function newPractice(){ set = pick(); cur = 0; done = new Set(); drafts = []; practice(); }

function practice(){
  const q = set[cur];
  const nums = el("div",{className:"nums"}, ...set.map((_,i)=>el("button",{
    textContent:i+1,
    className:(done.has(i)?"done ":"")+(i===cur?"cur":""),
    onclick:()=>{cur=i; practice();}
  })));
  const count = el("span");
  const showCount = ()=> count.textContent = "Đã làm đúng "+done.size+"/"+set.length+" câu";
  showCount();
  const {card, t} = question(q, "Câu "+(cur+1)+(q.tieude ? ". "+q.tieude : ""), drafts[cur] ?? q.de);
  const fb = el("div");
  t.oninput = ()=> drafts[cur] = t.value;
  card.append(el("div",{className:"row"},
    el("button",{className:"pri",textContent:"Kiểm tra",onclick:()=>{
      const r = grade(q, t.value);
      if(r.ok){ done.add(cur); nums.children[cur].classList.add("done"); showCount(); fb.replaceChildren(msg("ok","Chính xác! "+(q.giaithich||""))); }
      else fb.replaceChildren(msg("bad","Chưa đúng. "+r.why));
    }}),
    el("button",{textContent:"Gợi ý",onclick:()=>fb.replaceChildren(msg("info",q.goiy||"Câu này không có gợi ý."))}),
    el("button",{textContent:"Xem đáp án",onclick:()=>fb.replaceChildren(answerBox("info",q.giaithich||"Đáp án:",q))}),
    el("button",{textContent:"Làm lại",onclick:()=>{delete drafts[cur]; t.value=q.de; fb.replaceChildren();}})
  ), fb);
  app.replaceChildren(nums,
    el("div",{className:"row"}, count, el("button",{textContent:"Đổi bộ câu khác",onclick:newPractice})),
    card,
    el("div",{className:"row",style:"justify-content:space-between;margin-top:14px"},
      el("button",{textContent:"← Câu trước",disabled:cur===0,onclick:()=>{cur--; practice();}}),
      el("button",{textContent:"Câu sau →",disabled:cur===set.length-1,onclick:()=>{cur++; practice();}})));
}

function exam(){
  examDirty = false;
  const qs = pick(), max = qs.length*DIEM_MOI_CAU;
  const status = el("span");
  const items = qs.map((q,k)=>{
    const {card, t} = question(q, "Câu "+(k+1)+" ("+num(DIEM_MOI_CAU)+" điểm)", q.de);
    const fb = el("div"); card.append(fb);
    return {q, t, fb, card};
  });
  const count = ()=> status.textContent = "Đã sửa "+items.filter(i=>i.t.value!==i.q.de).length+"/"+items.length+" câu";
  items.forEach(i => i.t.oninput = ()=>{ examDirty = true; count(); });
  count();
  const result = el("div");
  const submit = el("button",{className:"pri",textContent:"Nộp bài",onclick:()=>{
    const left = items.filter(i=>i.t.value===i.q.de).length;
    if(left && !confirm("Còn "+left+" câu chưa sửa. Em vẫn nộp bài?")) return;
    let right = 0;
    for(const it of items){
      const r = grade(it.q, it.t.value); it.t.readOnly = true;
      if(r.ok){ right++; it.fb.replaceChildren(msg("ok","Đúng (+"+num(DIEM_MOI_CAU)+"). "+(it.q.giaithich||""))); }
      else it.fb.replaceChildren(answerBox("bad","Sai. "+(it.q.giaithich||"Đáp án:"),it.q));
    }
    examDirty = false; submit.disabled = true;
    const text = "Điểm: "+num(right*DIEM_MOI_CAU)+"/"+num(max)+" ("+right+"/"+items.length+" câu đúng)";
    status.textContent = text;
    result.replaceChildren(el("p",{className:"score",textContent:text}));
    result.scrollIntoView({behavior:"smooth",block:"center"});
  }});
  app.replaceChildren(result, ...items.map(i=>i.card),
    el("div",{className:"row bar"}, status,
      el("div",{className:"row"}, el("button",{textContent:"Đề khác",onclick:()=>{ if(leaveOk()){ exam(); toWork(); } }}), submit)));
}

function toWork(){ document.getElementById("work").scrollIntoView(); }
function leaveOk(){ return !examDirty || confirm("Bài thi đang làm sẽ bị mất. Em có chắc không?"); }
function show(m){
  if(m===mode || (mode==="exam" && !leaveOk())) return;
  mode = m; examDirty = false;
  mP.classList.toggle("on", m==="practice"); mE.classList.toggle("on", m==="exam");
  if(m==="exam") exam(); else if(set.length) practice(); else newPractice();
}
addEventListener("beforeunload", e=>{ if(examDirty) e.preventDefault(); });

const start = document.getElementById("start");
mP.disabled = mE.disabled = start.disabled = true;
loadBank().then(list=>{
  bank = list;
  if(!bank.length){ app.textContent = "Chưa có câu hỏi nào trong thư mục de/."; return; }
  mP.disabled = mE.disabled = start.disabled = false;
  mP.onclick = ()=>{ show("practice"); toWork(); };
  mE.onclick = start.onclick = ()=>{ show("exam"); toWork(); };
  show("practice");
}).catch(()=>{
  app.textContent = location.protocol==="file:"
    ? "Trình duyệt không cho đọc file đề khi mở trực tiếp từ máy. Hãy đưa cả thư mục lên Cloudflare Pages."
    : "Không nạp được đề. Em hãy tải lại trang.";
});
