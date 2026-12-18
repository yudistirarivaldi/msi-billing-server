'use strict';

// Import lama mengurangi 7 jam dari epoch CUCM yang sebenarnya sudah UTC, jadi jam panggilan tampil 7 jam lebih awal.
// Hitung ulang normalized_time dari epoch mentah di cdr_raw (sama dengan billingService: connect, lalu origination, lalu disconnect).
// Baris tanpa epoch (dulu diisi waktu import) dibiarkan.
const epoch = `COALESCE(NULLIF(r."dateTimeConnect", 0), NULLIF(r."dateTimeOrigination", 0), NULLIF(r."dateTimeDisconnect", 0))`;

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `UPDATE calls_processed c SET normalized_time = to_timestamp(${epoch})
       FROM cdr_raw r WHERE c.call_id = r.id AND ${epoch} IS NOT NULL`
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `UPDATE calls_processed c SET normalized_time = to_timestamp(${epoch} - 7 * 3600)
       FROM cdr_raw r WHERE c.call_id = r.id AND ${epoch} IS NOT NULL`
    );
  }
};
