'use strict';
// Обе реализации имеют get/set, addFromForm, renderAll, renderResult.
// Базовый класс хранит оператора и телефон; наследник добавляет статистику звонков.
function winners(items) {
    const eligible=items.filter(item => item.calls>0);
    if(!eligible.length)return [];
    const max=Math.max(...eligible.map(item=>item.calls));
    const most=eligible.filter(item=>item.calls===max);
    const minimum=Math.min(...most.map(item=>item.average));
    return most.filter(item=>Math.abs(item.average-minimum)<1e-10);
}
function readSubscriber(form) {
    const data=Object.fromEntries(new FormData(form));
    data.operator=data.operator.trim(); data.phone=data.phone.trim(); data.calls=Number(data.calls); data.duration=Number(data.duration);
    if(!data.operator || !/^(?:\+375\s*(?:\(\d{2}\)|\d{2})|8\s*(?:\(0\d{2}\)|0\d{2}))(?:[ -]*\d){7}$/.test(data.phone))throw new Error('Укажите оператора и корректный телефон.');
    if(!Number.isInteger(data.calls)||data.calls<0||!Number.isFinite(data.duration)||data.duration<0||(data.calls===0&&data.duration!==0))throw new Error('Количество звонков — целое неотрицательное; при 0 звонков длительность равна 0.');
    return data;
}
function drawSubscribers(items,target) {
    target.replaceChildren();
    items.forEach((item,index) => {
        const row=document.createElement('tr');
        for(const value of [item.operator,item.phone,item.calls,item.duration,item.calls ? item.average.toFixed(4) : 'Нет звонков']) { const td=document.createElement('td'); td.textContent=value; row.append(td); }
        const td=document.createElement('td'), button=document.createElement('button'); button.type='button'; button.textContent='Удалить';
        button.addEventListener('click',() => { items.splice(index,1); drawSubscribers(items,target); document.getElementById('subscriber-result').textContent='Данные изменены. Выполните поиск повторно.'; }); td.append(button);row.append(td);target.append(row);
    });
}
function drawWinners(items,target) {
    const found=winners(items);
    target.textContent=found.length ? found.map(item=>`${item.operator}, ${item.phone}: ${item.calls} звонков, средняя ${item.average.toFixed(4)} мин.`).join('\n') : 'Нет абонентов с совершёнными звонками; средняя длительность не определена.';
    return found;
}
class Subscriber {
    constructor(operator,phone) { this.operator=operator; this.phone=phone; }
    get phone() { return this._phone; }
    set phone(value) { this._phone=String(value); }
    addFromForm(form,items) { const d=readSubscriber(form); const item=new Subscriber(d.operator,d.phone); items.push(item); return item; }
    renderAll(items,target) { drawSubscribers(items,target); }
    renderResult(items,target) { return drawWinners(items,target); }
}
class MonthlySubscriber extends Subscriber {
    constructor(operator,phone,calls,duration) { super(operator,phone); this.calls=calls; this.duration=duration; }
    get average() { return this.calls ? this.duration/this.calls : Infinity; }
    set statistics(value) { this.calls=value.calls; this.duration=value.duration; }
    addFromForm(form,items) { const d=readSubscriber(form); const item=new MonthlySubscriber(d.operator,d.phone,d.calls,d.duration); items.push(item); return item; }
    renderAll(items,target) { super.renderAll(items,target); }
    renderResult(items,target) { return super.renderResult(items,target); }
}
function ProtoSubscriber(operator,phone) { this.operator=operator; this.phone=phone; }
Object.defineProperty(ProtoSubscriber.prototype,'phone',{get:function(){return this._phone;},set:function(value){this._phone=String(value);}});
ProtoSubscriber.prototype.addFromForm=function(form,items){ const d=readSubscriber(form);const item=new ProtoSubscriber(d.operator,d.phone);items.push(item);return item; };
ProtoSubscriber.prototype.renderAll=function(items,target){drawSubscribers(items,target);};
ProtoSubscriber.prototype.renderResult=function(items,target){return drawWinners(items,target);};
function ProtoMonthlySubscriber(operator,phone,calls,duration){ProtoSubscriber.call(this,operator,phone);this.calls=calls;this.duration=duration;}
ProtoMonthlySubscriber.prototype=Object.create(ProtoSubscriber.prototype);
ProtoMonthlySubscriber.prototype.constructor=ProtoMonthlySubscriber;
Object.defineProperties(ProtoMonthlySubscriber.prototype,{
    average:{get:function(){return this.calls?this.duration/this.calls:Infinity;}},
    statistics:{set:function(value){this.calls=value.calls;this.duration=value.duration;}}
});
ProtoMonthlySubscriber.prototype.addFromForm=function(form,items){const d=readSubscriber(form);const item=new ProtoMonthlySubscriber(d.operator,d.phone,d.calls,d.duration);items.push(item);return item;};
ProtoMonthlySubscriber.prototype.renderAll=function(items,target){ProtoSubscriber.prototype.renderAll.call(this,items,target);};
ProtoMonthlySubscriber.prototype.renderResult=function(items,target){return ProtoSubscriber.prototype.renderResult.call(this,items,target);};
if(typeof module!=='undefined')module.exports={Subscriber,MonthlySubscriber,ProtoSubscriber,ProtoMonthlySubscriber,winners};
