const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const ROOT = path.resolve(__dirname, '..');
const USERS_XML = path.join(ROOT, 'data', 'users.xml');
const MASTER_VENDORS_XML = path.join(ROOT, 'data', 'master', 'vendors.xml');
const LEGACY_VENDORS_XML = path.join(ROOT, 'data', 'vendors.xml');

function getEnv(name, fallback = '') {
  const value = process.env[name];
  return value === undefined ? fallback : value;
}

function getDbConfig() {
  return {
    host: getEnv('DB_HOST', '127.0.0.1'),
    port: Number(getEnv('DB_PORT', '3306')),
    user: getEnv('DB_USER', ''),
    password: getEnv('DB_PASSWORD', ''),
    database: getEnv('DB_NAME', '')
  };
}

function assertDbConfig(cfg) {
  if (!cfg.user || !cfg.database) {
    throw new Error('Missing DB config. Set DB_USER and DB_NAME (and DB_PASSWORD if needed).');
  }
}

function getTagValue(xml, tagName, fallback = '') {
  const match = xml.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`));
  return match ? match[1].trim() : fallback;
}

function parseUsers(xml) {
  const blocks = xml.match(/<user>[\s\S]*?<\/user>/g) || [];
  return blocks.map(block => {
    const locationBlock = block.match(/<location>([\s\S]*?)<\/location>/);
    const locationXml = locationBlock ? locationBlock[1] : '';
    return {
      phone: getTagValue(block, 'phone'),
      password: getTagValue(block, 'password'),
      otp: getTagValue(block, 'otp'),
      locationAddress: getTagValue(locationXml, 'address'),
      locationLatitude: getTagValue(locationXml, 'latitude'),
      locationLongitude: getTagValue(locationXml, 'longitude'),
      createdAt: getTagValue(block, 'createdAt')
    };
  }).filter(item => item.phone);
}

function parseVendors(xml) {
  const blocks = xml.match(/<vendor>[\s\S]*?<\/vendor>/g) || [];
  return blocks.map(block => {
    const nestedLocation = block.match(/<location>([\s\S]*?)<\/location>/);
    const locationXml = nestedLocation ? nestedLocation[1] : '';
    const flatLocation = getTagValue(block, 'location');
    const nestedAddress = getTagValue(locationXml, 'address');

    return {
      vendorId: getTagValue(block, 'vendorId'),
      fullName: getTagValue(block, 'fullName'),
      businessName: getTagValue(block, 'businessName') || getTagValue(block, 'shopName'),
      email: getTagValue(block, 'email'),
      phone: getTagValue(block, 'phone'),
      password: getTagValue(block, 'password'),
      city: getTagValue(block, 'city') || '',
      address: getTagValue(block, 'address') || nestedAddress || flatLocation || '',
      locationAddress: nestedAddress || flatLocation || getTagValue(block, 'address') || '',
      locationLatitude: getTagValue(locationXml, 'latitude') || '',
      locationLongitude: getTagValue(locationXml, 'longitude') || '',
      status: getTagValue(block, 'status') || 'pending',
      documentStatus: getTagValue(block, 'documentStatus') || 'pending',
      vendorFolder: getTagValue(block, 'vendorFolder') || '',
      profilePath: getTagValue(block, 'profilePath') || '',
      createdAt: getTagValue(block, 'createdAt')
    };
  }).filter(item => item.phone);
}

function toMysqlDate(isoString) {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return null;
  const pad = value => String(value).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function normalizeVendorId(value) {
  return /^VND\d+$/.test(String(value || '')) ? String(value) : '';
}

async function ensureTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users_auth (
      id INT AUTO_INCREMENT PRIMARY KEY,
      phone VARCHAR(20) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      otp VARCHAR(10) NOT NULL,
      location_address VARCHAR(255) NOT NULL,
      location_latitude VARCHAR(64) DEFAULT '',
      location_longitude VARCHAR(64) DEFAULT '',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendors_auth (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendor_id VARCHAR(20) UNIQUE,
      full_name VARCHAR(255) NOT NULL,
      business_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(20) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      city VARCHAR(120) NOT NULL,
      address VARCHAR(255) DEFAULT '',
      location_address VARCHAR(255) NOT NULL,
      location_latitude VARCHAR(64) DEFAULT '',
      location_longitude VARCHAR(64) DEFAULT '',
      status VARCHAR(40) NOT NULL DEFAULT 'pending',
      document_status VARCHAR(40) NOT NULL DEFAULT 'pending',
      vendor_folder VARCHAR(255) DEFAULT '',
      profile_path VARCHAR(255) DEFAULT '',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getNextVendorIdGenerator(pool) {
  const [rows] = await pool.query('SELECT vendor_id FROM vendors_auth WHERE vendor_id IS NOT NULL AND vendor_id != ""');
  const used = new Set();
  let max = 0;

  rows.forEach(row => {
    const value = normalizeVendorId(row.vendor_id);
    if (!value) return;
    used.add(value);
    const n = Number(value.replace('VND', '')) || 0;
    if (n > max) max = n;
  });

  return {
    reserve(requestedId) {
      const clean = normalizeVendorId(requestedId);
      if (clean && !used.has(clean)) {
        used.add(clean);
        const n = Number(clean.replace('VND', '')) || 0;
        if (n > max) max = n;
        return clean;
      }
      max += 1;
      const generated = 'VND' + String(max).padStart(5, '0');
      used.add(generated);
      return generated;
    }
  };
}

function readXmlIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

async function migrate() {
  const cfg = getDbConfig();
  assertDbConfig(cfg);

  const pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  try {
    await ensureTables(pool);

    const users = parseUsers(readXmlIfExists(USERS_XML));
    let usersUpserted = 0;
    for (const user of users) {
      await pool.query(
        `INSERT INTO users_auth
          (phone, password, otp, location_address, location_latitude, location_longitude, created_at)
         VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, NOW()))
         ON DUPLICATE KEY UPDATE
          password = VALUES(password),
          otp = VALUES(otp),
          location_address = VALUES(location_address),
          location_latitude = VALUES(location_latitude),
          location_longitude = VALUES(location_longitude)`,
        [
          user.phone,
          user.password || '',
          user.otp || '',
          user.locationAddress || '',
          user.locationLatitude || '',
          user.locationLongitude || '',
          toMysqlDate(user.createdAt)
        ]
      );
      usersUpserted += 1;
    }

    const vendorMap = new Map();
    [MASTER_VENDORS_XML, LEGACY_VENDORS_XML].forEach(filePath => {
      const vendors = parseVendors(readXmlIfExists(filePath));
      vendors.forEach(vendor => {
        if (!vendor.phone) return;
        if (!vendorMap.has(vendor.phone)) {
          vendorMap.set(vendor.phone, vendor);
          return;
        }
        const existing = vendorMap.get(vendor.phone);
        vendorMap.set(vendor.phone, {
          ...existing,
          ...vendor,
          vendorId: existing.vendorId || vendor.vendorId,
          createdAt: existing.createdAt || vendor.createdAt
        });
      });
    });

    const vendorIdGenerator = await getNextVendorIdGenerator(pool);
    let vendorsUpserted = 0;

    for (const vendor of vendorMap.values()) {
      const safeVendorId = vendorIdGenerator.reserve(vendor.vendorId);
      await pool.query(
        `INSERT INTO vendors_auth
          (vendor_id, full_name, business_name, email, phone, password, city, address, location_address, location_latitude, location_longitude, status, document_status, vendor_folder, profile_path, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()))
         ON DUPLICATE KEY UPDATE
          vendor_id = VALUES(vendor_id),
          full_name = VALUES(full_name),
          business_name = VALUES(business_name),
          email = VALUES(email),
          password = VALUES(password),
          city = VALUES(city),
          address = VALUES(address),
          location_address = VALUES(location_address),
          location_latitude = VALUES(location_latitude),
          location_longitude = VALUES(location_longitude),
          status = VALUES(status),
          document_status = VALUES(document_status),
          vendor_folder = VALUES(vendor_folder),
          profile_path = VALUES(profile_path)`,
        [
          safeVendorId,
          vendor.fullName || '',
          vendor.businessName || '',
          vendor.email || '',
          vendor.phone,
          vendor.password || '',
          vendor.city || '',
          vendor.address || '',
          vendor.locationAddress || '',
          vendor.locationLatitude || '',
          vendor.locationLongitude || '',
          vendor.status || 'pending',
          vendor.documentStatus || 'pending',
          vendor.vendorFolder || '',
          vendor.profilePath || '',
          toMysqlDate(vendor.createdAt)
        ]
      );
      vendorsUpserted += 1;
    }

    console.log(`Users migrated/upserted: ${usersUpserted}`);
    console.log(`Vendors migrated/upserted: ${vendorsUpserted}`);
  } finally {
    await pool.end();
  }
}

migrate()
  .then(() => {
    console.log('XML -> MySQL migration completed successfully.');
    process.exit(0);
  })
  .catch(err => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  });
