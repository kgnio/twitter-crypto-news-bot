const mongoose = require("mongoose");

let _conn = null;

async function connectDb() {
  if (_conn && mongoose.connection.readyState === 1) return _conn;

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGODB_URI (or MONGO_URI) is missing in env.");
  }

  mongoose.set("strictQuery", true);

  _conn = await mongoose.connect(uri, {
    maxPoolSize: Number(process.env.MONGO_POOL_SIZE || 10),
    serverSelectionTimeoutMS: 15000,
  });

  return _conn;
}

module.exports = { connectDb };
