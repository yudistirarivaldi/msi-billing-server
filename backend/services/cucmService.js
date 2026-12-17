const log = require('../logger').child({ label: 'CUCM' });
const axios = require('axios');
const https = require('https');

class CucmService {
  constructor() {
    // Tanpa nilai bawaan: kalau CUCM_URL kosong, tidak ada request dan kredensial tidak dikirim ke mana pun.
    // CUCM_URL boleh berupa host/IP saja: alamat AXL standar (https, port 8443, /axl/) dilengkapi di sini.
    const raw = (process.env.CUCM_URL || '').trim();
    this.cucmUrl = raw && (/^https?:\/\//.test(raw) ? raw : `https://${raw}:8443/axl/`);
    this.cucmUser = process.env.CUCM_USER;
    this.cucmPassword = process.env.CUCM_PASSWORD;

    // Disable SSL verification for self-signed certificates common in CUCM
    this.httpsAgent = new https.Agent({
      rejectUnauthorized: false
    });
  }

  isConfigured() {
    return Boolean(this.cucmUrl && this.cucmUser && this.cucmPassword);
  }
}

// --- Forced Authorization Code (FAC) ---
// Bentuk request mengikuti tutorial AXL FAC Cisco DevNet (CUCM 10.5); belum pernah diuji ke CUCM sungguhan.
const xmlEscape = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const xmlUnescape = (v) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const xmlTag = (xml, tag) => {
  const m = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return m ? xmlUnescape(m[1]) : null;
};

CucmService.prototype.axlRequest = async function (action, innerXml) {
  const xmlBody = `
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://www.cisco.com/AXL/API/15.0">
   <soapenv:Header/>
   <soapenv:Body>
      <ns:${action}>${innerXml}</ns:${action}>
   </soapenv:Body>
</soapenv:Envelope>
  `.trim();
  const response = await axios.post(this.cucmUrl, xmlBody, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': `CUCM:DB ver=15.0 ${action}`,
      'Authorization': 'Basic ' + Buffer.from(`${this.cucmUser}:${this.cucmPassword}`).toString('base64')
    },
    httpsAgent: this.httpsAgent,
    timeout: 10000
  });
  return String(response.data);
};

// Semua FAC di CUCM: [{ uuid, name, code, level }]. Melempar error bila request gagal.
CucmService.prototype.listFacs = async function () {
  const xml = await this.axlRequest('listFacInfo',
    '<searchCriteria><name>%</name></searchCriteria><returnedTags><name/><code/><authorizationLevel/></returnedTags>');
  return (xml.match(/<facInfo[\s>][\s\S]*?<\/facInfo>/g) || []).map((block) => {
    const level = parseInt(xmlTag(block, 'authorizationLevel'), 10);
    const uuid = block.match(/^<facInfo[^>]*\suuid="([^"]+)"/);
    return { uuid: uuid ? uuid[1] : null, name: xmlTag(block, 'name'), code: xmlTag(block, 'code'), level: Number.isInteger(level) ? level : null };
  });
};

// Mengubah level satu FAC (dikenali dari uuid hasil listFacs; CUCM menolak `code` sebagai pengenal, dan name bisa diedit sebagai deskripsi).
// true hanya bila CUCM menjawab updateFacInfoResponse.
CucmService.prototype.setFacLevel = async function (fac, level) {
  const label = `${fac.code} (${fac.name})`;
  try {
    if (!fac.uuid) throw new Error('FAC has no uuid');
    log.info(`Sending updateFacInfo for FAC ${label} level ${level}`);
    const xml = await this.axlRequest('updateFacInfo', `<uuid>${xmlEscape(fac.uuid)}</uuid><authorizationLevel>${level}</authorizationLevel>`);
    if (xml.includes('updateFacInfoResponse')) return true;
    log.warn(`Unexpected response format for FAC ${label}: ${xml}`);
    return false;
  } catch (error) {
    log.error(`Failed to update FAC ${label}: ${error.message}`);
    if (error.response) log.error(`Response status: ${error.response.status} ${error.response.data}`);
    return false;
  }
};

// Pesan error AXL (faultstring) dari jawaban CUCM, supaya admin tahu kenapa ditolak (mis. code sudah dipakai).
const axlFault = (error) => (error.response && xmlTag(String(error.response.data), 'faultstring')) || error.message;

// Membuat FAC baru, mengembalikan uuid-nya. Melempar error berisi pesan CUCM bila ditolak.
CucmService.prototype.addFac = async function ({ name, code, level }) {
  log.info(`Sending addFacInfo for FAC ${code} (${name}) level ${level}`);
  try {
    const xml = await this.axlRequest('addFacInfo',
      `<facInfo><name>${xmlEscape(name)}</name><code>${xmlEscape(code)}</code><authorizationLevel>${level}</authorizationLevel></facInfo>`);
    const uuid = xmlTag(xml, 'return');
    if (!xml.includes('addFacInfoResponse') || !uuid) throw new Error(`Unexpected response: ${xml}`);
    return uuid;
  } catch (error) {
    log.error(`Failed to add FAC ${code}: ${axlFault(error)}`);
    throw new Error(axlFault(error));
  }
};

// Menghapus FAC (dikenali dari uuid). Melempar error berisi pesan CUCM bila ditolak.
CucmService.prototype.removeFac = async function (fac) {
  log.info(`Sending removeFacInfo for FAC ${fac.code} (${fac.name})`);
  try {
    const xml = await this.axlRequest('removeFacInfo', `<uuid>${xmlEscape(fac.uuid)}</uuid>`);
    if (!xml.includes('removeFacInfoResponse')) throw new Error(`Unexpected response: ${xml}`);
  } catch (error) {
    log.error(`Failed to remove FAC ${fac.code}: ${axlFault(error)}`);
    throw new Error(axlFault(error));
  }
};

module.exports = new CucmService();
