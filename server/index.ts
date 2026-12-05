import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { MongoClient, ObjectId } from "mongodb";

const app = express();
const port = Number(process.env.PORT || 5000);
const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DATABASE || "typemaster";

if (!mongoUri) throw new Error("MONGODB_URI is required");
if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
  throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required");
}

app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));

const mongo = new MongoClient(mongoUri);
await mongo.connect();
const db = mongo.db(databaseName);
const users = db.collection("users");
const progress = db.collection("progress");
const testResults = db.collection("testResults");
const rooms = db.collection("rooms");

await users.createIndex({ email: 1 }, { unique: true });
await testResults.createIndex({ userId: 1, createdAt: -1 });
await progress.createIndex({ userId: 1 }, { unique: true });

async function bootstrapAdmin() {
  const normalizedEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  if (!normalizedEmail) return;
  if (await users.findOne({ email: normalizedEmail })) return;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!password) throw new Error("BOOTSTRAP_ADMIN_PASSWORD is required for admin bootstrap");
  await users.insertOne({
    email: normalizedEmail,
    name: process.env.BOOTSTRAP_ADMIN_NAME || "Admin",
    passwordHash: await bcrypt.hash(password, 12),
    role: "admin",
    createdAt: new Date(),
  });
  console.log(`Bootstrap admin created: ${normalizedEmail}`);
}
await bootstrapAdmin();

function publicUser(user: any) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role };
}

function accessToken(user: any) {
  return jwt.sign({ sub: String(user._id), role: user.role }, process.env.JWT_ACCESS_SECRET!, { expiresIn: "15m" });
}

function refreshToken(user: any) {
  return jwt.sign({ sub: String(user._id) }, process.env.JWT_REFRESH_SECRET!, { expiresIn: "30d" });
}

async function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
  try {
    const payload = jwt.verify(authorization.slice(7), process.env.JWT_ACCESS_SECRET!) as jwt.JwtPayload;
    const user = await users.findOne({ _id: new ObjectId(payload.sub) });
    if (!user) return res.status(401).json({ error: "User not found" });
    (req as express.Request & { user: any }).user = user;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

async function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  await requireAuth(req, res, () => {
    const current = (req as express.Request & { user: any }).user;
    if (current.role !== "admin") return res.status(403).json({ error: "Admin access required" });
    next();
  });
}

app.get("/api/health", (_req, res) => res.json({ ok: true, database: databaseName }));

app.post("/api/auth/register", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!name || !email || password.length < 8) {
    return res.status(400).json({ error: "Name, valid email, and a password of at least 8 characters are required" });
  }
  if (await users.findOne({ email })) return res.status(409).json({ error: "Email is already registered" });
  const result = await users.insertOne({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: "user",
    createdAt: new Date(),
    lastSeenAt: new Date(),
  });
  const user = await users.findOne({ _id: result.insertedId });
  res.status(201).json({ user: publicUser(user), accessToken: accessToken(user), refreshToken: refreshToken(user) });
});

app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = await users.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  await users.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } });
  res.json({ user: publicUser(user), accessToken: accessToken(user), refreshToken: refreshToken(user) });
});

app.post("/api/auth/refresh", async (req, res) => {
  try {
    const payload = jwt.verify(String(req.body.refreshToken || ""), process.env.JWT_REFRESH_SECRET!) as jwt.JwtPayload;
    const user = await users.findOne({ _id: new ObjectId(payload.sub) });
    if (!user) return res.status(401).json({ error: "User not found" });
    res.json({ accessToken: accessToken(user) });
  } catch {
    res.status(401).json({ error: "Invalid refresh token" });
  }
});

app.get("/api/me", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  res.json({ user: publicUser(current) });
});

app.get("/api/progress", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  const userId = current._id;
  const [results, progressData] = await Promise.all([
    testResults.find({ userId }).sort({ createdAt: -1 }).limit(30).toArray(),
    progress.findOne({ userId }),
  ]);
  res.json({
    results: results.map((item) => ({ ...item, id: String(item._id), _id: undefined })),
    progress: progressData || { streak: 0, practiceSeconds: 0, xp: 0, lessonsCompleted: 0, gamesWon: 0, testsCompleted: 0 },
  });
});

app.post("/api/tests", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  const result = req.body;
  if (!Number.isFinite(result.wpm) || !Number.isFinite(result.accuracy)) {
    return res.status(400).json({ error: "wpm and accuracy must be numbers" });
  }
  const createdAt = new Date();
  const rawKeyErrors = req.body.keyErrors;
  const keyErrors: Record<string, number> = {};
  if (rawKeyErrors && typeof rawKeyErrors === "object") {
    for (const [key, value] of Object.entries(rawKeyErrors).slice(0, 50)) {
      if (/^[a-zA-Z0-9 ,.;'`[\]\\/=-]{1}$/.test(key) && typeof value === "number") {
        keyErrors[key] = Math.max(0, Math.min(100, Math.floor(value)));
      }
    }
  }
  const inserted = await testResults.insertOne({
    userId: current._id,
    wpm: Math.max(0, Number(result.wpm)),
    accuracy: Math.min(100, Math.max(0, Number(result.accuracy))),
    correct: Number(result.correct || 0),
    errors: Number(result.errors || 0),
    duration: Number(result.duration || 0),
    date: String(result.date || "Today"),
    keyErrors,
    createdAt,
  });
  const existingProgress = await progress.findOne({ userId: current._id });
  const today = new Date(createdAt);
  today.setHours(0, 0, 0, 0);
  let streak = 1;
  if (existingProgress?.lastTestAt) {
    const last = new Date(existingProgress.lastTestAt);
    last.setHours(0, 0, 0, 0);
    const dayDifference = Math.round((today.getTime() - last.getTime()) / 86400000);
    if (dayDifference === 0) streak = Number(existingProgress.streak || 1);
    else if (dayDifference === 1) streak = Number(existingProgress.streak || 0) + 1;
  }
  await progress.updateOne(
    { userId: current._id },
    {
      $set: { updatedAt: createdAt, lastTestAt: createdAt, streak },
      $inc: { xp: 10, practiceSeconds: Number(result.duration || 0), testsCompleted: 1 },
      $setOnInsert: { userId: current._id, streak: 1, lessonsCompleted: 0, gamesWon: 0, createdAt },
    },
    { upsert: true },
  );
  res.status(201).json({ id: String(inserted.insertedId) });
});

app.patch("/api/me", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  const name = typeof req.body.name === "string" ? req.body.name.trim().slice(0, 80) : "";
  const theme = req.body.theme === "light" ? "light" : req.body.theme === "dark" ? "dark" : undefined;
  const $set: Record<string, unknown> = {};
  if (name) $set.name = name;
  if (theme) $set.theme = theme;
  if (!Object.keys($set).length) return res.status(400).json({ error: "No valid profile settings supplied" });
  await users.updateOne({ _id: current._id }, { $set: $set });
  const updated = await users.findOne({ _id: current._id });
  res.json({ user: publicUser(updated) });
});

app.post("/api/activity", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  const type = ["lesson", "game"].includes(req.body.type) ? req.body.type : null;
  if (!type) return res.status(400).json({ error: "Activity type must be lesson or game" });
  const xp = Number(req.body.xp);
  const increment: Record<string, number> = { xp: Number.isFinite(xp) ? Math.max(0, Math.min(xp, 1000)) : 10 };
  if (type === "lesson") increment.lessonsCompleted = 1;
  if (type === "game") increment.gamesWon = 1;
  const update: any = {
    $set: { updatedAt: new Date() },
    $inc: increment,
    $setOnInsert: { userId: current._id, streak: 0, practiceSeconds: 0, testsCompleted: 0, completedLessons: [], createdAt: new Date() },
  };
  if (type === "lesson" && Number.isInteger(req.body.lessonId)) {
    update.$addToSet = { completedLessons: Math.max(0, Math.min(Number(req.body.lessonId), 100)) };
  }
  await progress.updateOne(
    { userId: current._id },
    update,
    { upsert: true },
  );
  res.json({ ok: true });
});

app.get("/api/leaderboard", requireAuth, async (_req, res) => {
  const rows = await testResults.aggregate([
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$userId", bestWpm: { $max: "$wpm" }, accuracy: { $avg: "$accuracy" } } },
    { $sort: { bestWpm: -1 } },
    { $limit: 50 },
  ]).toArray();
  const ids = rows.map((row) => row._id);
  const names = await users.find({ _id: { $in: ids } }, { projection: { name: 1 } }).toArray();
  const nameById = new Map(names.map((user) => [String(user._id), user.name]));
  res.json({
    rows: rows.map((row, index) => ({
      rank: index + 1,
      name: nameById.get(String(row._id)) || "Unknown player",
      wpm: row.bestWpm,
      accuracy: Math.round(row.accuracy),
    })),
  });
});

app.get("/api/rooms", requireAuth, async (_req, res) => {
  const activeRooms = await rooms.find({ status: "open" }).sort({ createdAt: -1 }).limit(20).toArray();
  res.json({ rooms: activeRooms.map((room) => ({ ...room, id: String(room._id), _id: undefined })) });
});

app.post("/api/rooms", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  const name = String(req.body.name || "").trim().slice(0, 60);
  if (!name) return res.status(400).json({ error: "Room name is required" });
  const result = await rooms.insertOne({
    name,
    hostUserId: current._id,
    players: [{ userId: current._id, name: current.name }],
    duration: [30, 60, 120].includes(Number(req.body.duration)) ? Number(req.body.duration) : 60,
    status: "open",
    createdAt: new Date(),
  });
  res.status(201).json({ id: String(result.insertedId), name });
});

app.post("/api/rooms/:id/join", requireAuth, async (req, res) => {
  const current = (req as express.Request & { user: any }).user;
  let roomId: ObjectId;
  try { roomId = new ObjectId(req.params.id); } catch { return res.status(400).json({ error: "Invalid room id" }); }
  const room = await rooms.findOne({ _id: roomId, status: "open" });
  if (!room) return res.status(404).json({ error: "Room not found" });
  if (room.players.length >= 8) return res.status(409).json({ error: "Room is full" });
  if (!room.players.some((player: any) => String(player.userId) === String(current._id))) {
    await rooms.updateOne({ _id: roomId }, { $push: { players: { userId: current._id, name: current.name } } });
  }
  res.json({ ok: true });
});

app.get("/api/admin/stats", requireAdmin, async (_req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [totalUsers, testsCompleted, activeToday] = await Promise.all([
    users.countDocuments({}),
    testResults.countDocuments({}),
    users.countDocuments({ lastSeenAt: { $gte: today } }),
  ]);
  res.json({ totalUsers, testsCompleted, activeToday });
});

app.listen(port, () => console.log(`TypeMaster API listening on http://localhost:${port}`));
