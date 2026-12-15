'use strict';

require('dotenv').config();
const nodemailer = require('nodemailer');
const log = require('../logger').child({ label: 'MAIL' });

// SMTP_USER dan SMTP_PASS boleh kosong untuk relay internal tanpa login.
const isConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);

// Mengembalikan true hanya bila email benar-benar terkirim.
async function sendMail({ to, subject, text }) {
  if (!isConfigured()) {
    log.warn('SMTP_HOST/SMTP_FROM not set, email not sent');
    return false;
  }
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
    });
    await transport.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
    return true;
  } catch (error) {
    log.error(`Failed to send email to ${to}: ${error.message}`);
    return false;
  }
}

module.exports = { sendMail, isConfigured };
