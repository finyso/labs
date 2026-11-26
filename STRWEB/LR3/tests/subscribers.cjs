const assert=require('node:assert/strict');
const {Subscriber,MonthlySubscriber,ProtoSubscriber,ProtoMonthlySubscriber,winners}=require('../static/js/subscribers.js');
for(const [Base,Type] of [[Subscriber,MonthlySubscriber],[ProtoSubscriber,ProtoMonthlySubscriber]]) {
    const one=new Type('А1','+375291112233',40,80);
    const two=new Type('МТС','+375332223344',40,120);
    const three=new Type('life:)','+375253334455',40,80);
    const fewer=new Type('А1','+375294445566',20,1);
    const zero=new Type('А1','+375295556677',0,0);
    assert.ok(one instanceof Base);
    assert.equal(one.average,2);
    one.phone='80291112233';assert.equal(one.phone,'80291112233');
    one.statistics={calls:40,duration:80};assert.equal(one.average,2);
    assert.deepEqual(winners([one,two,three,fewer,zero]),[one,three]);
    assert.deepEqual(winners([zero]),[]);
    assert.deepEqual(winners([]),[]);
    for(const method of ['addFromForm','renderAll','renderResult'])assert.equal(typeof one[method],'function');
}
console.log('Обе реализации наследования: проверки пройдены.');
