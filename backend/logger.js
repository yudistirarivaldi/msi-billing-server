require('dotenv').config();
const path = require('path');
const winston = require('winston');

const { combine, timestamp, printf, colorize, errors } = winston.format;

const line = printf(({ timestamp, level, label, message, stack }) =>
  `${timestamp} ${level} [${label || 'APP'}] ${stack || message}`
);

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(errors({ stack: true }), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' })),
  transports: [
    new winston.transports.Console({ format: combine(colorize(), line) }),
    new winston.transports.File({
      filename: path.join(__dirname, 'logs', 'error.log'),
      level: 'error',
      format: line
    }),
    new winston.transports.File({
      filename: path.join(__dirname, 'logs', 'combined.log'),
      format: line
    })
  ]
});

// Pakai logger.child({ label: 'DB' }) per modul agar tiap baris berlabel.
module.exports = logger;
