'use strict';
// 4. Конструктор textarea: храним только данные, создаём DOM без HTML-вставок.
const textareas=document.getElementById('textarea-list');
let configs=[];
try { const saved=JSON.parse(localStorage.getItem('sweet-textareas')||'[]'); if(Array.isArray(saved))configs=saved.filter(c=>c&&typeof c==='object').slice(0,100); } catch { /* Повреждённые данные не мешают странице. */ }
function saveTextareas() {
    try { localStorage.setItem('sweet-textareas',JSON.stringify(configs)); }
    catch { document.getElementById('storage-status').textContent='Браузер не разрешил сохранение. Поля доступны до перезагрузки.'; }
}
function renderTextarea(config) {
    const section=document.createElement('section'); section.className='textarea-editor';
    const title=document.createElement('h3'); title.textContent='Текстовая область'; section.append(title);
    const controls=document.createElement('div'); controls.className='lab-grid';
    const preview=document.createElement('textarea'); preview.className='textarea-preview'; preview.setAttribute('aria-label','Сгенерированная текстовая область');
    const fields=[['name','Имя','text'],['rows','Строки','number'],['cols','Столбцы','number'],['placeholder','Подсказка','text'],['maxlength','Максимальная длина','number'],['wrap','Перенос','select'],['readonly','Только чтение','checkbox']];
    for(const [key,label,type] of fields) {
        const wrapper=document.createElement('label'); wrapper.textContent=label+' ';
        const input=document.createElement(type==='select'?'select':'input'); input.dataset.attribute=key;
        if(type==='select')for(const value of ['soft','hard','off']) { const option=document.createElement('option'); option.value=value; option.textContent=value; input.append(option); }
        else input.type=type;
        if(type==='number') { input.min=key==='maxlength'?'0':'1'; input.max=key==='maxlength'?'100000':'200'; input.step='1'; }
        if(type==='checkbox')input.checked=Boolean(config[key]);else input.value=config[key]??'';
        input.addEventListener('input',() => {
            if(!input.checkValidity())return;
            config[key]=type==='checkbox'?input.checked:input.value; apply(); saveTextareas();
        });
        wrapper.append(input);controls.append(wrapper);
    }
    function apply() {
        preview.name=String(config.name||''); preview.rows=Math.max(1,Math.min(200,Number(config.rows)||3)); preview.cols=Math.max(1,Math.min(200,Number(config.cols)||40));
        preview.placeholder=String(config.placeholder||''); preview.maxLength=Math.max(0,Math.min(100000,Number(config.maxlength)||0));
        preview.wrap=['soft','hard','off'].includes(config.wrap)?config.wrap:'soft'; preview.readOnly=Boolean(config.readonly); preview.value=String(config.value||'');
    }
    preview.addEventListener('input',() => {config.value=preview.value;saveTextareas();});
    const remove=document.createElement('button'); remove.type='button'; remove.textContent='Удалить эту область'; remove.addEventListener('click',() => {configs=configs.filter(c=>c!==config);section.remove();saveTextareas();});
    section.append(controls,preview,remove); apply(); textareas.append(section);
}
configs.forEach(renderTextarea);
document.getElementById('add-textarea').addEventListener('change',event => {
    if(!event.target.checked)return;
    const config={name:`note_${Date.now()}`,rows:3,cols:40,placeholder:'Введите текст',maxlength:500,wrap:'soft',readonly:false,value:''};
    configs.push(config);renderTextarea(config);saveTextareas();event.target.checked=false;
});
// 7. Возраст по календарю, без деления миллисекунд на условные 365 дней.
const birthday=document.getElementById('birthday');
const now=new Date(); const localISO=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
birthday.max=localISO;
document.getElementById('birthday-form').addEventListener('submit',event => {
    event.preventDefault(); const result=document.getElementById('birthday-result');
    const parts=birthday.value.split('-').map(Number); const born=new Date(0); born.setFullYear(parts[0],parts[1]-1,parts[2]);born.setHours(0,0,0,0);
    if(!birthday.value || !Number.isFinite(born.getTime()) || born>new Date() || born.getFullYear()<1900) { result.textContent='Укажите дату от 1900 года до сегодняшнего дня.';return; }
    const today=new Date(); let age=today.getFullYear()-born.getFullYear();
    if(today.getMonth()<born.getMonth() || (today.getMonth()===born.getMonth() && today.getDate()<born.getDate()))age--;
    if(age<18) { result.textContent=`Возраст: ${age}. Для использования сайта необходимо разрешение родителей.`;alert('Для использования сайта необходимо разрешение родителей.'); }
    else result.textContent=`Возраст: ${age}. День недели даты рождения: ${born.toLocaleDateString('ru-RU',{weekday:'long'})}.`;
});
// 8. Одни и те же входные данные можно исследовать обеими реализациями.
let subscriberItems=[];
const mode=document.getElementById('inheritance-mode'), subscriberBody=document.getElementById('subscriber-rows');
function subscriberType(){return mode.value==='class'?MonthlySubscriber:ProtoMonthlySubscriber;}
function subscriberController(){const Type=subscriberType();return new Type('', '',0,0);}
const sampleSubscribers=[['А1','+375 (29) 111-22-33',30,90],['МТС','+375 (33) 222-33-44',40,80],['life:)','+375 (25) 333-44-55',40,120],['А1','+375 (44) 444-55-66',40,80]];
subscriberItems=sampleSubscribers.map(data=>new MonthlySubscriber(...data));
subscriberController().renderAll(subscriberItems,subscriberBody);
mode.addEventListener('change',() => { const Type=subscriberType();subscriberItems=subscriberItems.map(s=>new Type(s.operator,s.phone,s.calls,s.duration));subscriberController().renderAll(subscriberItems,subscriberBody);document.getElementById('subscriber-result').textContent='Реализация изменена. Можно повторить поиск.'; });
document.getElementById('subscriber-form').addEventListener('submit',event => {
    event.preventDefault();
    try {const controller=subscriberController();controller.addFromForm(event.target,subscriberItems);controller.renderAll(subscriberItems,subscriberBody);event.target.reset();document.getElementById('subscriber-status').textContent='Абонент добавлен.';document.getElementById('subscriber-result').textContent='Данные изменены. Выполните поиск повторно.';}
    catch(error){document.getElementById('subscriber-status').textContent=error.message;}
});
document.getElementById('subscriber-solve').addEventListener('click',() => subscriberController().renderResult(subscriberItems,document.getElementById('subscriber-result')));
// 10. ln(1-x) = -sum(x^k/k), k=1..n. Накапливаем степень, избегая факториалов.
function logarithmSeries(x,n) {let total=0,power=x;for(let k=1;k<=n;k++){total-=power/k;power*=x;}return total;}
let seriesChart;
const chartForm=document.getElementById('chart-form');
function buildChart() {
    const start=Number(chartForm.elements.start.value),end=Number(chartForm.elements.end.value),step=Number(chartForm.elements.step.value),n=Number(chartForm.elements.terms.value);
    const status=document.getElementById('chart-status');
    if(!chartForm.checkValidity() || ![start,end,step,n].every(Number.isFinite) || start>=end || Math.abs(start)>=1 || Math.abs(end)>=1 || step<=0 || !Number.isInteger(n) || n<1 || n>1000 || (end-start)/step>2000) {status.textContent='Нужны −1 < начало < конец < 1, положительный шаг, n от 1 до 1000 и не более 2001 точки.';return;}
    const values=[];
    for(let i=0;i<=Math.floor((end-start)/step+1e-9);i++){const x=Number((start+i*step).toFixed(10));values.push({x,series:logarithmSeries(x,n),exact:Math.log(1-x)});}
    const body=document.getElementById('series-rows'); body.replaceChildren();
    for(const point of values){const row=document.createElement('tr');for(const value of [point.x.toFixed(4),point.series.toFixed(8),n,point.exact.toFixed(8),Math.abs(point.series-point.exact).toExponential(3)]){const td=document.createElement('td');td.textContent=value;row.append(td);}body.append(row);}
    if(typeof Chart==='undefined'){status.textContent='Chart.js не загружен. Числовые результаты доступны в таблице.';return;}
    seriesChart?.destroy();
    const annotations={id:'seriesAnnotations',afterDraw(chart){const {ctx,scales:{x,y},chartArea}=chart;ctx.save();ctx.strokeStyle='#88705b';ctx.lineWidth=1;ctx.setLineDash([4,4]);for(const [a,b,c,d] of [[x.getPixelForValue(0),chartArea.top,x.getPixelForValue(0),chartArea.bottom],[chartArea.left,y.getPixelForValue(0),chartArea.right,y.getPixelForValue(0)]]){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();}ctx.setLineDash([]);ctx.fillStyle='#483121';ctx.font='12px sans-serif';ctx.fillText(`n = ${n}; |x| < 1`,chartArea.left+12,chartArea.top+20);ctx.restore();}};
    seriesChart=new Chart(document.getElementById('series-chart'),{type:'line',data:{datasets:[{label:`Ряд, n=${n}`,data:values.map(p=>({x:p.x,y:p.series})),borderColor:'#b53f69',pointRadius:2,borderWidth:3},{label:'Math.log(1 − x)',data:values.map(p=>({x:p.x,y:p.exact})),borderColor:'#167e9e',borderDash:[7,4],pointRadius:0,borderWidth:2}]},plugins:[annotations],options:{responsive:true,maintainAspectRatio:false,animation:false,scales:{x:{type:'linear',title:{display:true,text:'x'}},y:{title:{display:true,text:'F(x)'},beginAtZero:true}},plugins:{title:{display:true,text:'ln(1 − x): ряд и Math'},legend:{display:true},tooltip:{enabled:true}}}});
    status.textContent=`Построено точек: ${values.length}. Максимальная погрешность: ${Math.max(...values.map(p=>Math.abs(p.series-p.exact))).toExponential(3)}.`;
}
chartForm.addEventListener('submit',event=>{event.preventDefault();buildChart();});buildChart();
document.getElementById('chart-save').addEventListener('click',()=>{
    if(!seriesChart)return;
    // Отдельный холст сохраняет белый фон и читаемые подписи при экспорте.
    const source=seriesChart.canvas,copy=document.createElement('canvas');copy.width=source.width;copy.height=source.height;const context=copy.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,copy.width,copy.height);context.drawImage(source,0,0);
    const link=document.createElement('a');link.download='variant24-ln-chart.png';link.href=copy.toDataURL('image/png');link.click();
});
// 9. Web Speech API: запуск только по нажатию посетителя.
const speechStatus=document.getElementById('speech-status');
if(!('speechSynthesis' in window)){speechStatus.textContent='Этот браузер не поддерживает синтез речи.';document.getElementById('speech-start').disabled=true;document.getElementById('speech-stop').disabled=true;}
else {
    document.getElementById('speech-start').addEventListener('click',()=>{
        const text=document.getElementById('speech-text').value.trim();if(!text){speechStatus.textContent='Введите текст.';return;}
        speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang='ru-RU';
        utterance.onstart=()=>{speechStatus.textContent='Озвучивание…';};utterance.onend=()=>{speechStatus.textContent='Озвучивание завершено.';};utterance.onerror=event=>{speechStatus.textContent=`Озвучивание недоступно: ${event.error}. Проверьте наличие голоса в системе.`;};speechSynthesis.speak(utterance);
    });
    document.getElementById('speech-stop').addEventListener('click',()=>{speechSynthesis.cancel();speechStatus.textContent='Озвучивание остановлено.';});
    window.addEventListener('pagehide',()=>speechSynthesis.cancel());
}
// 11. Положение зависит от скролла: обратная прокрутка обращает анимацию.
const scene=document.querySelector('.sweet-scroll'),sweets=[...document.querySelectorAll('.flying-sweet')];let scrollQueued=false;
function animateScroll(){
    scrollQueued=false;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const rect=scene.getBoundingClientRect(),progress=Math.max(0,Math.min(1,-rect.top/(scene.offsetHeight-480)));
    sweets.forEach((sweet,i)=>{const direction=i%2===0?1:-1;sweet.style.transform=`translate(${Math.sin(progress*Math.PI*2+i)*45}px,${(progress-.5)*(180+i*40)*direction}px) rotate(${progress*(360+i*90)*direction}deg) scale(${.75+progress*.65})`;});
}
window.addEventListener('scroll',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(animateScroll);}},{passive:true});window.addEventListener('resize',animateScroll);animateScroll();
document.getElementById('animate-sweet').addEventListener('click',()=>{
    document.querySelector('.pulse-sweet').animate(matchMedia('(prefers-reduced-motion: reduce)').matches?[{opacity:.6},{opacity:1}]:[{transform:'translateY(0) rotate(0)'},{transform:'translateY(-65px) rotate(180deg) scale(1.4)'},{transform:'translateY(0) rotate(360deg)'}],{duration:1000,easing:'ease-in-out'});
});
