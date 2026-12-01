// Exports the Airtable schema of the 4 project tables and the demo products to config/.
//   AIRTABLE_TOKEN=pat... node scripts/export-airtable-config.mjs
// The token needs schema.bases:read and data.records:read on the base. It is never written to disk.
import fs from 'node:fs';
import path from 'node:path';

const token = process.env.AIRTABLE_TOKEN;
if (!token) { console.error('Set AIRTABLE_TOKEN'); process.exit(1); }
const base = process.env.AIRTABLE_BASE_ID || 'appqhE9Akky4A8xpb';
const outDir = path.resolve(process.argv[2] || 'config');
const headers = { Authorization: 'Bearer ' + token };
const KEEP = ['Invoices', 'Leads', 'Products', 'Tasks'];

const schema = await (await fetch(`https://api.airtable.com/v0/meta/bases/${base}/tables`, { headers })).json();
const tables = schema.tables.filter((t) => KEEP.includes(t.name)).map((t) => ({
  name: t.name,
  primaryField: t.fields.find((f) => f.id === t.primaryFieldId).name,
  fields: t.fields.map((f) => {
    const field = { name: f.name, type: f.type };
    if (f.options && Object.keys(f.options).length) field.options = f.options;
    if (field.options?.choices) field.options.choices = field.options.choices.map((c) => ({ name: c.name }));
    if (f.description) field.description = f.description;
    return field;
  }),
}));
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'airtable-schema.json'), JSON.stringify({ base: 'ERP mgmt project', tables }, null, 2) + '\n');

const products = await (await fetch(`https://api.airtable.com/v0/${base}/Products?pageSize=100&sort%5B0%5D%5Bfield%5D=Category`, { headers })).json();
const seed = products.records.map((r) => ({ Name: r.fields.Name, Category: r.fields.Category, Price: r.fields.Price,
  Description: r.fields.Description, InStock: !!r.fields.InStock }));
fs.writeFileSync(path.join(outDir, 'seed-products.json'), JSON.stringify(seed, null, 2) + '\n');
console.log(`schema: ${tables.map((t) => t.name).join(', ')} | products: ${seed.length}`);
