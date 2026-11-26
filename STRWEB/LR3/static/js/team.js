'use strict';
function validateStaffURL(value) {
    try { const url = new URL(value); return ['http:','https:'].includes(url.protocol) && /\.(php|html)$/.test(value); }
    catch { return false; }
}
function validateStaffPhone(value) {
    return /^(?:\+375\s*(?:\(\d{2}\)|\d{2})|8\s*(?:\(0\d{2}\)|0\d{2}))(?:[ -]*\d){7}$/.test(value.trim());
}
class StaffTable {
    constructor(root) {
        this.root=root; this.rows=[]; this.selected=new Set(); this.page=1; this.query=''; this.sort='name'; this.direction=1;
        this.body=root.querySelector('tbody'); this.pages=document.getElementById('staff-pages');
        document.getElementById('staff-filter').addEventListener('submit', e => { e.preventDefault(); this.query=document.getElementById('staff-query').value.trim().toLocaleLowerCase('ru'); this.page=1; this.operation(() => this.render()); });
        root.querySelectorAll('[data-sort]').forEach(button => button.addEventListener('click', () => {
            this.direction=this.sort===button.dataset.sort ? -this.direction : 1; this.sort=button.dataset.sort; this.page=1; this.operation(() => this.render());
        }));
        document.getElementById('staff-bonus').addEventListener('click', () => this.operation(() => {
            const names=this.rows.filter(row => this.selected.has(row.id)).map(row => row.name.split(/\s+/)[0]);
            document.getElementById('staff-bonus-result').textContent=names.length ? `Премировать сотрудников за добросовестную работу: ${names.join(', ')}.` : 'Сначала выберите сотрудников.';
        }));
        this.initForm(); this.load();
    }
    async operation(callback) {
        this.pending=(this.pending||0)+1;
        const loader=document.getElementById('staff-loader'); loader.hidden=false; this.root.setAttribute('aria-busy','true');
        try { await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); await callback(); }
        catch(error) { document.getElementById('staff-status').textContent=error.message; }
        finally { this.pending--; loader.hidden=this.pending===0; this.root.setAttribute('aria-busy',String(this.pending>0)); }
    }
    async load() {
        await this.operation(async () => {
            const response=await fetch(this.root.dataset.url);
            if (!response.ok) throw new Error('Не удалось загрузить сотрудников. Обновите страницу.');
            this.rows=(await response.json()).contacts; this.render();
        });
    }
    render() {
        const filtered=this.rows.filter(row => Object.values(row).join(' ').toLocaleLowerCase('ru').includes(this.query));
        filtered.sort((a,b) => String(a[this.sort]).localeCompare(String(b[this.sort]),'ru',{numeric:true})*this.direction);
        const count=Math.max(1,Math.ceil(filtered.length/3)); this.page=Math.min(this.page,count);
        this.body.replaceChildren();
        for (const row of filtered.slice((this.page-1)*3,this.page*3)) {
            const tr=document.createElement('tr'); tr.dataset.id=row.id; tr.tabIndex=0; tr.setAttribute('aria-label',`Подробнее: ${row.name}`);
            const td=document.createElement('td'), checkbox=document.createElement('input'); checkbox.type='checkbox'; checkbox.checked=this.selected.has(row.id); checkbox.setAttribute('aria-label',`Премировать: ${row.name}`);
            checkbox.addEventListener('click',e => e.stopPropagation()); checkbox.addEventListener('change',() => checkbox.checked ? this.selected.add(row.id) : this.selected.delete(row.id)); td.append(checkbox); tr.append(td);
            for (const key of ['name','photo','responsibilities','phone','email','website']) {
                const cell=document.createElement('td');
                if (key==='photo') { const img=document.createElement('img'); img.src=row.photo; img.alt=row.name; img.className='staff-photo'; cell.append(img); }
                else cell.textContent=row[key];
                tr.append(cell);
            }
            const detail=() => {
                const block=document.getElementById('staff-detail'); block.replaceChildren();
                const title=document.createElement('h2'); title.textContent=row.name; block.append(title);
                const img=document.createElement('img'); img.src=row.photo; img.alt=row.name; img.className='staff-photo'; block.append(img);
                for (const key of ['responsibilities','phone','email','website']) { const p=document.createElement('p'); p.textContent=row[key]; block.append(p); }
            };
            tr.addEventListener('click',detail); tr.addEventListener('keydown',e => { if(e.target===tr && (e.key==='Enter'||e.key===' ')) { e.preventDefault(); detail(); } }); this.body.append(tr);
        }
        if (!filtered.length) { const tr=this.body.insertRow(); const td=tr.insertCell(); td.colSpan=7; td.textContent='Сотрудники не найдены.'; }
        this.pages.replaceChildren();
        for(let i=1;i<=count;i++) { const button=document.createElement('button'); button.type='button'; button.textContent=i; button.setAttribute('aria-label',`Страница ${i}`); if(i===this.page)button.setAttribute('aria-current','page'); button.addEventListener('click',() => this.operation(() => { this.page=i; this.render(); })); this.pages.append(button); }
        this.root.querySelectorAll('[data-sort]').forEach(button => { const active=button.dataset.sort===this.sort; button.parentElement.setAttribute('aria-sort',active ? (this.direction===1?'ascending':'descending'):'none'); button.textContent=button.textContent.replace(/ [↕↑↓]$/,'')+' '+(active?(this.direction===1?'↑':'↓'):'↕'); });
        document.getElementById('staff-status').textContent=`Найдено: ${filtered.length}. Страница ${this.page} из ${count}. Выбрано для премии: ${this.selected.size}.`;
    }
    initForm() {
        const form=document.getElementById('staff-add'); if(!form)return;
        document.getElementById('staff-add-toggle').addEventListener('click',e => { form.hidden=!form.hidden; e.currentTarget.setAttribute('aria-expanded',String(!form.hidden)); });
        const check=() => {
            const phone=form.elements.phone, url=form.elements.website;
            const phoneOK=validateStaffPhone(phone.value), urlOK=validateStaffURL(url.value);
            for(const [input,valid] of [[phone,phoneOK],[url,urlOK]]) { input.classList.toggle('field-invalid',Boolean(input.value)&&!valid); input.setAttribute('aria-invalid',String(Boolean(input.value)&&!valid)); }
            const file=form.elements.photo.files[0];
            const fileOK=file && file.size<=5*1024*1024 && ['image/jpeg','image/png','image/webp'].includes(file.type);
            document.getElementById('staff-validation').textContent=`Телефон: ${phoneOK?'верный':'нужен формат +375 (29) 111-22-33 или 8 (029) 1112233'}. URL: ${urlOK?'верный':'нужен http(s):// и окончание .php или .html'}.${file&&!fileOK?' Фото: нужен JPEG, PNG или WebP до 5 МБ.':''}`;
            document.getElementById('staff-submit').disabled=!(phoneOK&&urlOK&&fileOK&&form.checkValidity()&&form.elements.name.value.trim()&&form.elements.responsibilities.value.trim());
        };
        form.addEventListener('input',check); form.addEventListener('change',check);
        form.addEventListener('submit',e => { e.preventDefault(); check(); if(document.getElementById('staff-submit').disabled)return;
            document.getElementById('staff-submit').disabled=true;
            this.operation(async () => {
                try {
                    const response=await fetch(this.root.dataset.url,{method:'POST',body:new FormData(form)}); const data=await response.json();
                    if(!response.ok)throw new Error(data.error||Object.values(data.errors||{}).join(' '));
                    this.rows.push(data.contact); this.query=''; document.getElementById('staff-query').value=''; this.sort='name'; this.direction=1;
                    const sorted=[...this.rows].sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true})); this.page=Math.floor(sorted.findIndex(row=>row.id===data.contact.id)/3)+1;
                    this.render(); form.reset(); form.hidden=true;
                    document.getElementById('staff-add-toggle').setAttribute('aria-expanded','false');
                    document.getElementById('staff-status').textContent+=' Сотрудник сохранён в базе данных.';
                } finally { check(); }
            });
        });
    }
}
window.staffTable=new StaffTable(document.getElementById('staff-app'));
