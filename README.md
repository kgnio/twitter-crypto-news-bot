# 📰 Twitter Crypto News Bot

An automated crypto news bot that fetches recent cryptocurrency-related news, filters low-quality or duplicate content, and posts selected articles to X/Twitter with media support.

The bot is designed to run either manually as a single-post command or automatically on a scheduled posting cycle.

---

## ✨ Features

- Fetches crypto-related news from NewsAPI
- Filters spammy, irrelevant, non-English, sponsored, or low-quality articles
- Scores articles based on quality, relevance, source, and slot priority
- Posts selected news to X/Twitter
- Uploads article images as tweet media
- Prevents duplicate tweets using URL and content hash checks
- Stores tweet history in MongoDB
- Handles X/Twitter duplicate-content errors
- Tracks rate-limit state and temporarily pauses posting when needed
- Supports dry-run preview mode before posting
- Includes a scheduler with multiple UTC posting slots

---

## 🛠️ Tech Stack

- **Node.js**
- **NewsAPI**
- **X/Twitter API**
- **twitter-api-v2**
- **MongoDB**
- **Mongoose**
- **node-cron**
- **Axios**
- **dotenv**

---

## 📦 Installation

### 1. Clone the repository

```bash
git clone https://github.com/kgnio/twitter-crypto-news-bot.git
cd twitter-crypto-news-bot
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create an environment file

Create a `.env` file in the project root:

```env
NEWS_API_KEY=your_newsapi_key

TWITTER_API_KEY=your_twitter_api_key
TWITTER_API_SECRET=your_twitter_api_secret
TWITTER_ACCESS_TOKEN=your_twitter_access_token
TWITTER_ACCESS_SECRET=your_twitter_access_secret

MONGODB_URI=your_mongodb_connection_string
```

Optional environment variables:

```env
SLOT=EU_OPEN
PREVIEW_ONLY=0
PREVIEW_CHECK_IMAGE=0

MAX_TITLE_LEN=250
MAX_DESC_LEN=250
NEWS_POOL_MULT=20
MIN_POOL_SIZE=60
MAX_POOL_SIZE=100
NEWS_MAX_PAGES=4

MONGO_POOL_SIZE=10
```

---

## 🚀 Usage

### Run one direct posting cycle

```bash
npm run tweet:direct
```

This command runs the bot once. It fetches crypto news, selects the best available article, uploads the related image if available, posts the tweet, and stores the result in MongoDB.

---

## 🔍 Preview Mode

Preview mode allows you to test the bot without posting to X/Twitter.

```bash
node src/index.direct.js --dry-run
```

or:

```bash
node src/index.direct.js --preview
```

You can also enable preview mode with an environment variable:

```env
PREVIEW_ONLY=1
```

Preview mode prints the generated tweet text and stores the selected article in the database as a processed item, helping avoid repeated testing with the same article.

---

## 🖼️ Image Check Mode

By default, preview mode can skip image downloading. To test whether the selected article image is downloadable, run:

```bash
node src/index.direct.js --dry-run --check-image
```

or use:

```env
PREVIEW_CHECK_IMAGE=1
```

---

## 🕒 Scheduler

Start the scheduler with:

```bash
npm run scheduler
```

The scheduler runs the bot across predefined UTC posting slots.

Current schedule:

| Day             | Slots                                 |
| --------------- | ------------------------------------- |
| Monday–Thursday | 08:00, 13:30, 15:30, 19:30 UTC        |
| Friday          | 08:00, 13:30, 15:30, 19:30, 21:30 UTC |
| Saturday        | 13:30, 15:30, 19:30 UTC               |
| Sunday          | 15:30, 19:30 UTC                      |

Slot names used internally:

- `EU_OPEN`
- `US_PRE`
- `US_OPEN`
- `US_PRIME`

You can manually run a specific slot:

```bash
node src/index.direct.js --slot=US_OPEN
```

---

## 🧠 How It Works

1. The bot fetches recent crypto news from NewsAPI.
2. Articles are filtered by language, title length, description length, domain quality, hard-block phrases, and crypto relevance.
3. Remaining articles are scored by quality, priority, and slot-specific relevance.
4. Already tweeted URLs and content hashes are skipped.
5. The selected article image is downloaded and uploaded to X/Twitter.
6. The tweet is posted with the uploaded media.
7. The result is saved to MongoDB.
8. If X/Twitter rate limits the bot, the bot stores a temporary lock and skips future runs until the lock expires.

---

## 🗃️ Database Usage

MongoDB is used for persistence.

The bot stores:

- Tweeted article URLs
- Content hashes
- Tweet IDs
- Posting slot
- Article title and source
- Image URL
- Tweet text
- Media IDs
- Error details
- Rate-limit state

This prevents repeated posting and allows the bot to recover safely between scheduled runs.

---

## 📁 Project Structure

```text
twitter-crypto-news-bot/
├── scripts/
│   └── import-cache-to-db.js
├── src/
│   ├── cache/
│   │   └── tweetCache.js
│   ├── db/
│   │   └── db.js
│   ├── models/
│   │   ├── BotState.js
│   │   └── TweetLog.js
│   ├── rules/
│   │   └── newsRules.js
│   ├── services/
│   │   ├── mediaService.js
│   │   ├── newsService.js
│   │   └── twitterClient.js
│   ├── utils/
│   │   └── utils.js
│   ├── index.direct.js
│   └── scheduler.js
├── package.json
└── README.md
```

---

## 🧪 Available Scripts

### Post one selected article

```bash
npm run tweet:direct
```

### Start scheduled posting

```bash
npm run scheduler
```

### Import old cache data into MongoDB

```bash
npm run import:cache
```

---

## ⚠️ Notes

- The bot requires valid NewsAPI and X/Twitter API credentials.
- MongoDB is required for duplicate detection and rate-limit state.
- The bot is designed to avoid reposting the same URL or same generated tweet text.
- Image upload is required for normal posting mode.
- Rate-limit handling is included, but API limits can still change depending on the X/Twitter developer plan.
- Always test with preview mode before running the scheduler continuously.

---

## 📄 License

This project is licensed under the **ISC License**.
