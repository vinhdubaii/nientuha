// Chấm cú pháp HTML. Không cần sửa file này khi thêm đề.
const VOID = ["area","base","br","col","embed","hr","img","input","link","meta","source","track","wbr"];

// Trả về {key} nếu đúng cú pháp, {err} nếu sai
function parse(src){
  let s = src.normalize("NFC").replace(/[“”]/g,'"').replace(/[‘’]/g,"'").trim();
  const out = [], stack = [];
  let m;
  while(s){
    if(s.startsWith("<!--")){
      const i = s.indexOf("-->",4);
      if(i<0) return {err:"Ghi chú chưa được đóng."};
      out.push("<!--"+s.slice(4,i).trim()+"-->"); s = s.slice(i+3);
    } else if((m = s.match(/^<!doctype\s+html\s*>/i))){
      s = s.slice(m[0].length);
    } else if(s.startsWith("<!")){
      return {err:"Cú pháp ghi chú chưa đúng."};
    } else if(s.startsWith("</")){
      m = s.match(/^<\/([a-z][a-z0-9]*)\s*>/i);
      if(!m) return {err:"Có một thẻ đóng viết chưa đúng."};
      const n = m[1].toLowerCase();
      if(VOID.includes(n)) return {err:"Thẻ <"+n+"> là thẻ đơn, không có thẻ đóng."};
      const top = stack.pop();
      if(top!==n) return {err: top ? "Thẻ </"+n+"> không khớp với thẻ đang mở <"+top+">." : "Thẻ </"+n+"> không có thẻ mở."};
      out.push("</"+n+">"); s = s.slice(m[0].length);
    } else if(s[0]==="<"){
      m = s.match(/^<([a-z][a-z0-9]*)/i);
      if(!m) return {err:"Sau dấu < phải là tên thẻ."};
      const n = m[1].toLowerCase(), at = {};
      s = s.slice(m[0].length);
      while((m = s.match(/^\s+([a-z_][-a-z0-9_:]*)(?:\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)'))?/i))){
        const k = m[1].toLowerCase();
        if(k in at) return {err:"Thuộc tính "+k+" bị lặp."};
        at[k] = m[2] ?? m[3] ?? ""; s = s.slice(m[0].length);
      }
      m = s.match(/^\s*\/?>/);
      if(!m) return {err:"Bên trong thẻ <"+n+"> còn viết sai (kiểm tra dấu >, dấu = và dấu nháy)."};
      s = s.slice(m[0].length);
      if(!VOID.includes(n)) stack.push(n);
      out.push("<"+n+Object.keys(at).sort().map(k=>" "+k+'="'+at[k]+'"').join("")+">");
    } else {
      const i = s.indexOf("<"), cut = i<0 ? s.length : i;
      const text = s.slice(0,cut).replace(/\s+/g," ").trim();
      if(text) out.push(text);
      s = s.slice(cut);
    }
  }
  if(stack.length) return {err:"Còn thẻ <"+stack.pop()+"> chưa được đóng."};
  return {key:out.join("")};
}

function grade(q, value){
  const r = parse(value);
  if(r.err) return {ok:false, why:r.err};
  if(q.dapan.some(x => parse(x).key === r.key)) return {ok:true};
  return {ok:false, why:"Mã chưa đúng yêu cầu. Chỉ sửa chỗ lỗi, giữ nguyên nội dung còn lại."};
}

// Kiểm tra một câu trong file đề, trả về lý do nếu câu bị lỗi
function invalid(q){
  if(!q || typeof q.de !== "string" || typeof q.yeucau !== "string") return 'thiếu "yeucau" hoặc "de"';
  const a = [].concat(q.dapan ?? []);
  if(!a.length || a.some(x => typeof x !== "string")) return 'thiếu "dapan"';
  if(a.some(x => parse(x).err)) return "đáp án sai cú pháp HTML";
  if(grade({dapan:a}, q.de).ok) return "đề giống đáp án (chưa có lỗi)";
  return "";
}
