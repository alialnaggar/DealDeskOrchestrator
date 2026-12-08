/* The only place that talks to the backend. The access token comes from the link (after the #), is kept
   for this browser tab only (sessionStorage) and is removed from the address bar at once. */

let token = '';

export function initToken() {
  const found = /(?:^|[#&])access=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (found) {
    token = found[1];
    try { sessionStorage.setItem('dd-token', token); } catch (e) { /* storage may be blocked: the token then lives in memory */ }
    history.replaceState(null, '', location.pathname + '#queue');
  } else {
    try { token = sessionStorage.getItem('dd-token') || ''; } catch (e) { token = ''; }
  }
}

/* kind: unauthorised | down | not_found | not_ready | invalid | storage | other */
export class ApiError extends Error {
  constructor(kind, status, detail) {
    super(kind);
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

const KIND = {401: 'unauthorised', 404: 'not_found', 409: 'not_ready', 413: 'invalid', 422: 'invalid', 400: 'invalid', 503: 'storage'};

export async function api(path, {method = 'GET', body, key} = {}) {
  if (!token) throw new ApiError('unauthorised', 401, 'No access token');
  const headers = {Authorization: 'Bearer ' + token};
  if (key) headers['Idempotency-Key'] = key;
  let data;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    data = JSON.stringify(body);
  }
  let reply;
  try {
    reply = await fetch(path, {method, headers, body: data, cache: 'no-store', credentials: 'omit'});
  } catch (e) {
    throw new ApiError('down', 0, 'The backend did not answer');
  }
  let json = null;
  try { json = await reply.json(); } catch (e) { json = null; }
  if (!reply.ok) throw new ApiError(KIND[reply.status] || 'other', reply.status, json && json.detail);
  return json;
}

export const hasToken = () => !!token;

/* Excel: the template comes down as a file; a workbook goes up as its raw bytes. Nothing is read in the browser. */
export async function downloadTemplate() {
  if (!token) throw new ApiError('unauthorised', 401, 'No access token');
  let reply;
  try { reply = await fetch('/demo/deal-template', {headers: {Authorization: 'Bearer ' + token}, cache: 'no-store', credentials: 'omit'}); }
  catch (e) { throw new ApiError('down', 0, 'The backend did not answer'); }
  if (!reply.ok) {
    let json = null;
    try { json = await reply.json(); } catch (e) { json = null; }
    throw new ApiError(KIND[reply.status] || 'other', reply.status, json && json.detail);
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await reply.blob());
  link.download = 'deal-template.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function uploadWorkbook(file) {
  if (!token) throw new ApiError('unauthorised', 401, 'No access token');
  let reply;
  try {
    reply = await fetch('/demo/deal-workbook?name=' + encodeURIComponent(file.name), {method: 'POST', body: file, cache: 'no-store', credentials: 'omit',
      headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/octet-stream'}});
  } catch (e) { throw new ApiError('down', 0, 'The backend did not answer'); }
  let json = null;
  try { json = await reply.json(); } catch (e) { json = null; }
  if (!reply.ok) throw new ApiError(KIND[reply.status] || 'other', reply.status, json && json.detail);
  return json;
}
