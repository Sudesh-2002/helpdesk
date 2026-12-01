process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_secret_".padEnd(48, "x");
process.env.CLIENT_URL = "http://localhost:5173";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/unused";