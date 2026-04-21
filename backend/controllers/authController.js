import jwt from 'jsonwebtoken';
import { pool } from '../db/index.js';
import { hashPassword, comparePasswords } from '../utils/hash.js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';



dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

// Валидация email
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Упрощённая валидация пароля
function validatePassword(password) {
  const errors = [];
  if (password.length < 3) errors.push('Пароль слишком короткий (минимум 3 символа)');
  if (password.length > 128) errors.push('Пароль слишком длинный (макс. 128 символов)');
  return errors;
}

export async function register(req, res) {
  try {
    const { username, email, password } = req.body;
    if (!username || !username.trim()) return res.status(400).json({ error: 'Имя пользователя обязательно' });
    if (!email || !password) return res.status(400).json({ error: 'Email и пароль обязательны' });

    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!isValidEmail(normalizedEmail)) return res.status(400).json({ error: 'Неверный формат email' });
    if (normalizedEmail.length > 255) return res.status(400).json({ error: 'Email слишком длинный' });

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) return res.status(400).json({ error: 'Слабый пароль', details: passwordErrors });

    const exists = await pool.query('SELECT id FROM users WHERE email = $1 OR username = $2', [normalizedEmail, trimmedUsername]);
    if (exists.rows.length > 0) return res.status(409).json({ error: 'Пользователь с таким email или username уже существует' });

    const passwordHash = await hashPassword(password);

    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash, created_at) VALUES ($1, $2, $3, NOW()) RETURNING id, username, email',
      [trimmedUsername, normalizedEmail, passwordHash]
    );

    const user = result.rows[0];

    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });

    return res.status(201).json({ message: 'Регистрация успешна', token, user: { id: user.id, username: user.username, email: user.email } });

  } catch (err) {
    console.error('REGISTER ERROR:', err);
    if (err.code === '23505') return res.status(409).json({ error: 'Пользователь уже существует' });
    res.status(500).json({ error: 'Ошибка сервера' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email и пароль обязательны' });

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) return res.status(400).json({ error: 'Неверный формат email' });

    const result = await pool.query('SELECT id, username, email, password_hash FROM users WHERE email = $1', [normalizedEmail]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Неверный email или пароль' });

    const user = result.rows[0];
    const isMatch = await comparePasswords(password, user.password_hash);
    if (!isMatch) return res.status(401).json({ error: 'Неверный email или пароль' });

    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    return res.json({ token, user: { id: user.id, username: user.username, email: user.email } });

  } catch (err) {
    console.error('LOGIN ERROR:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
}

export async function me(req, res) {
  try {
    const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
    const userId = req.user.id;

    const result = await pool.query('SELECT id, username, email, avatar FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) return res.status(404).json({ error: "User not found" });

    const user = result.rows[0];
    const avatarUrl = user.avatar ? `${SERVER_URL}${user.avatar}` : null;

    return res.json({ id: user.id, username: user.username, email: user.email, avatar: avatarUrl });

  } catch (err) {
    console.error("ME ERROR:", err);
    res.status(500).json({ error: "Server error" });
  }
}

export async function updateProfile(req, res) {
  try {
    const userId = req.user.id;
    const { username, email, currentPassword, newPassword } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ error: 'Имя пользователя обязательно' });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Email обязателен' });
    }

    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ error: 'Неверный формат email' });
    }

    if (normalizedEmail.length > 255) {
      return res.status(400).json({ error: 'Email слишком длинный' });
    }

    const exists = await pool.query(
      'SELECT id FROM users WHERE (email = $1 OR username = $2) AND id <> $3',
      [normalizedEmail, trimmedUsername, userId]
    );

    if (exists.rows.length > 0) {
      return res.status(409).json({ error: 'Пользователь с таким email или username уже существует' });
    }

    let passwordHashQuery = '';
    let passwordHashValue = null;

    if (newPassword || currentPassword) {
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Для смены пароля укажите текущий и новый пароль' });
      }

      const passwordErrors = validatePassword(newPassword);
      if (passwordErrors.length > 0) {
        return res.status(400).json({ error: passwordErrors[0], details: passwordErrors });
      }

      const passwordResult = await pool.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [userId]
      );

      const currentHash = passwordResult.rows[0]?.password_hash;
      const isMatch = await comparePasswords(currentPassword, currentHash);

      if (!isMatch) {
        return res.status(401).json({ error: 'Текущий пароль неверный' });
      }

      passwordHashValue = await hashPassword(newPassword);
      passwordHashQuery = ', password_hash = $4';
    }

    const result = await pool.query(
      `UPDATE users
       SET username = $1, email = $2, updated_at = NOW()${passwordHashQuery}
       WHERE id = $3
       RETURNING id, username, email, avatar`,
      passwordHashValue
        ? [trimmedUsername, normalizedEmail, userId, passwordHashValue]
        : [trimmedUsername, normalizedEmail, userId]
    );

    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
    const avatarUrl = user.avatar ? `${SERVER_URL}${user.avatar}` : null;

    return res.json({
      message: 'Профиль обновлён',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatar: avatarUrl,
      },
    });
  } catch (err) {
    console.error('UPDATE PROFILE ERROR:', err);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
}

export async function updateAvatar(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'Файл не загружен' });

    const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
    const avatarPath = `/uploads/avatars/${req.file.filename}`;

    // Получаем текущий аватар пользователя
    const result = await pool.query('SELECT avatar FROM users WHERE id = $1', [req.user.id]);
    const oldAvatar = result.rows[0]?.avatar;

    // Удаляем старый аватар с диска, если он есть
    if (oldAvatar) {
      const oldPath = path.join(process.cwd(), oldAvatar);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    // Сохраняем новый аватар в базе
    await pool.query('UPDATE users SET avatar = $1 WHERE id = $2', [avatarPath, req.user.id]);

    // Полный URL для фронта
    const avatarUrl = `${SERVER_URL}${avatarPath}`;

    res.json({ message: 'Аватар обновлён', avatar: avatarUrl });
  } catch (err) {
    console.error('AVATAR ERROR:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
}



export const logout = (req, res) => {
  res.clearCookie('token', { httpOnly: true, secure: true, sameSite: 'strict' });
  return res.json({ message: 'Logged out' });
};
