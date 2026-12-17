const { Op } = require('sequelize');
const { User } = require('../models');
const { logAudit } = require('../services/departmentEvents');

const fail = (status, message) => Object.assign(new Error(message), { status });
const sendError = (res, error) => res.status(error.status || 500).json({ message: error.message });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Akun login aplikasi (tabel users), bukan ekstensi telepon. Password di-hash (bcrypt) oleh hook model User.
exports.getAccounts = async (req, res) => {
  try {
    res.json(await User.findAll({ attributes: ['id', 'username', 'email', 'createdAt'], order: [['createdAt', 'ASC'], ['id', 'ASC']] }));
  } catch (error) {
    sendError(res, error);
  }
};

// Password boleh kosong hanya saat edit (berarti tidak diganti)
const parseAccount = async (body, id) => {
  const username = String(body.username || '').trim();
  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!username) throw fail(400, 'Username is required');
  if (username.length > 100) throw fail(400, 'Username is too long (max 100)');
  if (!EMAIL_RE.test(email)) throw fail(400, 'Email is not a valid email address');
  if ((!id || password) && password.length < 8) throw fail(400, 'Password must be at least 8 characters');
  const other = id ? { id: { [Op.ne]: id } } : {};
  if (await User.findOne({ where: { username, ...other } })) throw fail(409, 'Username already exists');
  if (await User.findOne({ where: { email, ...other } })) throw fail(409, 'Email already exists');
  return { username, email, password };
};

exports.createAccount = async (req, res) => {
  try {
    const user = await User.create(await parseAccount(req.body));
    await logAudit('account', `Account "${user.username}" (${user.email}) created`, req.user?.username);
    res.status(201).json({ id: user.id, username: user.username, email: user.email });
  } catch (error) {
    sendError(res, error);
  }
};

exports.updateAccount = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) throw fail(404, 'Account not found');
    const { username, email, password } = await parseAccount(req.body, user.id);
    const changes = [
      user.username !== username && `username "${user.username}" to "${username}"`,
      user.email !== email && `email ${user.email} to ${email}`,
      password && 'password changed'
    ].filter(Boolean);
    const oldName = user.username;
    await user.update(password ? { username, email, password } : { username, email });
    if (changes.length) await logAudit('account', `Account "${oldName}": ${changes.join('; ')}`, req.user?.username);
    res.json({ id: user.id, username: user.username, email: user.email });
  } catch (error) {
    sendError(res, error);
  }
};

exports.deleteAccount = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) throw fail(404, 'Account not found');
    if (user.id === req.user.id) throw fail(400, 'You cannot delete the account you are signed in with');
    await user.destroy();
    await logAudit('account', `Account "${user.username}" deleted`, req.user?.username);
    res.json({ message: 'Account deleted' });
  } catch (error) {
    sendError(res, error);
  }
};
