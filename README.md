# IP Location Tracker

A Node.js backend server that tracks user IP addresses, gets their location details, and sends the information to a Telegram bot. Perfect for hosting on Render.

## Features

- 🌍 IP geolocation tracking
- 📱 Telegram bot integration
- 🛡️ Security middleware (Helmet, CORS)
- 🚀 Ready for Render deployment
- 📊 JSON API responses
- ❤️ Health check endpoint

## Setup Instructions

### 1. Create a Telegram Bot

1. Message [@BotFather](https://t.me/botfather) on Telegram
2. Send `/newbot` command
3. Follow the instructions to create your bot
4. Save the bot token you receive

### 2. Get Your Chat ID

1. Start a conversation with your bot
2. Send any message to the bot
3. Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
4. Find your chat ID in the response

### 3. Environment Configuration

1. Copy `env.example` to `.env`:
   ```bash
   cp env.example .env
   ```

2. Update `.env` with your credentials:
   ```env
   TELEGRAM_BOT_TOKEN=your_actual_bot_token
   TELEGRAM_CHAT_ID=your_actual_chat_id
   PORT=3000
   ```

### 4. Install Dependencies

```bash
npm install
```

### 5. Run Locally

```bash
npm start
# or for development
npm run dev
```

Visit `http://localhost:3000` to test the tracking.

## Deployment on Render

### 1. Connect to Render

1. Push your code to GitHub
2. Connect your GitHub repository to Render
3. Create a new Web Service

### 2. Configure Environment Variables

In Render dashboard, add these environment variables:
- `TELEGRAM_BOT_TOKEN`: Your bot token
- `TELEGRAM_CHAT_ID`: Your chat ID
- `PORT`: 3000 (or leave empty for Render's default)

### 3. Deploy Settings

- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Node Version**: 18 or higher

## API Endpoints

### GET `/`
Main tracking endpoint. When accessed, it:
1. Gets the visitor's IP address
2. Fetches location data using ip-api.com
3. Sends location details to your Telegram bot
4. Returns JSON response with location data

**Response:**
```json
{
  "success": true,
  "message": "Location tracked successfully",
  "ip": "192.168.1.1",
  "location": {
    "city": "New York",
    "country": "United States",
    "region": "New York",
    "coordinates": {
      "lat": 40.7128,
      "lon": -74.0060
    }
  }
}
```

### GET `/health`
Health check endpoint for monitoring.

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Usage

1. Deploy your server to Render
2. Share your Render URL with users
3. When users visit the URL, their IP and location will be tracked
4. You'll receive location details in your Telegram bot

## Security Notes

- The server uses Helmet for security headers
- CORS is enabled for cross-origin requests
- IP addresses are logged for debugging
- No sensitive data is stored permanently

## Troubleshooting

### Common Issues

1. **Telegram bot not receiving messages**
   - Verify bot token and chat ID are correct
   - Make sure you've started a conversation with the bot
   - Check if the bot is not blocked

2. **Location data not accurate**
   - IP geolocation is approximate
   - VPN users may show different locations
   - Some IPs may not have location data

3. **Render deployment issues**
   - Ensure all environment variables are set
   - Check build logs for errors
   - Verify Node.js version compatibility

## License

MIT License - feel free to use and modify as needed.
