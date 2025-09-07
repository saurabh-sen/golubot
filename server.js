const express = require('express');
const axios = require('axios');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Get client IP address
const getClientIP = (req) => {
  const ip = req.headers['x-forwarded-for'] || 
             req.headers['x-real-ip'] || 
             req.connection.remoteAddress || 
             req.socket.remoteAddress ||
             (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
             req.ip;
  
  // Handle IPv6 localhost (::1) and IPv4 localhost (127.0.0.1)
  if (ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1') {
    // For localhost, try to get a public IP or use a fallback
    return '8.8.8.8'; // Google's public DNS as fallback for testing
  }
  
  // Extract IP from comma-separated list (x-forwarded-for can contain multiple IPs)
  return ip ? ip.split(',')[0].trim() : 'unknown';
};

// Get location data from IP
const getLocationFromIP = async (ip) => {
  try {
    const response = await axios.get(`http://ip-api.com/json/${ip}`);
    const data = response.data;
    
    // Check if the API returned an error
    if (data.status === 'fail') {
      console.error('IP API error:', data.message);
      throw new Error(data.message || 'Failed to fetch location data');
    }
    
    return data;
  } catch (error) {
    console.error('Error fetching location:', error.message);
    throw new Error('Failed to fetch location data');
  }
};

// Send message to Telegram bot
const sendToTelegram = async (locationData, ip) => {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  
  if (!botToken || !chatId) {
    console.error('Telegram bot credentials not configured');
    return;
  }

  const message = `
🌍 New IP Location Tracked
📍 IP: ${ip}
🏙️ City: ${locationData.city || 'Unknown'}
🏳️ Country: ${locationData.country || 'Unknown'}
🌐 Region: ${locationData.regionName || 'Unknown'}
📮 ZIP: ${locationData.zip || 'Unknown'}
🌍 Coordinates: ${locationData.lat || 'N/A'}, ${locationData.lon || 'N/A'}
🕐 Time: ${new Date().toISOString()}
  `;

  try {
    await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      chat_id: chatId,
      text: message,
      parse_mode: 'HTML'
    });
    console.log('Message sent to Telegram successfully');
  } catch (error) {
    console.error('Error sending to Telegram:', error.message);
  }
};

// Main tracking route
app.get('/', async (req, res) => {
  try {
    const clientIP = getClientIP(req);
    console.log(`Tracking IP: ${clientIP}`);
    
    // Get location data
    const locationData = await getLocationFromIP(clientIP);
    
    // Send to Telegram
    await sendToTelegram(locationData, clientIP);
    
    // Return response to user
    res.json({
      success: true,
      message: 'Location tracked successfully',
      ip: clientIP,
      location: {
        city: locationData.city,
        country: locationData.country,
        region: locationData.regionName,
        coordinates: {
          lat: locationData.lat,
          lon: locationData.lon
        }
      }
    });
  } catch (error) {
    console.error('Error in main route:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to track location',
      error: error.message
    });
  }
});

// Test route with a specific IP (for localhost testing)
app.get('/test/:ip', async (req, res) => {
  try {
    const testIP = req.params.ip;
    console.log(`Testing with IP: ${testIP}`);
    
    // Get location data
    const locationData = await getLocationFromIP(testIP);
    
    // Send to Telegram
    await sendToTelegram(locationData, testIP);
    
    // Return response
    // res.json({
    //   success: true,
    //   message: 'Test location tracked successfully',
    //   ip: testIP,
    //   location: {
    //     city: locationData.city,
    //     country: locationData.country,
    //     region: locationData.regionName,
    //     coordinates: {
    //       lat: locationData.lat,
    //       lon: locationData.lon
    //     }
    //   }
    // });
  } catch (error) {
    console.error('Error in test route:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to track test location',
      error: error.message
    });
  }
});

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Visit: http://localhost:${PORT}`);
});
