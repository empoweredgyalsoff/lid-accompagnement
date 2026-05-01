const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const fs      = require('fs');
const path    = require('path');
const crypto  = require('crypto');

const app    = express();
const PORT   = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || 'lid_secret_key_change_in_production';
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'base-de-donnees.json');

app.use(express.json());

// Protège le dossier admin-docs : admin seulement
app.use('/admin-docs', function (req, res, next) {
  const header = req.headers.authorization || '';
  const token  = (header.startsWith('Bearer ') ? header.slice(7) : '') || req.query.token || '';
  if (!token) return res.status(401).json({ error: 'Non authentifié' });
  try {
    const payload   = jwt.verify(token, SECRET);
    const adminName = (process.env.ADMIN_USERNAME || '').toLowerCase();
    if (!adminName || payload.username.toLowerCase() !== adminName)
      return res.status(403).json({ error: 'Accès réservé à l\'administrateur' });
    next();
  } catch {
    res.status(401).json({ error: 'Session expirée' });
  }
});
app.use('/admin-docs', express.static(path.join(__dirname, 'admin-docs')));

app.use(express.static(__dirname));

// ── Connexion base de données ────────────────────────────────────────────────
// MongoDB si MONGODB_URI est défini (production sur Render)
// Fichier JSON sinon (développement local)

let mongoDB = null;

async function initDB() {
  if (process.env.MONGODB_URI) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    mongoDB = client.db('lid');
    // Index unique sur le username (insensible à la casse)
    await mongoDB.collection('users').createIndex(
      { username: 1 },
      { unique: true, collation: { locale: 'en', strength: 2 } }
    );
    console.log('✓ MongoDB Atlas connecté');
  } else {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], progress: {} }, null, 2));
    }
    console.log('✓ Base de données locale (JSON)');
  }
}

// ── Helpers fichier JSON (local) ─────────────────────────────────────────────

function readFileDB() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return { users: [], progress: {} }; }
}

function writeFileDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ── Couche d'abstraction (JSON ↔ MongoDB) ────────────────────────────────────

async function findUser(username) {
  if (mongoDB) {
    return mongoDB.collection('users').findOne(
      { username: username.trim() },
      { collation: { locale: 'en', strength: 2 } }
    );
  }
  return readFileDB().users.find(
    u => u.username.toLowerCase() === username.trim().toLowerCase()
  ) || null;
}

async function createUser(user) {
  if (mongoDB) {
    await mongoDB.collection('users').insertOne(user);
  } else {
    const db = readFileDB();
    db.users.push(user);
    writeFileDB(db);
  }
}

async function updateUser(username, update) {
  if (mongoDB) {
    await mongoDB.collection('users').updateOne(
      { username: username.trim() },
      { $set: update },
      { collation: { locale: 'en', strength: 2 } }
    );
  } else {
    const db = readFileDB();
    const user = db.users.find(
      u => u.username.toLowerCase() === username.trim().toLowerCase()
    );
    if (user) { Object.assign(user, update); writeFileDB(db); }
  }
}

async function getProgress(userId, page) {
  if (mongoDB) {
    const doc = await mongoDB.collection('progress').findOne({ userId, page });
    return doc ? doc.data : null;
  }
  return (readFileDB().progress[userId] || {})[page] || null;
}

async function saveProgress(userId, page, data) {
  const entry = { ...data, updatedAt: new Date().toISOString() };
  if (mongoDB) {
    await mongoDB.collection('progress').updateOne(
      { userId, page },
      { $set: { userId, page, data: entry } },
      { upsert: true }
    );
  } else {
    const db = readFileDB();
    if (!db.progress[userId]) db.progress[userId] = {};
    db.progress[userId][page] = entry;
    writeFileDB(db);
  }
}

async function getAllProgress(userId) {
  if (mongoDB) {
    const docs = await mongoDB.collection('progress').find({ userId }).toArray();
    const result = {};
    docs.forEach(d => { result[d.page] = d.data; });
    return result;
  }
  return readFileDB().progress[userId] || {};
}

// ── Middleware auth ──────────────────────────────────────────────────────────

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Non authentifié' });
  try {
    req.user = jwt.verify(token, SECRET);
    // isAdmin déterminé par la variable d'environnement ADMIN_USERNAME
    const adminName = (process.env.ADMIN_USERNAME || '').toLowerCase();
    req.user.isAdmin = adminName && req.user.username.toLowerCase() === adminName;
    next();
  } catch {
    res.status(401).json({ error: 'Session expirée' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: 'Accès réservé à l\'administrateur' });
  next();
}

// ── Inscription ──────────────────────────────────────────────────────────────

app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username?.trim() || !password)
      return res.status(400).json({ error: 'Identifiant et mot de passe requis' });
    if (password.length < 6)
      return res.status(400).json({ error: 'Mot de passe trop court (6 caractères minimum)' });
    if (await findUser(username.trim()))
      return res.status(400).json({ error: 'Cet identifiant est déjà utilisé' });

    const user = {
      id:        crypto.randomUUID(),
      username:  username.trim(),
      password:  await bcrypt.hash(password, 12),
      createdAt: new Date().toISOString()
    };
    await createUser(user);
    const token = jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: '30d' });
    res.json({ token, username: user.username });
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ── Connexion ────────────────────────────────────────────────────────────────

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password)
      return res.status(400).json({ error: 'Identifiant et mot de passe requis' });

    const user = await findUser(username.trim());
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ error: 'Identifiants incorrects' });

    const adminName = (process.env.ADMIN_USERNAME || '').toLowerCase();
    const isAdmin   = adminName && user.username.toLowerCase() === adminName;
    const token = jwt.sign({ id: user.id, username: user.username, isAdmin }, SECRET, { expiresIn: '30d' });
    res.json({ token, username: user.username, isAdmin });
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ── Mot de passe oublié ──────────────────────────────────────────────────────

app.post('/api/forgot-password', async (req, res) => {
  try {
    const { username } = req.body || {};
    if (!username) return res.status(400).json({ error: 'Identifiant requis' });

    const user = await findUser(username.trim());
    if (!user) return res.status(404).json({ error: 'Aucun compte trouvé avec cet identifiant' });

    const resetToken = crypto.randomBytes(4).toString('hex').toUpperCase();
    await updateUser(username.trim(), {
      resetToken,
      resetExpiry: new Date(Date.now() + 2 * 3600 * 1000).toISOString()
    });
    res.json({ resetToken, message: 'Code généré — valable 2 heures' });
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ── Réinitialisation du mot de passe ─────────────────────────────────────────

app.post('/api/reset-password', async (req, res) => {
  try {
    const { username, resetToken, newPassword } = req.body || {};
    if (!username || !resetToken || !newPassword)
      return res.status(400).json({ error: 'Tous les champs sont requis' });
    if (newPassword.length < 6)
      return res.status(400).json({ error: 'Mot de passe trop court (6 caractères minimum)' });

    const user = await findUser(username.trim());
    if (!user || !user.resetToken)
      return res.status(400).json({ error: 'Code invalide ou aucune demande en cours' });
    if (user.resetToken !== resetToken.trim().toUpperCase())
      return res.status(400).json({ error: 'Code incorrect' });
    if (new Date() > new Date(user.resetExpiry))
      return res.status(400).json({ error: 'Code expiré — génère un nouveau code' });

    await updateUser(username.trim(), {
      password:    await bcrypt.hash(newPassword, 12),
      resetToken:  null,
      resetExpiry: null
    });
    res.json({ message: 'Mot de passe mis à jour avec succès' });
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ── Profil utilisateur courant ────────────────────────────────────────────────

app.get('/api/me', requireAuth, (req, res) => {
  res.json({ username: req.user.username, isAdmin: req.user.isAdmin || false });
});

// ── Routes admin ──────────────────────────────────────────────────────────────

app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    let users;
    if (mongoDB) {
      users = await mongoDB.collection('users').find({}, { projection: { password: 0, resetToken: 0, resetExpiry: 0 } }).toArray();
    } else {
      users = readFileDB().users.map(({ password, resetToken, resetExpiry, ...u }) => u);
    }
    const result = [];
    for (const u of users) {
      result.push({ ...u, progress: await getAllProgress(u.id) });
    }
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (mongoDB) {
      await mongoDB.collection('users').deleteOne({ id });
      await mongoDB.collection('progress').deleteMany({ userId: id });
    } else {
      const db = readFileDB();
      db.users = db.users.filter(u => u.id !== id);
      delete db.progress[id];
      writeFileDB(db);
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ── Progression ───────────────────────────────────────────────────────────────

app.get('/api/progress', requireAuth, async (req, res) => {
  try { res.json(await getAllProgress(req.user.id)); }
  catch { res.status(500).json({ error: 'Erreur serveur' }); }
});

app.get('/api/progress/:page', requireAuth, async (req, res) => {
  try { res.json(await getProgress(req.user.id, req.params.page)); }
  catch { res.status(500).json({ error: 'Erreur serveur' }); }
});

app.post('/api/progress/:page', requireAuth, async (req, res) => {
  try { await saveProgress(req.user.id, req.params.page, req.body); res.json({ ok: true }); }
  catch { res.status(500).json({ error: 'Erreur serveur' }); }
});

// ── Lecture document admin (DOCX → HTML) ─────────────────────────────────────

app.get('/api/admin/docs/:filename', requireAuth, requireAdmin, async (req, res) => {
  try {
    const allowed = /^[a-zA-Z0-9_\-]+\.docx$/.test(req.params.filename);
    if (!allowed) return res.status(400).json({ error: 'Nom de fichier invalide' });
    const filePath = path.join(__dirname, 'admin-docs', req.params.filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Fichier introuvable' });
    const mammoth = require('mammoth');
    const result  = await mammoth.convertToHtml({ path: filePath });
    res.json({ html: result.value });
  } catch {
    res.status(500).json({ error: 'Erreur de conversion' });
  }
});

// ── Démarrage ─────────────────────────────────────────────────────────────────

initDB().then(() => {
  app.listen(PORT, () => {
    console.log('\n✓ LID Backend démarré → http://localhost:' + PORT + '\n');
  });
}).catch(e => {
  console.error('Erreur démarrage :', e.message);
  process.exit(1);
});
