// Online copy of one table. A table is opened by its secret key only (TABLE_IDS), so strangers cannot fill the store.
import { createHash } from 'node:crypto';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';

const KEYS = new Set((process.env.TABLE_IDS || '').split(/[\s,]+/).filter(Boolean));
const send = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const pathOf = req => { const k = req.headers.get('x-table') || ''; return KEYS.has(k) ? createHash('sha256').update(k).digest('hex').slice(0, 32) : null };
const load = async path => {
  const r = await get(path + '.json', { access: 'private', useCache: false });
  return r ? { ...JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag } : { rev: 0 };
};
const view = ({ rev, at, data }) => ({ rev, at, data });
const opts = { access: 'private', contentType: 'application/json' };

export async function GET(req) {
  const path = pathOf(req);
  if (!path) return send(404, { error: 'unknown table' });
  try { return send(200, view(await load(path))) } catch (e) { console.error(e); return send(503, { error: 'storage' }) }
}

export async function PUT(req) {
  const path = pathOf(req);
  if (!path) return send(404, { error: 'unknown table' });
  let b;
  try { const t = await req.text(); if (t.length > 2e6) return send(413, { error: 'too big' }); b = JSON.parse(t) } catch { return send(400, { error: 'bad json' }) }
  if (!Array.isArray(b?.data?.surahs) || !Number.isInteger(b.base)) return send(400, { error: 'bad table' });
  try {
    const cur = await load(path);
    if (cur.rev !== b.base) return send(409, view(cur));
    const at = new Date().toISOString();
    // the last version of each day, and any version someone chose to replace, stay for 30 days
    if (cur.rev && (b.keep || cur.at.slice(0, 10) !== at.slice(0, 10)))
      await put(`${path}/${cur.at.slice(0, 10)}-${cur.rev}.json`, JSON.stringify(view(cur)), { ...opts, allowOverwrite: true, ttlDays: 30 });
    try {
      await put(path + '.json', JSON.stringify({ rev: cur.rev + 1, at, data: b.data }), { ...opts, ...(cur.rev ? { allowOverwrite: true, ifMatch: cur.etag } : {}) });
    } catch (e) { // another device wrote in between
      const now = await load(path);
      if (e instanceof BlobPreconditionFailedError || now.rev !== cur.rev) return send(409, view(now));
      throw e;
    }
    return send(200, { rev: cur.rev + 1, at });
  } catch (e) { console.error(e); return send(503, { error: 'storage' }) }
}
