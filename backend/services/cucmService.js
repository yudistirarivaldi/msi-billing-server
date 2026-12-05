const log = require('../logger').child({ label: 'CUCM' });
const axios = require('axios');
const https = require('https');

class CucmService {
  constructor() {
    // Tanpa nilai bawaan: kalau CUCM_URL kosong, tidak ada request dan kredensial tidak dikirim ke mana pun.
    this.cucmUrl = process.env.CUCM_URL;
    this.cucmUser = process.env.CUCM_USER;
    this.cucmPassword = process.env.CUCM_PASSWORD;
    this.restrictedCss = process.env.CUCM_RESTRICTED_CSS || 'Call_Everyone';
    this.unrestrictedCss = process.env.CUCM_UNRESTRICTED_CSS || 'PSTN_Incoming';

    // Disable SSL verification for self-signed certificates common in CUCM
    this.httpsAgent = new https.Agent({
      rejectUnauthorized: false
    });
  }

  isConfigured() {
    return Boolean(this.cucmUrl && this.cucmUser && this.cucmPassword);
  }

  /**
   * Applies CSS restriction to a specific device in CUCM
   * @param {string} deviceName The MAC/Name of the device (e.g. UCSFRBARROWS)
   * @returns {Promise<boolean>} True if successful
   */
  async restrictDevice(deviceName) {
    if (!deviceName) {
      log.warn('Cannot restrict, missing deviceName.');
      return false;
    }
    if (!this.isConfigured()) {
      log.warn('Cannot restrict, CUCM_URL/CUCM_USER/CUCM_PASSWORD not set.');
      return false;
    }

    const xmlBody = `
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://www.cisco.com/AXL/API/14.0">
   <soapenv:Header/>
   <soapenv:Body>
      <ns:updatePhone>
         <name>${deviceName}</name>
         <callingSearchSpaceName>${this.restrictedCss}</callingSearchSpaceName>
      </ns:updatePhone>
   </soapenv:Body>
</soapenv:Envelope>
    `.trim();

    try {
      log.info(`Sending updatePhone for device ${deviceName} with CSS ${this.restrictedCss}`);
      
      const authHeader = 'Basic ' + Buffer.from(`${this.cucmUser}:${this.cucmPassword}`).toString('base64');

      const response = await axios.post(this.cucmUrl, xmlBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          'SOAPAction': 'CUCM:DB ver=14.0 updatePhone',
          'Authorization': authHeader
        },
        httpsAgent: this.httpsAgent,
        timeout: 10000
      });

      // Basic validation of success response
      if (response.data && response.data.includes('updatePhoneResponse')) {
        log.info(`Successfully restricted device ${deviceName}`);
        return true;
      } else {
        log.warn(`Unexpected response format for ${deviceName}: ${response.data}`);
        return false;
      }
    } catch (error) {
      log.error(`Failed to update phone ${deviceName}: ${error.message}`);
      if (error.response) {
        log.error(`Response status: ${error.response.status} ${error.response.data}`);
      }
      return false;
    }
  }

  /**
   * Removes CSS restriction from a specific device in CUCM
   * @param {string} deviceName The MAC/Name of the device
   * @returns {Promise<boolean>} True if successful
   */
  async unrestrictDevice(deviceName) {
    if (!deviceName) {
      log.warn('Cannot unrestrict, missing deviceName.');
      return false;
    }
    if (!this.isConfigured()) {
      log.warn('Cannot unrestrict, CUCM_URL/CUCM_USER/CUCM_PASSWORD not set.');
      return false;
    }

    const xmlBody = `
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://www.cisco.com/AXL/API/14.0">
   <soapenv:Header/>
   <soapenv:Body>
      <ns:updatePhone>
         <name>${deviceName}</name>
         <callingSearchSpaceName>${this.unrestrictedCss}</callingSearchSpaceName>
      </ns:updatePhone>
   </soapenv:Body>
</soapenv:Envelope>
    `.trim();

    try {
      log.info(`Sending updatePhone for device ${deviceName} with CSS ${this.unrestrictedCss} (UNRESTRICT)`);
      
      const authHeader = 'Basic ' + Buffer.from(`${this.cucmUser}:${this.cucmPassword}`).toString('base64');

      const response = await axios.post(this.cucmUrl, xmlBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          'SOAPAction': 'CUCM:DB ver=14.0 updatePhone',
          'Authorization': authHeader
        },
        httpsAgent: this.httpsAgent,
        timeout: 10000
      });

      if (response.data && response.data.includes('updatePhoneResponse')) {
        log.info(`Successfully unrestricted device ${deviceName}`);
        return true;
      } else {
        log.warn(`Unexpected response format for ${deviceName}: ${response.data}`);
        return false;
      }
    } catch (error) {
      log.error(`Failed to update phone ${deviceName}: ${error.message}`);
      return false;
    }
  }
}

module.exports = new CucmService();
