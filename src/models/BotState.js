const mongoose = require("mongoose");

const BotStateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    num: { type: Number, default: null },
    str: { type: String, default: null },
    json: { type: mongoose.Schema.Types.Mixed, default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.BotState || mongoose.model("BotState", BotStateSchema);
