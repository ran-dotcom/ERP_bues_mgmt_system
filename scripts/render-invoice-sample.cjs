// Fills templates/invoice_template.html with sample invoice data (evaluates the {{ }} n8n expressions
// against a fake $json/$now), for the README screenshot. Usage: node render-invoice-sample.cjs <template> <out.html>
const fs = require('fs');
let t = fs.readFileSync(process.argv[2], 'utf8').replace(/<!--[\s\S]*?-->\s*/, '');
const $json = { fields: { InvoiceNumber: 'INV-0003', CustomerId: 'CUST-0001', Amount: 2000, VatAmount: 360, Total: 2360, InvoiceDate: '2026-12-01', DocType: 'חשבונית מס' } };
const $now = { toFormat: () => '01/12/2026 16:05', toISO: () => '2026-12-01T16:05:00' };
t = t.replace(/\{\{([\s\S]*?)\}\}/g, (_, e) => { try { return eval(e); } catch (err) { return '[' + err.message + ']'; } });
fs.writeFileSync(process.argv[3], t);
console.log((t.match(/\[[^\]]*is not|\[[^\]]*undefined/g) || []).length, 'errors');
