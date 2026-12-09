export const roundMoney = n => Math.round(n * 100) / 100;
// Prices are calculated from database products, never from prices sent by a client.
export function snapshotItem(product, quantity, design) {
    const scale = design ? design.weight * 1000 / product.weight : 1;
    return { product: product._id, name: product.name, quantity, price: roundMoney(product.price * scale), cost: roundMoney(product.cost * scale) };
}
export function orderTotals(items) { return { total: roundMoney(items.reduce((sum, item) => sum + item.price * item.quantity, 0)), cost: roundMoney(items.reduce((sum, item) => sum + item.cost * item.quantity, 0)) }; }
export function financeSummary(orders) {
    const active = orders.filter(order => order.status !== 'cancelled');
    const paid = active.filter(order => order.paid);
    return { orders: active.length, revenue: roundMoney(paid.reduce((s, o) => s + o.total, 0)), cost: roundMoney(paid.reduce((s, o) => s + o.cost, 0)), profit: roundMoney(paid.reduce((s, o) => s + o.total - o.cost, 0)), receivable: roundMoney(active.filter(o => !o.paid).reduce((s, o) => s + o.total, 0)) };
}
