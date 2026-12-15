'use strict';

// Kunci unik panggilan menurut CUCM = ClusterId + CMId + CallId, tapi semua record satu panggilan berbagi Global Call ID yang sama
// (leg berbeda, transfer, konferensi). Dedup lewat globalCallId membuang record sah. pkid unik per baris CDR, jadi dedup pindah ke pkid.
// Gagal bila sudah ada pkid ganda di cdr_raw (index unik tidak bisa dibuat); bersihkan duplikatnya dulu.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const sql = (q) => queryInterface.sequelize.query(q, { transaction });

      const [constraints] = await sql(`SELECT conname FROM pg_constraint WHERE conrelid = 'cdr_raw'::regclass AND contype = 'u'
        AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'cdr_raw'::regclass AND attname = 'globalCallId')]`);
      for (const { conname } of constraints) await sql(`ALTER TABLE cdr_raw DROP CONSTRAINT "${conname}"`);
      const [indexes] = await sql(`SELECT indexname FROM pg_indexes WHERE tablename = 'cdr_raw'
        AND indexdef LIKE 'CREATE UNIQUE INDEX%' AND indexdef LIKE '%("globalCallId")'`);
      for (const { indexname } of indexes) await sql(`DROP INDEX "${indexname}"`);

      await sql('CREATE INDEX cdr_raw_global_call_id ON cdr_raw ("globalCallId")');
      await sql('DROP INDEX IF EXISTS cdr_raw_pkid');
      await sql('CREATE UNIQUE INDEX cdr_raw_pkid ON cdr_raw (pkid)');
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const sql = (q) => queryInterface.sequelize.query(q, { transaction });
      await sql('DROP INDEX IF EXISTS cdr_raw_pkid');
      await sql('CREATE INDEX cdr_raw_pkid ON cdr_raw (pkid)');
      await sql('DROP INDEX IF EXISTS cdr_raw_global_call_id');
      await sql('CREATE UNIQUE INDEX cdr_raw_global_call_id ON cdr_raw ("globalCallId")');
    });
  }
};
