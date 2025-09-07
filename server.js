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

// Get client IP address with IPv6 support
const getClientIP = async (req) => {
  // Try multiple headers for better IP detection
  const ipSources = [
    req.headers['x-forwarded-for'],
    req.headers['x-real-ip'],
    req.headers['x-client-ip'],
    req.headers['x-forwarded'],
    req.headers['x-cluster-client-ip'],
    req.headers['forwarded-for'],
    req.headers['forwarded'],
    req.connection?.remoteAddress,
    req.socket?.remoteAddress,
    req.connection?.socket?.remoteAddress,
    req.ip
  ];

  let ip = null;
  for (const source of ipSources) {
    if (source) {
      ip = source;
      break;
    }
  }

  // Handle localhost addresses
  if (ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1' || !ip) {
    // For localhost, try to get the real public IP (IPv6 preferred)
    try {
      const response = await axios.get('https://api64.ipify.org?format=json', { timeout: 3000 });
      return response.data.ip;
    } catch (error) {
      console.log('Could not get public IP, using IPv6 fallback');
      return '2001:4860:4860::8888'; // Google's IPv6 DNS as fallback for testing
    }
  }
  
  // Extract IP from comma-separated list (x-forwarded-for can contain multiple IPs)
  // Take the first IP (original client) from the list
  const cleanIP = ip.split(',')[0].trim();
  
  // Don't remove IPv6 prefix - keep the full IPv6 address
  return cleanIP;
};

// Get location data from IP using multiple services with IPv6 support
const getLocationFromIP = async (ip) => {
  // Check if IP is IPv6
  const isIPv6 = ip.includes(':');
  
  const services = [
    {
      name: 'ip-api',
      url: `http://ip-api.com/json/${ip}`,
      parser: (data) => ({
        city: data.city,
        country: data.country,
        region: data.regionName,
        zip: data.zip,
        lat: data.lat,
        lon: data.lon,
        timezone: data.timezone,
        isp: data.isp,
        org: data.org,
        as: data.as,
        query: data.query,
        status: data.status,
        ipVersion: isIPv6 ? 'IPv6' : 'IPv4'
      })
    },
    {
      name: 'ipapi',
      url: `https://ipapi.co/${ip}/json/`,
      parser: (data) => ({
        city: data.city,
        country: data.country_name,
        region: data.region,
        zip: data.postal,
        lat: data.latitude,
        lon: data.longitude,
        timezone: data.timezone,
        isp: data.org,
        org: data.org,
        as: data.asn,
        query: ip,
        status: 'success',
        ipVersion: isIPv6 ? 'IPv6' : 'IPv4'
      })
    },
    {
      name: 'ipinfo',
      url: `https://ipinfo.io/${ip}/json`,
      parser: (data) => {
        const [lat, lon] = data.loc ? data.loc.split(',') : [null, null];
        return {
          city: data.city,
          country: data.country,
          region: data.region,
          zip: data.postal,
          lat: lat ? parseFloat(lat) : null,
          lon: lon ? parseFloat(lon) : null,
          timezone: data.timezone,
          isp: data.org,
          org: data.org,
          as: data.org,
          query: ip,
          status: 'success',
          ipVersion: isIPv6 ? 'IPv6' : 'IPv4'
        };
      }
    },
    {
      name: 'ipgeolocation',
      url: `https://api.ipgeolocation.io/ipgeo?apiKey=free&ip=${ip}`,
      parser: (data) => ({
        city: data.city,
        country: data.country_name,
        region: data.state_prov,
        zip: data.zipcode,
        lat: data.latitude,
        lon: data.longitude,
        timezone: data.time_zone?.name,
        isp: data.isp,
        org: data.organization,
        as: data.asn,
        query: ip,
        status: 'success',
        ipVersion: isIPv6 ? 'IPv6' : 'IPv4'
      })
    }
  ];

  // Try each service until one succeeds
  for (const service of services) {
    try {
      console.log(`Trying ${service.name} for ${isIPv6 ? 'IPv6' : 'IPv4'} IP: ${ip}`);
      const response = await axios.get(service.url, { timeout: 5000 });
      const data = response.data;
      
      // Check if the service returned an error
      if (data.status === 'fail' || data.error || data.message === 'Invalid IP') {
        console.log(`${service.name} failed:`, data.message || data.error);
        continue;
      }
      
      const parsedData = service.parser(data);
      console.log(`${service.name} succeeded for ${isIPv6 ? 'IPv6' : 'IPv4'} IP: ${ip}`);
      return parsedData;
    } catch (error) {
      console.log(`${service.name} error:`, error.message);
      continue;
    }
  }
  
  throw new Error('All geolocation services failed');
};

// Send message to Telegram bot
const sendToTelegram = async (locationData, ip) => {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  
  if (!botToken || !chatId) {
    console.error('Telegram bot credentials not configured');
    return;
  }

  const isIPv6 = ip.includes(':');
  const message = `
🌍 New IP Location Tracked
📍 IP: ${ip}
🔢 Version: ${locationData.ipVersion || (isIPv6 ? 'IPv6' : 'IPv4')}
🏙️ City: ${locationData.city || 'Unknown'}
🏳️ Country: ${locationData.country || 'Unknown'}
🌐 Region: ${locationData.region || 'Unknown'}
📮 ZIP: ${locationData.zip || 'Unknown'}
🌍 Coordinates: ${locationData.lat || 'N/A'}, ${locationData.lon || 'N/A'}
🕐 Timezone: ${locationData.timezone || 'Unknown'}
🌐 ISP: ${locationData.isp || 'Unknown'}
🏢 Organization: ${locationData.org || 'Unknown'}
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
    const clientIP = await getClientIP(req);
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
      ipVersion: locationData.ipVersion || (clientIP.includes(':') ? 'IPv6' : 'IPv4'),
      location: {
        city: locationData.city,
        country: locationData.country,
        region: locationData.region,
        coordinates: {
          lat: locationData.lat,
          lon: locationData.lon
        },
        timezone: locationData.timezone,
        isp: locationData.isp,
        org: locationData.org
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
    res.json({
      success: true,
      message: 'Test location tracked successfully',
      ip: testIP,
      ipVersion: locationData.ipVersion || (testIP.includes(':') ? 'IPv6' : 'IPv4'),
      location: {
        city: locationData.city,
        country: locationData.country,
        region: locationData.region,
        coordinates: {
          lat: locationData.lat,
          lon: locationData.lon
        },
        timezone: locationData.timezone,
        isp: locationData.isp,
        org: locationData.org
      }
    });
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
