import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("telex.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT,
    ip_address TEXT,
    join_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    balance INTEGER DEFAULT 0,
    total_earned INTEGER DEFAULT 0,
    last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_blocked INTEGER DEFAULT 0,
    block_reason TEXT,
    streak INTEGER DEFAULT 0,
    last_daily_claim DATETIME,
    completed_tasks_count INTEGER DEFAULT 0,
    game_stats TEXT DEFAULT '{}'
  );

  CREATE TABLE IF NOT EXISTS user_badges (
    user_id TEXT,
    badge_id TEXT,
    earned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, badge_id)
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    reward INTEGER,
    time_estimate TEXT,
    category TEXT,
    icon TEXT,
    link TEXT,
    wait_time INTEGER DEFAULT 0,
    expires_at DATETIME,
    is_active INTEGER DEFAULT 1
  );
`);

// Database migrations for existing tables
try {
  db.prepare("ALTER TABLE users ADD COLUMN completed_tasks_count INTEGER DEFAULT 0").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE users ADD COLUMN game_stats TEXT DEFAULT '{}'").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN wait_time INTEGER DEFAULT 0").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN expires_at DATETIME").run();
} catch (e) {
  // Column might already exist
}

db.exec(`
  CREATE TABLE IF NOT EXISTS user_tasks (
    user_id TEXT,
    task_id INTEGER,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, task_id)
  );

  CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE,
    reward INTEGER,
    usage_limit INTEGER,
    used_count INTEGER DEFAULT 0,
    expiry_date DATETIME,
    is_active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS user_coupons (
    user_id TEXT,
    coupon_id INTEGER,
    used_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, coupon_id)
  );

  CREATE TABLE IF NOT EXISTS withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    amount INTEGER,
    method TEXT,
    address TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    placement TEXT,
    code TEXT,
    is_active INTEGER DEFAULT 1,
    device_targeting TEXT DEFAULT 'both'
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS game_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    game_type TEXT,
    state TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Default Settings
  INSERT OR IGNORE INTO settings (key, value) VALUES ('withdrawals_enabled', 'true');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('min_withdrawal', '1000');
  
  -- Seed some tasks if empty
  INSERT OR IGNORE INTO tasks (title, reward, time_estimate, category, icon) VALUES 
  ('Follow on Twitter', 50, '1 min', 'Social Media', 'Twitter'),
  ('Watch Video Ad', 20, '30 sec', 'Video Watch', 'Play'),
  ('Complete Survey', 200, '5 min', 'Surveys', 'Clipboard'),
  ('Download App', 500, '3 min', 'Downloads', 'Download');
`);

const app = express();
app.use(express.json());

// API Routes
app.get("/api/stats", (req, res) => {
  const totalUsers = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
  const totalCoins = db.prepare("SELECT SUM(total_earned) as sum FROM users").get().sum || 0;
  const activeTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE is_active = 1").get().count;
  res.json({ totalUsers, totalCoins, activeTasks });
});

app.post("/api/user/init", (req, res) => {
  const { userId, username } = req.body;
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  
  let user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!user) {
    db.prepare("INSERT INTO users (id, username, ip_address) VALUES (?, ?, ?)").run(userId, username || `User_${userId.slice(0, 5)}`, ip);
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  } else {
    db.prepare("UPDATE users SET last_active = CURRENT_TIMESTAMP, ip_address = ? WHERE id = ?").run(ip, userId);
  }

  // Get badges
  const badges = db.prepare("SELECT badge_id FROM user_badges WHERE user_id = ?").all(userId).map((b: any) => b.badge_id);
  
  res.json({ ...user, badges, game_stats: JSON.parse(user.game_stats || '{}') });
});

app.get("/api/tasks", (req, res) => {
  const tasks = db.prepare("SELECT * FROM tasks WHERE is_active = 1").all();
  res.json(tasks);
});

app.post("/api/tasks/complete", (req, res) => {
  const { userId, taskId } = req.body;
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId);
  if (!task) return res.status(404).json({ error: "Task not found" });

  try {
    db.prepare("INSERT INTO user_tasks (user_id, task_id) VALUES (?, ?)").run(userId, taskId);
    db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ?, completed_tasks_count = completed_tasks_count + 1 WHERE id = ?").run(task.reward, task.reward, userId);
    
    // Check for badges
    const user = db.prepare("SELECT completed_tasks_count FROM users WHERE id = ?").get(userId);
    if (user.completed_tasks_count >= 1) db.prepare("INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)").run(userId, 'first_task');
    if (user.completed_tasks_count >= 10) db.prepare("INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)").run(userId, 'task_master');
    if (user.completed_tasks_count >= 50) db.prepare("INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)").run(userId, 'legendary_earner');

    res.json({ success: true, reward: task.reward });
  } catch (e) {
    res.status(400).json({ error: "Task already completed" });
  }
});

app.get("/api/daily-bonus/:userId", (req, res) => {
  const { userId } = req.params;
  const user = db.prepare("SELECT streak, last_daily_claim FROM users WHERE id = ?").get(userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  const now = new Date();
  const lastClaim = user.last_daily_claim ? new Date(user.last_daily_claim) : null;
  
  let canClaim = false;
  if (!lastClaim) {
    canClaim = true;
  } else {
    const diff = now.getTime() - lastClaim.getTime();
    const hours = diff / (1000 * 60 * 60);
    if (hours >= 24) canClaim = true;
  }

  res.json({ canClaim, streak: user.streak });
});

app.post("/api/daily-bonus/claim", (req, res) => {
  const { userId } = req.body;
  const user = db.prepare("SELECT streak, last_daily_claim FROM users WHERE id = ?").get(userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  const now = new Date();
  const lastClaim = user.last_daily_claim ? new Date(user.last_daily_claim) : null;
  
  if (lastClaim) {
    const diff = now.getTime() - lastClaim.getTime();
    const hours = diff / (1000 * 60 * 60);
    if (hours < 24) return res.status(400).json({ error: "Already claimed today" });
    
    // Reset streak if more than 48 hours
    if (hours > 48) {
      user.streak = 0;
    }
  }

  const newStreak = (user.streak % 7) + 1;
  const reward = newStreak * 10;

  db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ?, streak = ?, last_daily_claim = CURRENT_TIMESTAMP WHERE id = ?")
    .run(reward, reward, newStreak, userId);

  res.json({ success: true, reward, streak: newStreak });
});

app.post("/api/coupons/redeem", (req, res) => {
  const { userId, code } = req.body;
  const coupon = db.prepare("SELECT * FROM coupons WHERE code = ? AND is_active = 1").get(code);
  
  if (!coupon) return res.status(404).json({ error: "Invalid coupon code" });
  if (coupon.used_count >= coupon.usage_limit) return res.status(400).json({ error: "Coupon limit reached" });
  if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) return res.status(400).json({ error: "Coupon expired" });

  const alreadyUsed = db.prepare("SELECT * FROM user_coupons WHERE user_id = ? AND coupon_id = ?").get(userId, coupon.id);
  if (alreadyUsed) return res.status(400).json({ error: "Coupon already used by you" });

  db.prepare("INSERT INTO user_coupons (user_id, coupon_id) VALUES (?, ?)").run(userId, coupon.id);
  db.prepare("UPDATE coupons SET used_count = used_count + 1 WHERE id = ?").run(coupon.id);
  db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?").run(coupon.reward, coupon.reward, userId);

  res.json({ success: true, reward: coupon.reward });
});

app.get("/api/settings", (req, res) => {
  const settings = db.prepare("SELECT * FROM settings").all();
  const settingsMap = settings.reduce((acc: any, s: any) => {
    acc[s.key] = s.value;
    return acc;
  }, {});
  res.json(settingsMap);
});

app.post("/api/withdraw", (req, res) => {
  const { userId, amount, method, address } = req.body;
  const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(userId);
  const minWithdraw = parseInt(db.prepare("SELECT value FROM settings WHERE key = 'min_withdrawal'").get().value);
  const enabled = db.prepare("SELECT value FROM settings WHERE key = 'withdrawals_enabled'").get().value === 'true';

  if (!enabled) return res.status(400).json({ error: "Withdrawals are currently disabled" });
  if (!user || user.balance < amount) return res.status(400).json({ error: "Insufficient balance" });
  if (amount < minWithdraw) return res.status(400).json({ error: `Minimum withdrawal is ${minWithdraw} TLX` });

  db.prepare("INSERT INTO withdrawals (user_id, amount, method, address) VALUES (?, ?, ?, ?)").run(userId, amount, method, address);
  db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(amount, userId);

  res.json({ success: true });
});

app.get("/api/ads", (req, res) => {
  const ads = db.prepare("SELECT * FROM ads WHERE is_active = 1").all();
  res.json(ads);
});

// Admin API
app.post("/api/admin/login", (req, res) => {
  const { email, password } = req.body;
  if (email === "t6068422@gmail.com" && password === "Aass1122@") {
    res.json({ success: true, token: "admin-token-123" }); // Simple token for demo
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

app.get("/api/admin/users", (req, res) => {
  const users = db.prepare("SELECT * FROM users ORDER BY join_date DESC").all();
  res.json(users);
});

app.post("/api/admin/users/action", (req, res) => {
  const { userId, action, amount, reason } = req.body;
  if (action === "block") {
    db.prepare("UPDATE users SET is_blocked = 1, block_reason = ? WHERE id = ?").run(reason, userId);
  } else if (action === "unblock") {
    db.prepare("UPDATE users SET is_blocked = 0 WHERE id = ?").run(userId);
  } else if (action === "add") {
    db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?").run(amount, amount, userId);
  } else if (action === "deduct") {
    db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(amount, userId);
  }
  res.json({ success: true });
});

app.get("/api/admin/withdrawals", (req, res) => {
  const withdrawals = db.prepare("SELECT w.*, u.username FROM withdrawals w JOIN users u ON w.user_id = u.id ORDER BY created_at DESC").all();
  res.json(withdrawals);
});

app.post("/api/admin/withdrawals/action", (req, res) => {
  const { id, action } = req.body;
  db.prepare("UPDATE withdrawals SET status = ? WHERE id = ?").run(action, id);
  res.json({ success: true });
});

app.post("/api/admin/settings", (req, res) => {
  const { key, value } = req.body;
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value.toString());
  res.json({ success: true });
});

app.get("/api/admin/coupons", (req, res) => {
  const coupons = db.prepare("SELECT * FROM coupons ORDER BY id DESC").all();
  res.json(coupons);
});

app.post("/api/admin/coupons/delete", (req, res) => {
  const { id } = req.body;
  db.prepare("DELETE FROM coupons WHERE id = ?").run(id);
  res.json({ success: true });
});

app.post("/api/admin/coupons", (req, res) => {
  const { code, reward, usage_limit, expiry_date } = req.body;
  db.prepare("INSERT INTO coupons (code, reward, usage_limit, expiry_date) VALUES (?, ?, ?, ?)").run(code, reward, usage_limit, expiry_date || null);
  res.json({ success: true });
});

app.post("/api/admin/ads", (req, res) => {
  const { placement, code, device_targeting } = req.body;
  db.prepare("INSERT INTO ads (placement, code, device_targeting) VALUES (?, ?, ?)").run(placement, code, device_targeting);
  res.json({ success: true });
});

app.delete("/api/admin/ads/:id", (req, res) => {
  const { id } = req.params;
  db.prepare("DELETE FROM ads WHERE id = ?").run(id);
  res.json({ success: true });
});

app.get("/api/admin/tasks", (req, res) => {
  // Auto-delete expired tasks
  db.prepare("DELETE FROM tasks WHERE expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP").run();
  const tasks = db.prepare("SELECT * FROM tasks ORDER BY id DESC").all();
  res.json(tasks);
});

app.post("/api/admin/tasks", (req, res) => {
  const { title, reward, time_estimate, category, icon, link, wait_time, expiry_hours } = req.body;
  let expires_at = null;
  if (expiry_hours && expiry_hours > 0) {
    expires_at = new Date(Date.now() + expiry_hours * 3600000).toISOString();
  }
  db.prepare("INSERT INTO tasks (title, reward, time_estimate, category, icon, link, wait_time, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(title, reward, time_estimate, category, icon || 'Star', link || null, wait_time || 0, expires_at);
  res.json({ success: true });
});

app.post("/api/admin/tasks/update", (req, res) => {
  const { id, title, reward, time_estimate, category, icon, link, wait_time, expiry_hours } = req.body;
  let expires_at = null;
  if (expiry_hours && expiry_hours > 0) {
    expires_at = new Date(Date.now() + expiry_hours * 3600000).toISOString();
  }
  db.prepare("UPDATE tasks SET title = ?, reward = ?, time_estimate = ?, category = ?, icon = ?, link = ?, wait_time = ?, expires_at = ? WHERE id = ?")
    .run(title, reward, time_estimate, category, icon || 'Star', link || null, wait_time || 0, expires_at, id);
  res.json({ success: true });
});

app.post("/api/admin/tasks/delete", (req, res) => {
  const { id } = req.body;
  console.log(`Deleting task ${id}`);
  try {
    db.transaction(() => {
      db.prepare("DELETE FROM user_tasks WHERE task_id = ?").run(id);
      db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
    })();
    res.json({ success: true });
  } catch (error) {
    console.error(`Error deleting task ${id}:`, error);
    res.status(500).json({ error: "Failed to delete task" });
  }
});

app.post("/api/admin/tasks/bulk-delete", (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: "Invalid IDs" });
  }
  const placeholders = ids.map(() => "?").join(",");
  db.transaction(() => {
    db.prepare(`DELETE FROM user_tasks WHERE task_id IN (${placeholders})`).run(...ids);
    db.prepare(`DELETE FROM tasks WHERE id IN (${placeholders})`).run(...ids);
  })();
  res.json({ success: true });
});

// Game logic
// Game logic helper
function updateGameStats(userId: string, gameType: string, isWin: boolean, amount: number) {
  const user = db.prepare("SELECT game_stats FROM users WHERE id = ?").get(userId);
  const stats = JSON.parse(user.game_stats || '{}');
  
  if (!stats[gameType]) {
    stats[gameType] = { plays: 0, wins: 0, total_won: 0 };
  }
  
  stats[gameType].plays += 1;
  if (isWin) {
    stats[gameType].wins += 1;
    stats[gameType].total_won += amount;
  }
  
  db.prepare("UPDATE users SET game_stats = ? WHERE id = ?").run(JSON.stringify(stats), userId);

  // Check for game badges
  const totalPlays = Object.values(stats).reduce((acc: number, s: any) => acc + (s.plays || 0), 0) as number;
  if (totalPlays >= 10) db.prepare("INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)").run(userId, 'gamer');
  if (totalPlays >= 100) db.prepare("INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)").run(userId, 'pro_gamer');
}

app.post("/api/games/spin", (req, res) => {
  const { userId } = req.body;
  const cost = 10;
  const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(userId);
  if (!user || user.balance < cost) return res.status(400).json({ error: "Insufficient balance" });

  const segments = [
    { label: '0', reward: 0 },
    { label: '10', reward: 10 },
    { label: '50', reward: 50 },
    { label: '0', reward: 0 },
    { label: '100', reward: 100 },
    { label: '10', reward: 10 },
    { label: '25', reward: 25 },
    { label: '0', reward: 0 },
  ];

  const winningIndex = Math.floor(Math.random() * segments.length);
  const win = segments[winningIndex];
  const netReward = win.reward - cost;

  db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?")
    .run(netReward, Math.max(0, netReward), userId);

  updateGameStats(userId, 'spin', win.reward > cost, win.reward);

  res.json({ success: true, winningIndex, reward: win.reward });
});

app.post("/api/games/mines/start", (req, res) => {
  const { userId, bet, minesCount } = req.body;
  if (bet < 10) return res.status(400).json({ error: "Minimum bet is 10 TLX" });
  if (minesCount < 1 || minesCount > 24) return res.status(400).json({ error: "Invalid mines count" });

  const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(userId);
  if (!user || user.balance < bet) return res.status(400).json({ error: "Insufficient balance" });

  // Deduct bet
  db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(bet, userId);

  // Generate board
  const board = new Array(25).fill(false);
  let placed = 0;
  while (placed < minesCount) {
    const idx = Math.floor(Math.random() * 25);
    if (!board[idx]) {
      board[idx] = true;
      placed++;
    }
  }

  const sessionId = Math.random().toString(36).substring(2, 15);
  const state = JSON.stringify({
    bet,
    minesCount,
    board,
    revealed: [],
    isGameOver: false,
    isCashedOut: false
  });

  db.prepare("INSERT INTO game_sessions (id, user_id, game_type, state) VALUES (?, ?, ?, ?)")
    .run(sessionId, userId, 'mines', state);

  res.json({ success: true, sessionId });
});

app.post("/api/games/mines/reveal", (req, res) => {
  const { sessionId, index } = req.body;
  const session = db.prepare("SELECT * FROM game_sessions WHERE id = ?").get(sessionId);
  if (!session) return res.status(404).json({ error: "Session not found" });

  const state = JSON.parse(session.state);
  if (state.isGameOver || state.isCashedOut) return res.status(400).json({ error: "Game already over" });
  if (state.revealed.includes(index)) return res.status(400).json({ error: "Already revealed" });

  state.revealed.push(index);

  if (state.board[index]) {
    // Hit a mine!
    state.isGameOver = true;
    db.prepare("UPDATE game_sessions SET state = ? WHERE id = ?").run(JSON.stringify(state), sessionId);
    
    updateGameStats(session.user_id, 'mines', false, 0);
    
    return res.json({ success: true, isGameOver: true, board: state.board });
  }

  // Safe! Calculate current multiplier
  // Multiplier formula: (25-revealedCount)/(25-revealedCount-minesCount) * 0.95 (house edge)
  // Actually a simpler one for demo:
  const n = 25;
  const m = state.minesCount;
  const r = state.revealed.length;
  
  // Probability of picking a safe spot: (n-m)/n * (n-m-1)/(n-1) ...
  // Multiplier is 1/Probability
  function combinations(n: number, k: number): number {
    if (k < 0 || k > n) return 0;
    if (k === 0 || k === n) return 1;
    if (k > n / 2) k = n - k;
    let res = 1;
    for (let i = 1; i <= k; i++) {
      res = res * (n - i + 1) / i;
    }
    return res;
  }

  const prob = combinations(n - m, r) / combinations(n, r);
  const multiplier = (1 / prob) * 0.98; // 2% house edge

  db.prepare("UPDATE game_sessions SET state = ? WHERE id = ?").run(JSON.stringify(state), sessionId);
  res.json({ success: true, isGameOver: false, multiplier, revealed: state.revealed });
});

app.post("/api/games/mines/cashout", (req, res) => {
  const { sessionId } = req.body;
  const session = db.prepare("SELECT * FROM game_sessions WHERE id = ?").get(sessionId);
  if (!session) return res.status(404).json({ error: "Session not found" });

  const state = JSON.parse(session.state);
  if (state.isGameOver || state.isCashedOut) return res.status(400).json({ error: "Cannot cashout" });
  if (state.revealed.length === 0) return res.status(400).json({ error: "Reveal at least one tile" });

  const n = 25;
  const m = state.minesCount;
  const r = state.revealed.length;
  
  function combinations(n: number, k: number): number {
    if (k < 0 || k > n) return 0;
    if (k === 0 || k === n) return 1;
    let res = 1;
    for (let i = 1; i <= k; i++) res = res * (n - i + 1) / i;
    return res;
  }

  const prob = combinations(n - m, r) / combinations(n, r);
  const multiplier = (1 / prob) * 0.98;
  const winAmount = Math.floor(state.bet * multiplier);

  state.isCashedOut = true;
  db.prepare("UPDATE game_sessions SET state = ? WHERE id = ?").run(JSON.stringify(state), sessionId);
  db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?")
    .run(winAmount, winAmount, session.user_id);

  updateGameStats(session.user_id, 'mines', true, winAmount);

  res.json({ success: true, winAmount, board: state.board });
});

// Game rewards
app.post("/api/games/play", (req, res) => {
  const { userId, cost } = req.body;
  const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(userId);
  if (!user || user.balance < cost) return res.status(400).json({ error: "Insufficient balance" });
  
  db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(cost, userId);
  res.json({ success: true });
});

app.post("/api/games/reward", (req, res) => {
  const { userId, reward, gameName } = req.body;
  if (reward > 0) {
    db.prepare("UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE id = ?").run(reward, reward, userId);
  }
  updateGameStats(userId, gameName.toLowerCase().replace(/\s+/g, '_'), reward > 0, reward);
  res.json({ success: true });
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
