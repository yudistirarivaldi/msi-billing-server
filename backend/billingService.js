'use strict';

const db = require('./models');
const { Op } = require('sequelize');
const log = require('./logger').child({ label: 'QUOTA' });

class BillingService {

  // Tipe panggilan ditentukan authorizationLevel CDR lewat aturan di master data (menu Call Types).
  // Level yang tidak punya aturan (kosong atau belum didaftarkan) dihitung Internal, tipe bawaan yang tidak ditagih.
  static async determineCallType(authorizationLevel) {
    const level = String(authorizationLevel ?? '').trim();
    if (level === '') return 'Internal';

    const rules = await db.mastercalltyperule.findAll({
      include: [{ model: db.mastercalltype, as: 'callType', attributes: ['name'] }],
      order: [['id', 'ASC']]
    });
    const rule = rules.find(r => parseInt(r.value, 10) === parseInt(level, 10));
    return rule ? rule.callType.name : 'Internal';
  }

  // Mapping User (PIN, lalu device)
  static async mapUser(deviceName, pin = null) {
    try {
      const include = [{ model: db.masterteam, as: 'team', attributes: ['department_id'] }];
      let user;

      // Prioritas 1: Berdasarkan PIN (authorizationCodeValue)
      if (pin) {
        user = await db.masterusersextension.findOne({ where: { pin }, include });
        if (user) return user;
      }

      // Prioritas 2: Berdasarkan Device Name
      if (deviceName) {
        user = await db.masterusersextension.findOne({
          where: { device_name: deviceName },
          include
        });
        if (user) return user;
      }

      return null;
    } catch (error) {
      log.error(`Error mapping user: ${error.stack || error}`);
      return null;
    }
  }

  // Biaya = durasi (detik) x rate per detik tipe panggilan; rate khusus departemen (Dept Profiles) didahulukan
  static async calculateCost(duration, callType, departmentId = null) {
    try {
      if (duration <= 0) return 0;

      // Internal (dan tipe tak dikenal) berbiaya 0: rate Internal di master call type = 0
      const type = await db.mastercalltype.findOne({ where: { name: callType } });
      if (!type) return 0;

      let rate = parseFloat(type.rate_per_second);
      if (departmentId) {
        const deptRate = await db.masterdepartmentcalltype.findOne({
          where: { department_id: departmentId, call_type_id: type.id, rate_per_second: { [Op.ne]: null } }
        });
        if (deptRate) rate = parseFloat(deptRate.rate_per_second);
      }
      return parseFloat((duration * rate).toFixed(4));
    } catch (error) {
      log.error(`Error calculating cost: ${error.stack || error}`);
      return 0;
    }
  }

  // PIN = kode FAC (authorizationCodeValue). clientMatterCode tidak dipakai. Mengembalikan department_id pemilik PIN.
  static async findPinDepartment(rowData) {
    const code = String(rowData.authorizationCodeValue || '').trim();
    if (!code) return null;
    const pin = await db.masterdepartmentpin.findOne({ where: { pin: code } });
    return pin ? pin.department_id : null;
  }

  // Orchestrator: Proses satu record CDR
  static async processRecord(cdrRawId, rowData) {
    const duration = parseInt(rowData.duration || 0);

    // Step 1: Call Type
    // Kategori panggilan (Internal, Local, Mobile Phone, SLJJ, SLI) dari authorizationLevel.
    const callType = await this.determineCallType(rowData.authorizationLevel);

    // Step 2: Mapping User
    const user = await this.mapUser(
      rowData.origDeviceName,
      String(rowData.authorizationCodeValue || '').trim() || null
    );

    // Step 2b: Departemen dari PIN (didahulukan) atau dari team user
    const pinDepartmentId = await this.findPinDepartment(rowData);
    const departmentId = pinDepartmentId || (user && user.team ? user.team.department_id : null);

    // Step 3: Calculate Cost
    const cost = await this.calculateCost(duration, callType, departmentId);

    // Step 4: Determine Status
    let status = 'Normal';
    const origCause = parseInt(rowData.origCause_value);
    const destCause = parseInt(rowData.destCause_value);

    // 16 = Normal call clearing, 0 = No error (in some contexts)
    // Jika durasi <= 10 dan bukan normal clearing, anggap abnormal
    if (duration <= 10 && (origCause !== 16 && origCause !== 0 && destCause !== 16 && destCause !== 0)) {
      status = 'Abnormal';
    }

    // CUCM timestamps are in seconds
    // Panggilan tak tersambung: dateTimeConnect = 0, tapi dateTimeOrigination dan dateTimeDisconnect selalu terisi (dokumen CUCM),
    // jadi pakai itu supaya waktunya bukan waktu import.
    const connectTime = parseInt(rowData.dateTimeConnect) || parseInt(rowData.dateTimeOrigination) || parseInt(rowData.dateTimeDisconnect);
    
    // Koreksi timezone: Kurangi 7 jam (7 * 3600 detik) dari epoch.
    // Hal ini dikarenakan server Cisco CUCM mencatat waktu lokal Jakarta (WIB, UTC+7) 
    // langsung sebagai nilai UTC mentah (offset +7 jam di hardware/system clock).
    // Dengan mengurangi 7 jam, kita mendapatkan epoch UTC sesungguhnya, sehingga ketika
    // browser mengonversinya kembali ke WIB (+7), nilainya akan kembali ke waktu asli pemanggilan.
    const adjustedConnectTime = connectTime > 0 ? connectTime - (7 * 3600) : 0;
    const normalizedTime = adjustedConnectTime > 0 ? new Date(adjustedConnectTime * 1000) : new Date();

    return {
      call_id: cdrRawId,
      normalized_time: normalizedTime,
      duration: duration,
      caller_extension: rowData.callingPartyNumber || '',
      destination_number: rowData.finalCalledPartyNumber || '',
      call_type: callType,
      user_id: user ? user.id : null,
      department_id: pinDepartmentId,
      pin: String(rowData.authorizationCodeValue || '').trim() || null,
      cost: cost,
      cmc_fac_code: rowData.clientMatterCode || rowData.authCodeDescription || null,
      status: status
    };
  }
}

module.exports = BillingService;
