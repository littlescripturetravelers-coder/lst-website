() => {
 const box = document.querySelector('.safe, .bsafe'); const r = document.documentElement;
 const name = document.querySelector('.name');
 if (name) { let s = 58; while (name.scrollWidth > 520 && s > 34) { s -= 2; r.style.setProperty('--ns', s+'px'); } }
 let ts = 27, qs = 34, bs = 50;
 const over = () => box.scrollHeight > box.clientHeight + 1;
 while (over() && ts > 20) { ts -= 1; qs -= 1; if (bs > 40) bs -= 1;
   r.style.setProperty('--ts', ts+'px'); r.style.setProperty('--qs', qs+'px'); r.style.setProperty('--bs', bs+'px'); }
 return over();
}
