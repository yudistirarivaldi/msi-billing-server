const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const reportRoutes = require('./routes/reportRoutes');
const authRoutes = require('./routes/authRoutes');
const { authMiddleware } = require('./middleware/authMiddleware');
const db = require('./models');
const cronService = require('./cronService');
const log = require('./logger').child({ label: 'APP' });

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174').split(',').map(o => o.trim()),
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

const masterDataRoutes = require('./routes/masterDataRoutes');
const quotaRoutes = require('./routes/quotaRoutes');

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/reports', authMiddleware, reportRoutes);
app.use('/api/master', authMiddleware, masterDataRoutes);
app.use('/api/quota', authMiddleware, quotaRoutes);

// Health Check
app.get('/', (req, res) => res.json({ message: 'Billing System API is running' }));

// Sinkronisasi DB dan Jalankan Server
const { host, port, database } = db.sequelize.config;
if (!process.env.JWT_SECRET) log.warn('JWT_SECRET not set, using the default secret. Set it before exposing the API.');
log.info(`Connecting to database ${database} at ${host}:${port}`);

db.sequelize.authenticate()
    .then(() => {
        log.info('Database connected successfully');
        app.listen(PORT, () => {
            log.info(`Server is running on port ${PORT} (NODE_ENV=${process.env.NODE_ENV || 'development'})`);
            log.info(`CUCM AXL: ${process.env.CUCM_URL ? 'configured' : 'CUCM_URL not set, Block/Unblock disabled'}`);

            // Start the cron service
            cronService.start();
        });
    })
    .catch(err => {
        log.error(`Unable to connect to the database ${database} at ${host}:${port}: ${err.name} ${err.parent?.code || err.message}`);
        process.exit(1);
    });
