'use strict';

const db = require('./models');
const { Op } = require('sequelize');
const log = require('./logger').child({ label: 'QUOTA' });

class BillingService {

  // Aturan klasifikasi ada di master data (menu Call Types), bukan di kode ini.
  // Urutan cek otomatis, tanpa input dari user: partisi, lalu "sampai N digit", lalu awalan nomor (yang lebih panjang
  // dulu, jadi "00" sebelum "0"), terakhir "Everything else". Aturan pertama yang cocok menentukan tipe.
  static RULE_RANK = { partition_contains: 1, max_digits: 2, number_prefix: 3, fallback: 4 };

  static async determineCallType(called, calledPartition = '') {
    const calledNum = String(called || '').trim();
    const dPart = String(calledPartition || '').toLowerCase();

    const rules = await db.mastercalltyperule.findAll({
      include: [{ model: db.mastercalltype, as: 'callType', attributes: ['name'] }],
      order: [['id', 'ASC']]
    });
    rules.sort((a, b) => BillingService.RULE_RANK[a.match_type] - BillingService.RULE_RANK[b.match_type]
      || String(b.value || '').length - String(a.value || '').length);

    for (const rule of rules) {
      const value = String(rule.value || '').toLowerCase();
      let matched = false;
      switch (rule.match_type) {
        case 'partition_contains': matched = !!value && dPart.includes(value); break;
        case 'number_prefix': matched = !!value && calledNum.toLowerCase().startsWith(value); break;
        case 'max_digits': matched = calledNum.length <= parseInt(value, 10); break;
        case 'fallback': matched = true; break;
      }
      if (matched) return rule.callType.name;
    }

    // API master menjaga minimal satu aturan "Everything else"; sampai sini berarti datanya diubah di luar menu
    throw new Error(`No call type rule matched number ${called}; add an "Everything else" rule in Master Data > Call Types`);
  }

  // Mapping User / Extension / Department
  static async mapUser(extension, loginUserID, deviceName) {
    try {
      // Prioritas 1: Berdasarkan Extension
      const include = [{ model: db.masterteam, as: 'team', attributes: ['department_id'] }];
      let user = await db.masterusersextension.findOne({
        where: { extension: extension },
        include
      });

      if (user) return user;

      // Prioritas 2: Berdasarkan Device Name
      if (deviceName) {
        user = await db.masterusersextension.findOne({
          where: { device_name: deviceName },
          include
        });
        if (user) return user;
      }

      // Prioritas 3: Berdasarkan UserID (UnicodeLoginUserID)
      // Note: Jika di master_users_extensions nanti ada field user_id_cucm

      return null;
    } catch (error) {
      log.error(`Error mapping user: ${error.stack || error}`);
      return null;
    }
  }

  // Apply Rating / Tarif (Prefix Matching)
  static async calculateCost(destinationNumber, duration, callType, departmentId = null) {
    try {
      if (duration <= 0) return 0;

      // Tipe yang ditandai tidak berbiaya di master call type (bawaan: Internal) tidak ditarif
      const type = await db.mastercalltype.findOne({ where: { name: callType } });
      if (type && !type.is_billable) return 0;

      // Rate departemen (per tipe panggilan) didahulukan; kalau kosong dipakai tarif prefix di bawah
      if (departmentId && type) {
        const deptRate = await db.masterdepartmentcalltype.findOne({
          where: { department_id: departmentId, call_type_id: type.id, rate_per_second: { [Op.ne]: null } }
        });
        if (deptRate) return parseFloat((duration * deptRate.rate_per_second).toFixed(4));
      }

      // Nomor tujuan tidak perlu dibuang prefix 9-nya karena di master_tariff prefix-nya sudah terdaftar dengan angka 9 (misal: 908, 900)
      let cleanedNumber = destinationNumber;

      const prefixes = this.generatePrefixes(cleanedNumber);

      // Cari prefix terpanjang yang cocok (Best Match)
      const tariffs = await db.mastertariff.findAll({
        where: {
          call_type: callType,
          prefix: { [Op.in]: prefixes }
        },
        order: [[db.sequelize.fn('length', db.sequelize.col('prefix')), 'DESC']],
        limit: 1
      });

      if (tariffs.length > 0) {
        const rate = tariffs[0].rate_per_second;
        return parseFloat((duration * rate).toFixed(4));
      }

      return 0;
    } catch (error) {
      log.error(`Error calculating cost: ${error.stack || error}`);
      return 0;
    }
  }

  // Helper untuk generate prefix dari nomor (misal: 0812 -> [0, 08, 081, 0812])
  static generatePrefixes(number) {
    const prefixes = [];
    for (let i = 1; i <= number.length; i++) {
      prefixes.push(number.substring(0, i));
    }
    return prefixes;
  }

  // PIN yang dipakai pemanggil: kode FAC (authorizationCodeValue) atau CMC (clientMatterCode). Mengembalikan department_id pemilik PIN.
  static async findPinDepartment(rowData) {
    const candidates = [rowData.authorizationCodeValue, rowData.clientMatterCode]
      .map(v => String(v || '').trim())
      .filter(Boolean);
    if (candidates.length === 0) return null;
    const pin = await db.masterdepartmentpin.findOne({ where: { pin: { [Op.in]: candidates } } });
    return pin ? pin.department_id : null;
  }

  // Orchestrator: Proses satu record CDR
  static async processRecord(cdrRawId, rowData) {
    const duration = parseInt(rowData.duration || 0);

    // Step 1: Call Type
    // Memanggil determineCallType untuk mengklasifikasikan kategori panggilan (Internal, National, International, dll.)
    // dengan menggunakan nomor tujuan (finalCalledPartyNumber) dan partisinya (finalCalledPartyNumberPartition)
    // sebagai input utama sesuai perubahan signature method terbaru.
    const callType = await this.determineCallType(
      rowData.finalCalledPartyNumber,
      rowData.finalCalledPartyNumberPartition
    );

    // Step 2: Mapping User
    const user = await this.mapUser(
      rowData.callingPartyNumber,
      rowData.callingPartyUnicodeLoginUserID,
      rowData.origDeviceName
    );

    // Step 2b: Departemen dari PIN (didahulukan) atau dari team pemakai extension
    const pinDepartmentId = await this.findPinDepartment(rowData);
    const departmentId = pinDepartmentId || (user && user.team ? user.team.department_id : null);

    // Step 3: Calculate Cost
    const cost = await this.calculateCost(
      rowData.finalCalledPartyNumber,
      duration,
      callType,
      departmentId
    );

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
    const connectTime = parseInt(rowData.dateTimeConnect);
    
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
      cost: cost,
      cmc_fac_code: rowData.clientMatterCode || rowData.authCodeDescription || null,
      status: status
    };
  }
}

module.exports = BillingService;
