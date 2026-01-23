const mongoose = require("mongoose");

const TweetLogSchema = new mongoose.Schema(
  {
    url: { type: String, index: true, unique: true, sparse: true },
    hash: { type: String, index: true, unique: true, sparse: true },

    tweetId: { type: String, index: true },
    slot: { type: String, index: true },

    status: {
      type: String,
      enum: ["posted", "skipped", "duplicate", "failed", "rate_limited"],
      default: "posted",
      index: true,
    },

    title: { type: String },
    source: { type: String },
    imageUrl: { type: String },
    text: { type: String }, 

    mediaIds: { type: [String], default: [] },

    error: {
      message: String,
      code: String,
      status: String,
      detail: String,
      raw: mongoose.Schema.Types.Mixed,
    },

    postedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

TweetLogSchema.index({ postedAt: -1 });

module.exports =
  mongoose.models.TweetLog || mongoose.model("TweetLog", TweetLogSchema);
