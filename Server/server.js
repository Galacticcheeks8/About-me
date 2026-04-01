const express = require("express");
const mongoose = require("mongoose");
const axios = require("axios");

const app = express();
app.use(express.json());

// ─── Config ───────────────────────────────────────────────────────────────────

const MONGO_URI =
  "mongodb+srv://aayushkv_user_dbk:ACExgammaX89@ayush-cluster.2pdfo01.mongodb.net/?appName=Ayush-Cluster";

const GITHUB_TOKEN = ""; // Optional: paste your GitHub token here for higher rate limits
const PORT = 3000;

// ─── MongoDB Connection ───────────────────────────────────────────────────────

mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  });

// ─── GitHub User Schema ───────────────────────────────────────────────────────

const githubUserSchema = new mongoose.Schema(
  {
    login:        { type: String, required: true, unique: true },
    github_id:    { type: Number, required: true, unique: true },
    name:         String,
    bio:          String,
    avatar_url:   String,
    html_url:     String,
    public_repos: Number,
    followers:    Number,
    following:    Number,
    location:     String,
    company:      String,
    blog:         String,
    email:        String,
    created_at:   String,
    fetched_at:   { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const GitHubUser = mongoose.model("GitHubUser", githubUserSchema);

// ─── Helper ───────────────────────────────────────────────────────────────────

async function fetchFromGitHub(username) {
  const headers = GITHUB_TOKEN ? { Authorization: `Bearer ${GITHUB_TOKEN}` } : {};
  const { data } = await axios.get(`https://api.github.com/users/${username}`, { headers });

  return {
    login:        data.login,
    github_id:    data.id,
    name:         data.name,
    bio:          data.bio,
    avatar_url:   data.avatar_url,
    html_url:     data.html_url,
    public_repos: data.public_repos,
    followers:    data.followers,
    following:    data.following,
    location:     data.location,
    company:      data.company,
    blog:         data.blog,
    email:        data.email,
    created_at:   data.created_at,
    fetched_at:   new Date(),
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "GitHub → MongoDB API is running." });
});

// List all stored users
app.get("/users", async (req, res) => {
  try {
    const users = await GitHubUser.find().sort({ createdAt: -1 });
    res.json({ count: users.length, users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get one stored user by login
app.get("/users/:username", async (req, res) => {
  try {
    const user = await GitHubUser.findOne({ login: req.params.username });
    if (!user)
      return res.status(404).json({ error: "User not found. Use POST /fetch/:username to add them." });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch from GitHub and upsert into MongoDB
app.post("/fetch/:username", async (req, res) => {
  try {
    const userData = await fetchFromGitHub(req.params.username);
    const user = await GitHubUser.findOneAndUpdate(
      { github_id: userData.github_id },
      userData,
      { upsert: true, new: true, runValidators: true }
    );
    res.status(201).json({ message: "User fetched and saved.", user });
  } catch (err) {
    if (err.response?.status === 404)
      return res.status(404).json({ error: `GitHub user "${req.params.username}" not found.` });
    if (err.response?.status === 403)
      return res.status(403).json({ error: "GitHub API rate limit exceeded. Add a GITHUB_TOKEN in the config." });
    res.status(500).json({ error: err.message });
  }
});

// Delete a user from MongoDB
app.delete("/users/:username", async (req, res) => {
  try {
    const result = await GitHubUser.findOneAndDelete({ login: req.params.username });
    if (!result)
      return res.status(404).json({ error: "User not found." });
    res.json({ message: `User "${req.params.username}" deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
