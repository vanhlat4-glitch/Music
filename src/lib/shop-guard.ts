// Chạy đồng bộ trong <head> trước khi vẽ:
// 1. Đặt html[data-home-route] nếu đang ở trang chủ `/` để header cố định trong suốt ngay từ khung hình đầu (không dùng
//    body:has([data-home-hero]) vì Next.js Activity giữ DOM trang chủ ẩn khi điều hướng đi, làm header che breadcrumb trang con).
// 2. Đặt html[data-shop-q] khi tải thẳng /cua-hang có query để tránh nháy danh sách.
export const SHOP_GUARD =
  "(function(){var h=document.documentElement;if(location.pathname==='/')h.setAttribute('data-home-route','');" +
  "if(location.pathname!=='/cua-hang')return;" +
  "var p=new URLSearchParams(location.search),k=['the-loai','dinh-dang','gia','khu-vuc','sap-xep','q','focus'];" +
  "for(var i=0;i<k.length;i++)if(p.has(k[i])){h.setAttribute('data-shop-q','');" +
  "setTimeout(function(){h.removeAttribute('data-shop-q')},3000);break}})()";
