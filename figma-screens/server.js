const http = require('http');
const fs = require('fs');
const path = require('path');
let mysql = null;
try {
  mysql = require('mysql2/promise');
} catch (err) {
  mysql = null;
}

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const MASTER_VENDORS_XML_PATH = path.join(ROOT, 'data', 'master', 'vendors.xml');
const LEGACY_VENDORS_XML_PATH = path.join(ROOT, 'data', 'vendors.xml');
const MASTER_PRODUCTS_XML_PATH = path.join(ROOT, 'data', 'master', 'master_products.xml');
const MASTER_PRODUCT_IMAGES_DIR = path.join(ROOT, 'data', 'master', 'product_images');
const VENDORS_ROOT = path.join(ROOT, 'data', 'vendors');
const USERS_ROOT = path.join(ROOT, 'data', 'users');
const DEFAULT_USER_AVATAR = 'assets/images/default-user-avatar.svg';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

const ORDER_STATUSES = ['pending', 'accepted', 'rejected', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
let authDbPool = null;

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeFolderName(value) {
  return String(value || '')
    .trim()
    .replace(/[^\w\- ]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'vendor';
}

function sanitizeFileName(fileName) {
  const ext = path.extname(String(fileName || ''));
  const base = path.basename(String(fileName || ''), ext);
  const safeBase = sanitizeFolderName(base);
  const safeExt = ext.toLowerCase().replace(/[^\w.]/g, '');
  return `${safeBase || 'file'}${safeExt}`;
}

function getTagValue(xml, tagName, fallback = '') {
  const match = xml.match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`));
  return match ? match[1] : fallback;
}

function normalizeStatus(value) {
  const status = String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
  return ORDER_STATUSES.includes(status) ? status : 'pending';
}

function displayOrderStatus(status) {
  return String(status || 'pending')
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readJsonBody(req, maxSize = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > maxSize) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function getDbConfig() {
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 8889),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD != null ? process.env.DB_PASSWORD : 'root',
    database: process.env.DB_NAME || 'ajeeb_platform'
  };
}

function isDbConfigured() {
  const cfg = getDbConfig();
  return Boolean(cfg.user && cfg.database);
}

async function ensureColumnExists(pool, tableName, columnName, definitionSql) {
  const cfg = getDbConfig();
  const [rows] = await pool.query(
    `SELECT 1
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
      LIMIT 1`,
    [cfg.database, tableName, columnName]
  );
  if (rows.length) return;
  await pool.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definitionSql}`);
}

async function getAuthDbPool() {
  if (!mysql) {
    throw new Error('mysql2 package not installed. Run: npm install mysql2');
  }
  if (!isDbConfigured()) {
    throw new Error('MySQL config missing. Set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME');
  }
  if (!authDbPool) {
    const cfg = getDbConfig();
    authDbPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }
  return authDbPool;
}

async function ensureAuthTables() {
  const pool = await getAuthDbPool();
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
    CREATE TABLE IF NOT EXISTS user_profiles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      phone VARCHAR(20) NOT NULL UNIQUE,
      full_name VARCHAR(255) DEFAULT '',
      email VARCHAR(255) DEFAULT '',
      address VARCHAR(255) DEFAULT '',
      city VARCHAR(120) DEFAULT '',
      avatar_url VARCHAR(500) DEFAULT '',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_addresses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      phone VARCHAR(20) NOT NULL,
      address_tag VARCHAR(80) NOT NULL,
      address_line VARCHAR(255) NOT NULL,
      latitude VARCHAR(64) DEFAULT '',
      longitude VARCHAR(64) DEFAULT '',
      is_default TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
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
      delivery_radius_km INT NOT NULL DEFAULT 10,
      status VARCHAR(40) NOT NULL DEFAULT 'pending',
      document_status VARCHAR(40) NOT NULL DEFAULT 'pending',
      vendor_folder VARCHAR(255) DEFAULT '',
      profile_path VARCHAR(255) DEFAULT '',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_profiles (
      vendor_id VARCHAR(20) PRIMARY KEY,
      shop_name VARCHAR(255) DEFAULT '',
      phone VARCHAR(20) DEFAULT '',
      address VARCHAR(255) DEFAULT '',
      location VARCHAR(255) DEFAULT '',
      logo_path VARCHAR(255) DEFAULT '',
      national_id_path VARCHAR(255) DEFAULT '',
      shop_registration_path VARCHAR(255) DEFAULT '',
      verification_status VARCHAR(40) DEFAULT 'pending',
      admin_note TEXT,
      last_updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await ensureColumnExists(pool, 'vendors_auth', 'delivery_radius_km', 'INT NOT NULL DEFAULT 10');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(100) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(60) NOT NULL DEFAULT 'super_admin',
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS locations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      location_code VARCHAR(30) UNIQUE,
      location_name VARCHAR(120) NOT NULL UNIQUE,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category_code VARCHAR(30) UNIQUE,
      category_name VARCHAR(120) NOT NULL UNIQUE,
      category_description VARCHAR(255) DEFAULT '',
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_master_products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_code VARCHAR(40) UNIQUE,
      product_name VARCHAR(255) NOT NULL,
      product_description TEXT,
      category_name VARCHAR(120) NOT NULL,
      image_path VARCHAR(255) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [adminRows] = await pool.query('SELECT id FROM admin_users WHERE username = ? LIMIT 1', ['admin']);
  if (!adminRows.length) {
    await pool.query(
      'INSERT INTO admin_users (username, password, role, is_active) VALUES (?, ?, ?, 1)',
      ['admin', 'Admin@123', 'super_admin']
    );
  }
}

function ensureMasterVendorsXmlFile() {
  if (!fs.existsSync(MASTER_VENDORS_XML_PATH)) {
    fs.mkdirSync(path.dirname(MASTER_VENDORS_XML_PATH), { recursive: true });
    fs.writeFileSync(MASTER_VENDORS_XML_PATH, '<?xml version="1.0" encoding="UTF-8"?>\n<vendors>\n</vendors>\n');
  }
}

function ensureMasterProductsXmlFile() {
  fs.mkdirSync(path.dirname(MASTER_PRODUCTS_XML_PATH), { recursive: true });
  fs.mkdirSync(MASTER_PRODUCT_IMAGES_DIR, { recursive: true });

  if (!fs.existsSync(MASTER_PRODUCTS_XML_PATH)) {
    const content = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<masterProducts>',
      '  <product>',
      '    <productId>MP1001</productId>',
      '    <name>Rice 5kg</name>',
      '    <description>Premium long grain rice 5kg bag</description>',
      '    <category>Groceries</category>',
      '    <basePrice>38</basePrice>',
      '    <imagePath>data/master/product_images/rice_5kg.png</imagePath>',
      '  </product>',
      '  <product>',
      '    <productId>MP1002</productId>',
      '    <name>Sunflower Oil 1L</name>',
      '    <description>Refined sunflower oil</description>',
      '    <category>Groceries</category>',
      '    <basePrice>16</basePrice>',
      '    <imagePath>data/master/product_images/sunflower_oil_1l.png</imagePath>',
      '  </product>',
      '  <product>',
      '    <productId>MP1003</productId>',
      '    <name>Brown Bread</name>',
      '    <description>Whole wheat sliced bread</description>',
      '    <category>Bakery</category>',
      '    <basePrice>5</basePrice>',
      '    <imagePath>data/master/product_images/brown_bread.png</imagePath>',
      '  </product>',
      '</masterProducts>',
      ''
    ].join('\n');
    fs.writeFileSync(MASTER_PRODUCTS_XML_PATH, content, 'utf8');
  }
}

function getVendorRoot(vendorId) {
  return path.join(VENDORS_ROOT, vendorId);
}

function getUserRoot(phone) {
  const folder = sanitizeFolderName(String(phone || '').replace(/\+/g, ''));
  return path.join(USERS_ROOT, folder || 'user');
}

function ensureUserAssetsDir(phone) {
  const root = getUserRoot(phone);
  fs.mkdirSync(root, { recursive: true });
  return root;
}

function getVendorFile(vendorId, fileName) {
  return path.join(getVendorRoot(vendorId), fileName);
}

function createVendorStructure(vendorId, businessName) {
  fs.mkdirSync(VENDORS_ROOT, { recursive: true });
  const vendorRootFolder = path.join(VENDORS_ROOT, vendorId);
  const documentsFolder = path.join(vendorRootFolder, 'documents');
  const imagesFolder = path.join(vendorRootFolder, 'images');
  const reportsFolder = path.join(vendorRootFolder, 'reports');
  const analyticsFolder = path.join(vendorRootFolder, 'analytics');

  fs.mkdirSync(vendorRootFolder, { recursive: true });
  fs.mkdirSync(documentsFolder, { recursive: true });
  fs.mkdirSync(imagesFolder, { recursive: true });
  fs.mkdirSync(reportsFolder, { recursive: true });
  fs.mkdirSync(analyticsFolder, { recursive: true });

  return {
    vendorRootFolderName: sanitizeFolderName(businessName),
    vendorRootFolder,
    documentsFolder,
    imagesFolder,
    reportsFolder,
    analyticsFolder
  };
}

function writeVendorTemplateXmlFiles(vendorStructure) {
  const templates = {
    'products.xml': '<?xml version="1.0" encoding="UTF-8"?>\n<products>\n</products>\n',
    'orders.xml': '<?xml version="1.0" encoding="UTF-8"?>\n<orders>\n</orders>\n',
    'sales.xml': '<?xml version="1.0" encoding="UTF-8"?>\n<sales>\n</sales>\n'
  };

  Object.entries(templates).forEach(([fileName, content]) => {
    const fullPath = path.join(vendorStructure.vendorRootFolder, fileName);
    if (!fs.existsSync(fullPath)) {
      fs.writeFileSync(fullPath, content, 'utf8');
    }
  });
}

function ensureVendorOpsFiles(vendorId, businessName = '') {
  const structure = createVendorStructure(vendorId, businessName);
  writeVendorTemplateXmlFiles(structure);
  const profilePath = getVendorFile(vendorId, 'profile.xml');
  if (!fs.existsSync(profilePath)) {
    const profileXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<vendorProfile>',
      `  <vendorId>${escapeXml(vendorId)}</vendorId>`,
      `  <shopName>${escapeXml(businessName)}</shopName>`,
      '  <phone></phone>',
      '  <address></address>',
      '  <location></location>',
      '  <documents>',
      '    <nationalIdPath></nationalIdPath>',
      '    <shopRegistrationPath></shopRegistrationPath>',
      '    <verificationStatus>pending</verificationStatus>',
      '    <adminNote></adminNote>',
      '  </documents>',
      '  <logoPath></logoPath>',
      `  <lastUpdated>${escapeXml(new Date().toISOString())}</lastUpdated>`,
      '</vendorProfile>',
      ''
    ].join('\n');
    fs.writeFileSync(profilePath, profileXml, 'utf8');
  }
}

function getFileExtension(fileName, mimeType) {
  const ext = path.extname(String(fileName || '')).toLowerCase();
  if (ext) return ext;
  if (mimeType === 'application/pdf') return '.pdf';
  if (mimeType === 'image/png') return '.png';
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') return '.jpg';
  return '.bin';
}

function saveVendorFiles(vendorStructure, files) {
  return files.map(file => {
    const decoded = Buffer.from(String(file.base64 || ''), 'base64');
    if (!decoded.length) throw new Error(`Invalid document payload for ${file.field}`);
    if (decoded.length > 5 * 1024 * 1024) throw new Error(`File too large for ${file.field}. Max 5MB.`);

    const targetFolder = file.field === 'vendorLogo' ? vendorStructure.imagesFolder : vendorStructure.documentsFolder;
    const defaultName = file.field === 'nationalId'
      ? `national_id${getFileExtension(file.fileName, file.mimeType)}`
      : file.field === 'shopRegistration'
        ? `shop_registration${getFileExtension(file.fileName, file.mimeType)}`
        : sanitizeFileName(file.fileName);

    const savedName = defaultName || sanitizeFileName(file.fileName);
    const savedPath = path.join(targetFolder, savedName);
    fs.writeFileSync(savedPath, decoded);
    return {
      field: file.field,
      originalName: file.fileName,
      savedName,
      relativePath: path.relative(ROOT, savedPath).replace(/\\/g, '/')
    };
  });
}

function writeVendorProfileXml(vendor, vendorStructure, savedFiles) {
  const nationalId = savedFiles.find(file => file.field === 'nationalId');
  const shopRegistration = savedFiles.find(file => file.field === 'shopRegistration');
  const logo = savedFiles.find(file => file.field === 'vendorLogo');

  const profileXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<vendorProfile>',
    `  <vendorId>${escapeXml(vendor.vendorId)}</vendorId>`,
    `  <fullName>${escapeXml(vendor.fullName)}</fullName>`,
    `  <businessName>${escapeXml(vendor.businessName)}</businessName>`,
    `  <shopName>${escapeXml(vendor.businessName)}</shopName>`,
    `  <email>${escapeXml(vendor.email)}</email>`,
    `  <phone>${escapeXml(vendor.phone)}</phone>`,
    `  <city>${escapeXml(vendor.city)}</city>`,
    `  <address>${escapeXml(vendor.address)}</address>`,
    `  <location>${escapeXml(vendor.location.address || '')}</location>`,
    '  <coordinates>',
    `    <latitude>${escapeXml(vendor.location.latitude || '')}</latitude>`,
    `    <longitude>${escapeXml(vendor.location.longitude || '')}</longitude>`,
    '  </coordinates>',
    '  <documents>',
    `    <nationalIdPath>${escapeXml(nationalId ? nationalId.relativePath : '')}</nationalIdPath>`,
    `    <shopRegistrationPath>${escapeXml(shopRegistration ? shopRegistration.relativePath : '')}</shopRegistrationPath>`,
    '    <verificationStatus>pending</verificationStatus>',
    '    <adminNote></adminNote>',
    '  </documents>',
    `  <logoPath>${escapeXml(logo ? logo.relativePath : '')}</logoPath>`,
    '  <status>pending</status>',
    `  <createdAt>${escapeXml(new Date().toISOString())}</createdAt>`,
    `  <lastUpdated>${escapeXml(new Date().toISOString())}</lastUpdated>`,
    '</vendorProfile>',
    ''
  ].join('\n');

  fs.writeFileSync(path.join(vendorStructure.vendorRootFolder, 'profile.xml'), profileXml, 'utf8');
}

async function vendorExistsByPhone(phone) {
  const pool = await getAuthDbPool();
  const [rows] = await pool.query('SELECT id FROM vendors_auth WHERE phone = ? LIMIT 1', [phone]);
  return rows.length > 0;
}

function readVendorsFromXmlFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const xml = fs.readFileSync(filePath, 'utf8');
  const vendorBlocks = xml.match(/<vendor>[\s\S]*?<\/vendor>/g) || [];
  return vendorBlocks.map(block => {
    const locationBlock = block.match(/<location>([\s\S]*?)<\/location>/);
    const locationXml = locationBlock ? locationBlock[1] : '';
    const vendorId = getTagValue(block, 'vendorId');
    return {
      vendorId,
      fullName: getTagValue(block, 'fullName'),
      shopName: getTagValue(block, 'shopName') || getTagValue(block, 'businessName'),
      businessName: getTagValue(block, 'businessName') || getTagValue(block, 'shopName'),
      email: getTagValue(block, 'email'),
      phone: getTagValue(block, 'phone'),
      password: getTagValue(block, 'password'),
      city: getTagValue(block, 'city') || getTagValue(block, 'location'),
      address: getTagValue(block, 'address') || getTagValue(locationXml, 'address') || getTagValue(block, 'location'),
      vendorFolder: getTagValue(block, 'vendorFolder') || `data/vendors/${vendorId}`,
      profilePath: getTagValue(block, 'profilePath') || `data/vendors/${vendorId}/profile.xml`,
      status: getTagValue(block, 'status') || 'pending',
      documentStatus: getTagValue(block, 'documentStatus') || 'pending'
    };
  });
}

function readVendors() {
  ensureMasterVendorsXmlFile();
  const vendors = readVendorsFromXmlFile(MASTER_VENDORS_XML_PATH);
  if (vendors.length) return vendors;
  return readVendorsFromXmlFile(LEGACY_VENDORS_XML_PATH);
}

function getVendorById(vendorId) {
  return readVendors().find(v => v.vendorId === vendorId);
}

function getVendorByPhone(phone) {
  return readVendors().find(v => v.phone === phone);
}

async function getUserAuthByPhone(phone) {
  const pool = await getAuthDbPool();
  const [rows] = await pool.query(
    'SELECT phone, password, otp FROM users_auth WHERE phone = ? LIMIT 1',
    [phone]
  );
  return rows[0] || null;
}

async function insertUserAuthRecord({ phone, password, otp, location }) {
  const pool = await getAuthDbPool();
  await pool.query(
    `INSERT INTO users_auth
      (phone, password, otp, location_address, location_latitude, location_longitude)
      VALUES (?, ?, ?, ?, ?, ?)`,
    [
      phone,
      password,
      otp,
      location.address || '',
      location.latitude || '',
      location.longitude || ''
    ]
  );
}

async function upsertUserProfileRecord({ phone, fullName, email, address, city, avatarUrl }) {
  const pool = await getAuthDbPool();
  await pool.query(
    `INSERT INTO user_profiles (phone, full_name, email, address, city, avatar_url)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       full_name = VALUES(full_name),
       email = VALUES(email),
       address = VALUES(address),
       city = VALUES(city),
       avatar_url = VALUES(avatar_url)`,
    [
      phone,
      fullName || '',
      email || '',
      address || '',
      city || '',
      avatarUrl || ''
    ]
  );
}

async function getUserProfileByPhone(phone) {
  const pool = await getAuthDbPool();
  const [users] = await pool.query(
    'SELECT phone, location_address AS locationAddress FROM users_auth WHERE phone = ? LIMIT 1',
    [phone]
  );
  const user = users[0] || null;
  if (!user) return null;

  const [profiles] = await pool.query(
    `SELECT phone, full_name AS fullName, email, address, city, avatar_url AS avatarUrl,
            created_at AS createdAt, updated_at AS updatedAt
       FROM user_profiles
      WHERE phone = ? LIMIT 1`,
    [phone]
  );
  const profile = profiles[0] || {};
  return {
    phone: user.phone,
    fullName: profile.fullName || '',
    email: profile.email || '',
    address: profile.address || user.locationAddress || '',
    city: profile.city || '',
    avatarUrl: profile.avatarUrl || DEFAULT_USER_AVATAR,
    createdAt: profile.createdAt || '',
    updatedAt: profile.updatedAt || ''
  };
}

async function listUserAddresses(phone) {
  const pool = await getAuthDbPool();
  const [rows] = await pool.query(
    `SELECT id, phone, address_tag AS tag, address_line AS address,
            latitude, longitude, is_default AS isDefault,
            created_at AS createdAt, updated_at AS updatedAt
       FROM user_addresses
      WHERE phone = ?
      ORDER BY is_default DESC, id DESC`,
    [phone]
  );
  return rows;
}

async function upsertUserAddress({ id, phone, tag, address, latitude, longitude, isDefault }) {
  const pool = await getAuthDbPool();
  if (Number(isDefault) === 1) {
    await pool.query('UPDATE user_addresses SET is_default = 0 WHERE phone = ?', [phone]);
  }
  if (id) {
    await pool.query(
      `UPDATE user_addresses
          SET address_tag = ?, address_line = ?, latitude = ?, longitude = ?, is_default = ?
        WHERE id = ? AND phone = ?`,
      [tag, address, latitude || '', longitude || '', Number(isDefault) ? 1 : 0, id, phone]
    );
  } else {
    await pool.query(
      `INSERT INTO user_addresses
        (phone, address_tag, address_line, latitude, longitude, is_default)
        VALUES (?, ?, ?, ?, ?, ?)`,
      [phone, tag, address, latitude || '', longitude || '', Number(isDefault) ? 1 : 0]
    );
  }
}

async function deleteUserAddressById({ id, phone }) {
  const pool = await getAuthDbPool();
  await pool.query('DELETE FROM user_addresses WHERE id = ? AND phone = ?', [id, phone]);
}

async function insertVendorAuthRecord(payload) {
  const pool = await getAuthDbPool();
  const [result] = await pool.query(
    `INSERT INTO vendors_auth
      (vendor_id, full_name, business_name, email, phone, password, city, address, location_address, location_latitude, location_longitude, delivery_radius_km, status, document_status)
      VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending')`,
    [
      payload.fullName,
      payload.businessName,
      payload.email,
      payload.phone,
      payload.password,
      payload.city,
      payload.address || '',
      payload.location.address || '',
      payload.location.latitude || '',
      payload.location.longitude || '',
      payload.deliveryRadiusKm
    ]
  );
  const vendorId = 'VND' + String(result.insertId).padStart(5, '0');
  await pool.query('UPDATE vendors_auth SET vendor_id = ? WHERE id = ?', [vendorId, result.insertId]);
  return vendorId;
}

async function updateVendorAuthPaths(vendorId, vendorFolder, profilePath) {
  const pool = await getAuthDbPool();
  await pool.query(
    'UPDATE vendors_auth SET vendor_folder = ?, profile_path = ? WHERE vendor_id = ?',
    [vendorFolder, profilePath, vendorId]
  );
}

async function upsertVendorProfileRecord(profile) {
  const pool = await getAuthDbPool();
  await pool.query(
    `INSERT INTO vendor_profiles
      (vendor_id, shop_name, phone, address, location, logo_path, national_id_path, shop_registration_path, verification_status, admin_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      shop_name = VALUES(shop_name),
      phone = VALUES(phone),
      address = VALUES(address),
      location = VALUES(location),
      logo_path = VALUES(logo_path),
      national_id_path = VALUES(national_id_path),
      shop_registration_path = VALUES(shop_registration_path),
      verification_status = VALUES(verification_status),
      admin_note = VALUES(admin_note)`,
    [
      profile.vendorId,
      profile.shopName || '',
      profile.phone || '',
      profile.address || '',
      profile.location || '',
      profile.logoPath || '',
      profile.nationalIdPath || '',
      profile.shopRegistrationPath || '',
      profile.verificationStatus || 'pending',
      profile.adminNote || ''
    ]
  );
}

async function getVendorAuthByPhone(phone) {
  const pool = await getAuthDbPool();
  const [rows] = await pool.query(
    `SELECT vendor_id AS vendorId, business_name AS businessName, password, delivery_radius_km AS deliveryRadiusKm, document_status AS documentStatus
      FROM vendors_auth WHERE phone = ? LIMIT 1`,
    [phone]
  );
  return rows[0] || null;
}

async function getVendorAuthById(vendorId) {
  const pool = await getAuthDbPool();
  const [rows] = await pool.query(
    `SELECT vendor_id AS vendorId, business_name AS businessName, phone, city, address, location_address AS locationAddress, location_latitude AS locationLatitude, location_longitude AS locationLongitude, delivery_radius_km AS deliveryRadiusKm, document_status AS documentStatus
      FROM vendors_auth WHERE vendor_id = ? LIMIT 1`,
    [vendorId]
  );
  return rows[0] || null;
}

async function listVendorsFromDb(filters = {}) {
  const pool = await getAuthDbPool();
  const where = [];
  const params = [];

  if (filters.status) {
    where.push('status = ?');
    params.push(filters.status);
  }
  if (filters.location) {
    where.push('(city = ? OR location_address LIKE ?)');
    params.push(filters.location, `%${filters.location}%`);
  }
  if (filters.search) {
    where.push('(vendor_id LIKE ? OR full_name LIKE ? OR business_name LIKE ? OR phone LIKE ?)');
    const q = `%${filters.search}%`;
    params.push(q, q, q, q);
  }

  const sql = `
    SELECT vendor_id AS vendorId, full_name AS fullName, business_name AS businessName, email, phone, city, address,
           location_address AS locationAddress, location_latitude AS locationLatitude, location_longitude AS locationLongitude,
           delivery_radius_km AS deliveryRadiusKm, status, document_status AS documentStatus, created_at AS createdAt
    FROM vendors_auth
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY created_at DESC
  `;
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function getAdminUser(username) {
  const pool = await getAuthDbPool();
  const [rows] = await pool.query(
    'SELECT id, username, password, role, is_active AS isActive FROM admin_users WHERE username = ? LIMIT 1',
    [username]
  );
  return rows[0] || null;
}

function readXmlCollection(filePath, itemTag, mapper) {
  if (!fs.existsSync(filePath)) return [];
  const xml = fs.readFileSync(filePath, 'utf8');
  const itemBlocks = xml.match(new RegExp(`<${itemTag}>[\\s\\S]*?</${itemTag}>`, 'g')) || [];
  return itemBlocks.map(mapper);
}

function writeXmlCollection(filePath, rootTag, itemTag, items, toXmlItem) {
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${rootTag}>`,
    ...items.map(item => toXmlItem(itemTag, item)),
    `</${rootTag}>`,
    ''
  ].join('\n');
  fs.writeFileSync(filePath, xml, 'utf8');
}

function readVendorProducts(vendorId) {
  ensureVendorOpsFiles(vendorId);
  const filePath = getVendorFile(vendorId, 'products.xml');
  return readXmlCollection(filePath, 'product', block => ({
    productId: getTagValue(block, 'productId'),
    name: getTagValue(block, 'name'),
    description: getTagValue(block, 'description'),
    price: Number(getTagValue(block, 'price') || 0),
    discount: Number(getTagValue(block, 'discount') || 0),
    stock: Number(getTagValue(block, 'stock') || 0),
    availability: getTagValue(block, 'availability') || 'In Stock',
    imagePath: getTagValue(block, 'imagePath'),
    category: getTagValue(block, 'category') || 'General',
    source: getTagValue(block, 'source') || 'custom',
    createdAt: getTagValue(block, 'createdAt'),
    updatedAt: getTagValue(block, 'updatedAt')
  }));
}

function writeVendorProducts(vendorId, products) {
  ensureVendorOpsFiles(vendorId);
  const filePath = getVendorFile(vendorId, 'products.xml');
  writeXmlCollection(filePath, 'products', 'product', products, (tag, item) => [
    `  <${tag}>`,
    `    <productId>${escapeXml(item.productId)}</productId>`,
    `    <name>${escapeXml(item.name)}</name>`,
    `    <description>${escapeXml(item.description)}</description>`,
    `    <price>${escapeXml(item.price)}</price>`,
    `    <discount>${escapeXml(item.discount || 0)}</discount>`,
    `    <stock>${escapeXml(item.stock)}</stock>`,
    `    <availability>${escapeXml(item.availability || 'In Stock')}</availability>`,
    `    <imagePath>${escapeXml(item.imagePath || '')}</imagePath>`,
    `    <category>${escapeXml(item.category || 'General')}</category>`,
    `    <source>${escapeXml(item.source || 'custom')}</source>`,
    `    <createdAt>${escapeXml(item.createdAt || new Date().toISOString())}</createdAt>`,
    `    <updatedAt>${escapeXml(item.updatedAt || new Date().toISOString())}</updatedAt>`,
    `  </${tag}>`
  ].join('\n'));
}

function seedVendorOrders(vendorId) {
  const filePath = getVendorFile(vendorId, 'orders.xml');
  if (!fs.existsSync(filePath)) return;
  const current = readVendorOrders(vendorId, false);
  if (current.length) return;

  const now = new Date();
  const sampleOrders = [
    {
      orderId: `AJB-${now.getFullYear()}-${vendorId}-001`,
      customerName: 'Aisha Khan',
      customerPhone: '+966512345678',
      customerAddress: 'Riyadh - Al Olaya',
      cod: 'Yes',
      total: 92,
      status: 'pending',
      vendorNote: '',
      dateTime: now.toISOString(),
      items: [
        { productId: 'MP1001', productName: 'Rice 5kg', qty: 2, price: 38 },
        { productId: 'MP1003', productName: 'Brown Bread', qty: 2, price: 8 }
      ]
    },
    {
      orderId: `AJB-${now.getFullYear()}-${vendorId}-002`,
      customerName: 'Fahad Ali',
      customerPhone: '+966598765432',
      customerAddress: 'Riyadh - Al Malaz',
      cod: 'Yes',
      total: 64,
      status: 'delivered',
      vendorNote: '',
      dateTime: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
      items: [
        { productId: 'MP1002', productName: 'Sunflower Oil 1L', qty: 4, price: 16 }
      ]
    }
  ];

  writeVendorOrders(vendorId, sampleOrders);
}

function readVendorOrders(vendorId, seedIfEmpty = true) {
  ensureVendorOpsFiles(vendorId);
  if (seedIfEmpty) seedVendorOrders(vendorId);
  const filePath = getVendorFile(vendorId, 'orders.xml');
  return readXmlCollection(filePath, 'order', block => {
    const itemsBlock = block.match(/<items>([\s\S]*?)<\/items>/);
    const itemXml = itemsBlock ? itemsBlock[1] : '';
    const items = (itemXml.match(/<item>[\s\S]*?<\/item>/g) || []).map(item => ({
      productId: getTagValue(item, 'productId'),
      productName: getTagValue(item, 'productName'),
      qty: Number(getTagValue(item, 'qty') || 0),
      price: Number(getTagValue(item, 'price') || 0)
    }));

    return {
      orderId: getTagValue(block, 'orderId'),
      customerName: getTagValue(block, 'customerName'),
      customerPhone: getTagValue(block, 'customerPhone'),
      customerAddress: getTagValue(block, 'customerAddress'),
      cod: getTagValue(block, 'cod') || 'Yes',
      total: Number(getTagValue(block, 'total') || 0),
      status: normalizeStatus(getTagValue(block, 'status') || 'pending'),
      vendorNote: getTagValue(block, 'vendorNote'),
      dateTime: getTagValue(block, 'dateTime') || new Date().toISOString(),
      items
    };
  });
}

function writeVendorOrders(vendorId, orders) {
  ensureVendorOpsFiles(vendorId);
  const filePath = getVendorFile(vendorId, 'orders.xml');
  writeXmlCollection(filePath, 'orders', 'order', orders, (tag, item) => {
    const itemsXml = (Array.isArray(item.items) ? item.items : []).map(orderItem => [
      '      <item>',
      `        <productId>${escapeXml(orderItem.productId || '')}</productId>`,
      `        <productName>${escapeXml(orderItem.productName || '')}</productName>`,
      `        <qty>${escapeXml(orderItem.qty || 0)}</qty>`,
      `        <price>${escapeXml(orderItem.price || 0)}</price>`,
      '      </item>'
    ].join('\n')).join('\n');

    return [
      `  <${tag}>`,
      `    <orderId>${escapeXml(item.orderId)}</orderId>`,
      `    <customerName>${escapeXml(item.customerName || '')}</customerName>`,
      `    <customerPhone>${escapeXml(item.customerPhone || '')}</customerPhone>`,
      `    <customerAddress>${escapeXml(item.customerAddress || '')}</customerAddress>`,
      `    <cod>${escapeXml(item.cod || 'Yes')}</cod>`,
      `    <total>${escapeXml(item.total || 0)}</total>`,
      `    <status>${escapeXml(normalizeStatus(item.status))}</status>`,
      `    <vendorNote>${escapeXml(item.vendorNote || '')}</vendorNote>`,
      `    <dateTime>${escapeXml(item.dateTime || new Date().toISOString())}</dateTime>`,
      '    <items>',
      itemsXml,
      '    </items>',
      `  </${tag}>`
    ].join('\n');
  });
}

function readVendorProfile(vendorId) {
  ensureVendorOpsFiles(vendorId);
  const vendor = getVendorById(vendorId);
  const profilePath = getVendorFile(vendorId, 'profile.xml');
  const profileXml = fs.existsSync(profilePath) ? fs.readFileSync(profilePath, 'utf8') : '';
  const docsBlock = profileXml.match(/<documents>([\s\S]*?)<\/documents>/);
  const docsXml = docsBlock ? docsBlock[1] : '';

  return {
    vendorId,
    shopName: getTagValue(profileXml, 'shopName') || getTagValue(profileXml, 'businessName') || (vendor ? vendor.shopName : ''),
    phone: getTagValue(profileXml, 'phone') || (vendor ? vendor.phone : ''),
    address: getTagValue(profileXml, 'address') || (vendor ? vendor.address : ''),
    location: getTagValue(profileXml, 'location') || (vendor ? vendor.city : ''),
    logoPath: getTagValue(profileXml, 'logoPath'),
    documents: {
      nationalIdPath: getTagValue(docsXml, 'nationalIdPath'),
      shopRegistrationPath: getTagValue(docsXml, 'shopRegistrationPath'),
      verificationStatus: getTagValue(docsXml, 'verificationStatus') || (vendor ? vendor.documentStatus : 'pending'),
      adminNote: getTagValue(docsXml, 'adminNote')
    },
    lastUpdated: getTagValue(profileXml, 'lastUpdated') || new Date().toISOString()
  };
}

function writeVendorProfile(vendorId, profile) {
  ensureVendorOpsFiles(vendorId);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<vendorProfile>',
    `  <vendorId>${escapeXml(vendorId)}</vendorId>`,
    `  <shopName>${escapeXml(profile.shopName || '')}</shopName>`,
    `  <phone>${escapeXml(profile.phone || '')}</phone>`,
    `  <address>${escapeXml(profile.address || '')}</address>`,
    `  <location>${escapeXml(profile.location || '')}</location>`,
    `  <logoPath>${escapeXml(profile.logoPath || '')}</logoPath>`,
    '  <documents>',
    `    <nationalIdPath>${escapeXml(profile.documents.nationalIdPath || '')}</nationalIdPath>`,
    `    <shopRegistrationPath>${escapeXml(profile.documents.shopRegistrationPath || '')}</shopRegistrationPath>`,
    `    <verificationStatus>${escapeXml(profile.documents.verificationStatus || 'pending')}</verificationStatus>`,
    `    <adminNote>${escapeXml(profile.documents.adminNote || '')}</adminNote>`,
    '  </documents>',
    `  <lastUpdated>${escapeXml(new Date().toISOString())}</lastUpdated>`,
    '</vendorProfile>',
    ''
  ].join('\n');

  fs.writeFileSync(getVendorFile(vendorId, 'profile.xml'), xml, 'utf8');
}

function saveVendorImage(vendorId, base64Payload, originalName) {
  ensureVendorOpsFiles(vendorId);
  const buffer = Buffer.from(String(base64Payload || ''), 'base64');
  if (!buffer.length) throw new Error('Invalid image payload');
  if (buffer.length > 5 * 1024 * 1024) throw new Error('Image too large. Max 5MB');

  const targetName = sanitizeFileName(originalName || `image_${Date.now()}.png`);
  const targetPath = path.join(getVendorRoot(vendorId), 'images', targetName);
  fs.writeFileSync(targetPath, buffer);
  return path.relative(ROOT, targetPath).replace(/\\/g, '/');
}

function readMasterProducts() {
  ensureMasterProductsXmlFile();
  return readXmlCollection(MASTER_PRODUCTS_XML_PATH, 'product', block => ({
    productId: getTagValue(block, 'productId'),
    name: getTagValue(block, 'name'),
    description: getTagValue(block, 'description'),
    category: getTagValue(block, 'category') || 'General',
    basePrice: Number(getTagValue(block, 'basePrice') || 0),
    imagePath: getTagValue(block, 'imagePath')
  }));
}

function getMasterImages() {
  ensureMasterProductsXmlFile();
  const entries = fs.readdirSync(MASTER_PRODUCT_IMAGES_DIR, { withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => `data/master/product_images/${entry.name}`);
  return entries;
}

function dateOnlyString(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

function summarizeOrders(orders, fromDate, toDate) {
  const filtered = orders.filter(order => {
    const ts = new Date(order.dateTime).getTime();
    if (Number.isNaN(ts)) return false;
    const afterFrom = !fromDate || ts >= new Date(fromDate + 'T00:00:00.000Z').getTime();
    const beforeTo = !toDate || ts <= new Date(toDate + 'T23:59:59.999Z').getTime();
    return afterFrom && beforeTo;
  });

  const totalRevenue = filtered.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const productUnits = new Map();

  filtered.forEach(order => {
    order.items.forEach(item => {
      const key = item.productName || item.productId || 'Unknown';
      productUnits.set(key, (productUnits.get(key) || 0) + Number(item.qty || 0));
    });
  });

  let bestSellingProduct = '';
  let bestUnits = 0;
  productUnits.forEach((units, name) => {
    if (units > bestUnits) {
      bestUnits = units;
      bestSellingProduct = name;
    }
  });

  return {
    totalRevenue,
    totalOrders: filtered.length,
    totalUnitsSold: Array.from(productUnits.values()).reduce((a, b) => a + b, 0),
    bestSellingProduct: bestSellingProduct || '-'
  };
}

function getDateRangeByFilter(filter) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  if (filter === 'today') return { from: today, to: today };
  if (filter === 'last7') {
    const from = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return { from, to: today };
  }
  if (filter === 'month') {
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
    return { from: first, to: today };
  }
  return { from: '', to: '' };
}

function toRadians(value) {
  return (value * Math.PI) / 180;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

async function handleRegister(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const phone = String(payload.phone || '').trim();
    const password = String(payload.password || '').trim();
    const otp = String(payload.otp || '').trim();
    const location = payload.location || {};
    const address = String(location.address || '').trim();
    const latitude = String(location.latitude || '').trim();
    const longitude = String(location.longitude || '').trim();

    if (!/^\+966\d{10}$/.test(phone)) return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    if (!password) return send(res, 400, JSON.stringify({ error: 'Password required' }), MIME['.json']);
    if (!/^\d{4}$/.test(otp)) return send(res, 400, JSON.stringify({ error: 'Invalid OTP' }), MIME['.json']);
    if (!address) return send(res, 400, JSON.stringify({ error: 'Location required' }), MIME['.json']);
    const existingUser = await getUserAuthByPhone(phone);
    if (existingUser) return send(res, 409, JSON.stringify({ error: 'User already registered' }), MIME['.json']);

    await insertUserAuthRecord({
      phone,
      password,
      otp,
      location: { address, latitude, longitude }
    });
    await upsertUserProfileRecord({
      phone,
      fullName: '',
      email: '',
      address,
      city: '',
      avatarUrl: DEFAULT_USER_AVATAR
    });
    return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleUserProfileGet(urlObj, res) {
  try {
    await ensureAuthTables();
    const phone = String(urlObj.searchParams.get('phone') || '').trim();
    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    }
    const profile = await getUserProfileByPhone(phone);
    if (!profile) {
      return send(res, 404, JSON.stringify({ error: 'User not found' }), MIME['.json']);
    }
    return send(res, 200, JSON.stringify({ ok: true, profile }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleUserProfileUpdate(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const phone = String(payload.phone || '').trim();
    const fullName = String(payload.fullName || '').trim();
    const email = String(payload.email || '').trim();
    const address = String(payload.address || '').trim();
    const city = String(payload.city || '').trim();
    const avatarUrl = String(payload.avatarUrl || '').trim();

    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    }
    const user = await getUserAuthByPhone(phone);
    if (!user) {
      return send(res, 404, JSON.stringify({ error: 'User not found' }), MIME['.json']);
    }
    if (!fullName) {
      return send(res, 400, JSON.stringify({ error: 'Full name is required.' }), MIME['.json']);
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid email.' }), MIME['.json']);
    }

    await upsertUserProfileRecord({ phone, fullName, email, address, city, avatarUrl });
    const profile = await getUserProfileByPhone(phone);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Profile updated successfully.', profile }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleUserAddressesGet(urlObj, res) {
  try {
    await ensureAuthTables();
    const phone = String(urlObj.searchParams.get('phone') || '').trim();
    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    }
    const user = await getUserAuthByPhone(phone);
    if (!user) return send(res, 404, JSON.stringify({ error: 'User not found' }), MIME['.json']);
    const addresses = await listUserAddresses(phone);
    return send(res, 200, JSON.stringify({ ok: true, addresses }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleUserAddressesUpsert(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const id = Number(payload.id || 0);
    const phone = String(payload.phone || '').trim();
    const tag = String(payload.tag || '').trim();
    const address = String(payload.address || '').trim();
    const latitude = String(payload.latitude || '').trim();
    const longitude = String(payload.longitude || '').trim();
    const isDefault = Number(payload.isDefault) ? 1 : 0;

    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    }
    if (!tag) return send(res, 400, JSON.stringify({ error: 'Address tag is required.' }), MIME['.json']);
    if (!address) return send(res, 400, JSON.stringify({ error: 'Address is required.' }), MIME['.json']);
    const user = await getUserAuthByPhone(phone);
    if (!user) return send(res, 404, JSON.stringify({ error: 'User not found' }), MIME['.json']);

    await upsertUserAddress({ id, phone, tag, address, latitude, longitude, isDefault });
    const addresses = await listUserAddresses(phone);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Address saved successfully.', addresses }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleUserAddressDelete(urlObj, res) {
  try {
    await ensureAuthTables();
    const id = Number(urlObj.searchParams.get('id') || 0);
    const phone = String(urlObj.searchParams.get('phone') || '').trim();
    if (!id) return send(res, 400, JSON.stringify({ error: 'Address ID is required.' }), MIME['.json']);
    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    }
    await deleteUserAddressById({ id, phone });
    const addresses = await listUserAddresses(phone);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Address removed.', addresses }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleUserAvatarUpload(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 5 * 1024 * 1024);
    const phone = String(payload.phone || '').trim();
    const fileName = String(payload.fileName || 'avatar.png');
    const dataUrl = String(payload.fileBase64 || '').trim();
    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    }
    if (!dataUrl.startsWith('data:image/')) {
      return send(res, 400, JSON.stringify({ error: 'Invalid image payload.' }), MIME['.json']);
    }
    const user = await getUserAuthByPhone(phone);
    if (!user) return send(res, 404, JSON.stringify({ error: 'User not found' }), MIME['.json']);

    const parts = dataUrl.split(',');
    if (parts.length < 2) {
      return send(res, 400, JSON.stringify({ error: 'Invalid image payload.' }), MIME['.json']);
    }
    const mimePart = parts[0];
    const ext = mimePart.includes('jpeg') ? '.jpg' : mimePart.includes('gif') ? '.gif' : '.png';
    const base64 = parts[1];
    const buffer = Buffer.from(base64, 'base64');
    if (!buffer.length) return send(res, 400, JSON.stringify({ error: 'Invalid image payload.' }), MIME['.json']);

    const userDir = ensureUserAssetsDir(phone);
    const safeName = sanitizeFileName(path.basename(fileName, path.extname(fileName)) + ext);
    const targetPath = path.join(userDir, safeName || ('avatar' + ext));
    fs.writeFileSync(targetPath, buffer);
    const relativePath = path.relative(ROOT, targetPath).replace(/\\/g, '/');

    const existing = await getUserProfileByPhone(phone);
    await upsertUserProfileRecord({
      phone,
      fullName: existing ? existing.fullName : '',
      email: existing ? existing.email : '',
      address: existing ? existing.address : '',
      city: existing ? existing.city : '',
      avatarUrl: relativePath
    });
    return send(res, 200, JSON.stringify({ ok: true, avatarUrl: relativePath }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleLogin(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const phone = String(payload.phone || '').trim();
    const password = String(payload.password || '').trim();

    if (!/^\+966\d{10}$/.test(phone)) return send(res, 400, JSON.stringify({ error: 'Invalid phone' }), MIME['.json']);
    if (!password) return send(res, 400, JSON.stringify({ error: 'Password required' }), MIME['.json']);

    const user = await getUserAuthByPhone(phone);

    if (!user) return send(res, 404, JSON.stringify({ error: 'User not found' }), MIME['.json']);
    if (user.password !== password) return send(res, 401, JSON.stringify({ error: 'Invalid password' }), MIME['.json']);

    return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorRegister(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 20 * 1024 * 1024);
    const fullName = String(payload.fullName || '').trim();
    const businessName = String(payload.businessName || '').trim();
    const email = String(payload.email || '').trim();
    const phone = String(payload.phone || '').trim();
    const password = String(payload.password || '').trim();
    const city = String(payload.city || '').trim();
    const deliveryRadiusKm = Number(payload.deliveryRadiusKm || 0);
    const address = String(payload.address || '').trim();
    const location = payload.location || {};
    const locationAddress = String(location.address || '').trim();
    const locationLatitude = String(location.latitude || '').trim();
    const locationLongitude = String(location.longitude || '').trim();
    const files = Array.isArray(payload.files) ? payload.files : [];

    if (!fullName || !businessName || !email || !password || !city) {
      return send(res, 400, JSON.stringify({ error: 'Missing required vendor fields.' }), MIME['.json']);
    }
    if (!/^\+966\d{10}$/.test(phone)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid phone number.' }), MIME['.json']);
    }
    if (!Number.isInteger(deliveryRadiusKm) || deliveryRadiusKm < 1 || deliveryRadiusKm > 100) {
      return send(res, 400, JSON.stringify({ error: 'Delivery radius must be between 1 and 100 KM.' }), MIME['.json']);
    }
    if (await vendorExistsByPhone(phone)) {
      return send(res, 409, JSON.stringify({ error: 'Vendor already registered with this mobile number.' }), MIME['.json']);
    }
    if (!locationAddress) {
      return send(res, 400, JSON.stringify({ error: 'Location is required.' }), MIME['.json']);
    }

    const nationalIdDoc = files.find(file => file.field === 'nationalId');
    const shopRegistrationDoc = files.find(file => file.field === 'shopRegistration');
    if (!nationalIdDoc || !shopRegistrationDoc) {
      return send(res, 400, JSON.stringify({ error: 'Mandatory documents are missing.' }), MIME['.json']);
    }

    const allowedMimes = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);
    for (const file of files) {
      if (!file || !file.fileName || !file.base64) {
        return send(res, 400, JSON.stringify({ error: 'Invalid file payload.' }), MIME['.json']);
      }
      const mimeType = String(file.mimeType || '').toLowerCase();
      if (mimeType && !allowedMimes.has(mimeType)) {
        return send(res, 400, JSON.stringify({ error: `Unsupported file type for ${file.field}.` }), MIME['.json']);
      }
    }

    const vendorId = await insertVendorAuthRecord({
      fullName,
      businessName,
      email,
      phone,
      password,
      city,
      deliveryRadiusKm,
      address,
      location: {
        address: locationAddress,
        latitude: locationLatitude,
        longitude: locationLongitude
      }
    });
    const vendorStructure = createVendorStructure(vendorId, businessName);
    const savedFiles = saveVendorFiles(vendorStructure, files);

    const vendorPayload = {
      vendorId,
      fullName,
      businessName,
      email,
      phone,
      password,
      city,
      address,
      location: {
        address: locationAddress,
        latitude: locationLatitude,
        longitude: locationLongitude
      },
      vendorFolder: path.relative(ROOT, vendorStructure.vendorRootFolder).replace(/\\/g, '/'),
      profilePath: ''
    };

    await updateVendorAuthPaths(vendorId, vendorPayload.vendorFolder, vendorPayload.profilePath);
    await upsertVendorProfileRecord({
      vendorId,
      shopName: businessName,
      phone,
      address,
      location: locationAddress,
      logoPath: (savedFiles.find(file => file.field === 'vendorLogo') || {}).relativePath || '',
      nationalIdPath: (savedFiles.find(file => file.field === 'nationalId') || {}).relativePath || '',
      shopRegistrationPath: (savedFiles.find(file => file.field === 'shopRegistration') || {}).relativePath || '',
      verificationStatus: 'pending',
      adminNote: ''
    });

    return send(res, 200, JSON.stringify({
      ok: true,
      vendorId,
      message: 'Vendor registered successfully. Please login to continue.',
      status: 'pending',
      documentStatus: 'pending'
    }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorLogin(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const phone = String(payload.phone || '').trim();
    const password = String(payload.password || '').trim();
    return await authenticateVendor(phone, password, res);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorLoginGet(urlObj, res) {
  await ensureAuthTables();
  const phone = String(urlObj.searchParams.get('phone') || '').trim();
  const password = String(urlObj.searchParams.get('password') || '').trim();
  return await authenticateVendor(phone, password, res);
}

async function authenticateVendor(phone, password, res) {
  if (!/^\+966\d{10}$/.test(phone)) return send(res, 400, JSON.stringify({ error: 'Invalid phone number.' }), MIME['.json']);
  if (!password) return send(res, 400, JSON.stringify({ error: 'Password required.' }), MIME['.json']);

  const vendor = await getVendorAuthByPhone(phone);
  if (!vendor) return send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);
  if (String(vendor.password || '') !== password) return send(res, 401, JSON.stringify({ error: 'Invalid password.' }), MIME['.json']);

  return send(res, 200, JSON.stringify({
    ok: true,
    vendorId: vendor.vendorId,
    shopName: vendor.businessName || '',
    documentStatus: vendor.documentStatus || 'pending'
  }), MIME['.json']);
}

function getVendorIdFromRequest(urlObj) {
  return String(urlObj.searchParams.get('vendorId') || '').trim();
}

async function getValidatedVendor(urlObj, res) {
  const vendorId = getVendorIdFromRequest(urlObj);
  if (!vendorId) {
    send(res, 400, JSON.stringify({ error: 'vendorId is required.' }), MIME['.json']);
    return null;
  }
  let vendor = await getVendorAuthById(vendorId);
  if (!vendor) {
    vendor = getVendorById(vendorId);
  }
  if (!vendor) {
    send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);
    return null;
  }
  ensureVendorOpsFiles(vendorId, vendor.shopName || vendor.businessName || '');
  return vendor;
}

async function handleVendorDashboardData(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const rangeFilter = String(urlObj.searchParams.get('range') || 'today');
  const range = getDateRangeByFilter(rangeFilter);

  const orders = readVendorOrders(vendor.vendorId);
  const products = readVendorProducts(vendor.vendorId);
  const profile = readVendorProfile(vendor.vendorId);

  const filteredOrders = orders.filter(order => {
    const d = dateOnlyString(order.dateTime);
    if (!range.from || !range.to) return true;
    return d >= range.from && d <= range.to;
  });

  const today = new Date().toISOString().slice(0, 10);
  const todaysOrders = orders.filter(order => dateOnlyString(order.dateTime) === today);
  const todaysSales = todaysOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);

  return send(res, 200, JSON.stringify({
    ok: true,
    summary: {
      todaysOrders: todaysOrders.length,
      todaysSales,
      pendingOrders: orders.filter(order => normalizeStatus(order.status) === 'pending').length,
      deliveredOrders: orders.filter(order => normalizeStatus(order.status) === 'delivered').length
    },
    recentOrders: filteredOrders
      .sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime))
      .slice(0, 8)
      .map(order => ({
        orderId: order.orderId,
        customerName: order.customerName,
        total: order.total,
        status: displayOrderStatus(order.status),
        dateTime: order.dateTime
      })),
    notice: {
      documentStatus: profile.documents.verificationStatus || vendor.documentStatus || 'pending',
      message: profile.documents.verificationStatus === 'verified'
        ? 'Documents: Verified'
        : profile.documents.verificationStatus === 'rejected'
          ? 'Documents: Rejected'
          : 'Documents: Pending Verification'
    },
    counts: {
      totalProducts: products.length,
      inStock: products.filter(p => Number(p.stock) > 0 && String(p.availability || '').toLowerCase() === 'in stock').length
    }
  }), MIME['.json']);
}

function handleMasterProducts(res) {
  return send(res, 200, JSON.stringify({ ok: true, products: readMasterProducts(), images: getMasterImages() }), MIME['.json']);
}

async function handleVendorProducts(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const q = String(urlObj.searchParams.get('q') || '').trim().toLowerCase();
  const stock = String(urlObj.searchParams.get('stock') || '').trim().toLowerCase();
  const discounted = String(urlObj.searchParams.get('discounted') || '').trim().toLowerCase();
  const category = String(urlObj.searchParams.get('category') || '').trim().toLowerCase();

  let products = readVendorProducts(vendor.vendorId);

  if (q) {
    products = products.filter(item =>
      String(item.productId || '').toLowerCase().includes(q) ||
      String(item.name || '').toLowerCase().includes(q)
    );
  }

  if (stock === 'in' || stock === 'out') {
    products = products.filter(item => {
      const isIn = Number(item.stock) > 0 && String(item.availability || '').toLowerCase() === 'in stock';
      return stock === 'in' ? isIn : !isIn;
    });
  }

  if (discounted === 'yes') {
    products = products.filter(item => Number(item.discount || 0) > 0);
  }

  if (category) {
    products = products.filter(item => String(item.category || '').toLowerCase() === category);
  }

  return send(res, 200, JSON.stringify({ ok: true, products }), MIME['.json']);
}

async function handleVendorProductCreate(req, res) {
  try {
    const payload = await readJsonBody(req, 10 * 1024 * 1024);
    const vendorId = String(payload.vendorId || '').trim();
    const vendor = (await getVendorAuthById(vendorId)) || getVendorById(vendorId);
    if (!vendor) return send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);

    const productId = String(payload.productId || '').trim();
    const name = String(payload.name || '').trim();
    const description = String(payload.description || '').trim();
    const category = String(payload.category || 'General').trim();
    const price = Number(payload.price || 0);
    const discount = Number(payload.discount || 0);
    const stock = Number(payload.stock || 0);
    const availability = String(payload.availability || '').trim() || (stock > 0 ? 'In Stock' : 'Out of Stock');
    const imageMode = String(payload.imageMode || 'master').trim();
    const selectedMasterImage = String(payload.selectedMasterImage || '').trim();
    const uploadImageBase64 = String(payload.uploadImageBase64 || '').trim();
    const uploadImageName = String(payload.uploadImageName || '').trim();

    if (!productId || !name || !description || !Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) {
      return send(res, 400, JSON.stringify({ error: 'Missing or invalid mandatory product fields.' }), MIME['.json']);
    }

    let imagePath = '';
    if (imageMode === 'upload') {
      if (!uploadImageBase64) return send(res, 400, JSON.stringify({ error: 'Uploaded image is required.' }), MIME['.json']);
      imagePath = saveVendorImage(vendorId, uploadImageBase64, uploadImageName || `${productId}.png`);
    } else {
      if (!selectedMasterImage) return send(res, 400, JSON.stringify({ error: 'Master image selection is required.' }), MIME['.json']);
      imagePath = selectedMasterImage;
    }

    const products = readVendorProducts(vendorId);
    if (products.some(item => item.productId === productId)) {
      return send(res, 409, JSON.stringify({ error: 'Product ID already exists.' }), MIME['.json']);
    }

    products.push({
      productId,
      name,
      description,
      price,
      discount: Number.isFinite(discount) ? Math.max(0, discount) : 0,
      stock,
      availability,
      imagePath,
      category,
      source: String(payload.source || 'custom'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    writeVendorProducts(vendorId, products);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Product added successfully.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorProductUpdate(req, res) {
  try {
    const payload = await readJsonBody(req, 10 * 1024 * 1024);
    const vendorId = String(payload.vendorId || '').trim();
    const productId = String(payload.productId || '').trim();
    if (!vendorId || !productId) return send(res, 400, JSON.stringify({ error: 'vendorId and productId are required.' }), MIME['.json']);

    const vendor = (await getVendorAuthById(vendorId)) || getVendorById(vendorId);
    if (!vendor) return send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);

    const products = readVendorProducts(vendorId);
    const idx = products.findIndex(item => item.productId === productId);
    if (idx === -1) return send(res, 404, JSON.stringify({ error: 'Product not found.' }), MIME['.json']);

    const existing = products[idx];
    const next = {
      ...existing,
      name: payload.name !== undefined ? String(payload.name || '').trim() : existing.name,
      description: payload.description !== undefined ? String(payload.description || '').trim() : existing.description,
      price: payload.price !== undefined ? Number(payload.price || 0) : existing.price,
      discount: payload.discount !== undefined ? Number(payload.discount || 0) : existing.discount,
      stock: payload.stock !== undefined ? Number(payload.stock || 0) : existing.stock,
      availability: payload.availability !== undefined ? String(payload.availability || '').trim() : existing.availability,
      category: payload.category !== undefined ? String(payload.category || '').trim() : existing.category,
      updatedAt: new Date().toISOString()
    };

    if (payload.imageMode === 'upload' && payload.uploadImageBase64) {
      next.imagePath = saveVendorImage(vendorId, String(payload.uploadImageBase64), String(payload.uploadImageName || `${productId}.png`));
    } else if (payload.imageMode === 'master' && payload.selectedMasterImage) {
      next.imagePath = String(payload.selectedMasterImage);
    }

    if (!next.name || !next.description || !Number.isFinite(next.price) || next.price <= 0 || !Number.isFinite(next.stock) || next.stock < 0) {
      return send(res, 400, JSON.stringify({ error: 'Invalid updated product values.' }), MIME['.json']);
    }

    products[idx] = next;
    writeVendorProducts(vendorId, products);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Product updated successfully.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorProductDelete(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const productId = String(urlObj.searchParams.get('productId') || '').trim();
  if (!productId) return send(res, 400, JSON.stringify({ error: 'productId is required.' }), MIME['.json']);

  const products = readVendorProducts(vendor.vendorId);
  const next = products.filter(item => item.productId !== productId);
  if (next.length === products.length) return send(res, 404, JSON.stringify({ error: 'Product not found.' }), MIME['.json']);

  writeVendorProducts(vendor.vendorId, next);
  return send(res, 200, JSON.stringify({ ok: true, message: 'Product deleted successfully.' }), MIME['.json']);
}

async function handleVendorProductToggle(req, res) {
  try {
    const payload = await readJsonBody(req);
    const vendorId = String(payload.vendorId || '').trim();
    const productId = String(payload.productId || '').trim();
    if (!vendorId || !productId) return send(res, 400, JSON.stringify({ error: 'vendorId and productId are required.' }), MIME['.json']);

    const products = readVendorProducts(vendorId);
    const product = products.find(item => item.productId === productId);
    if (!product) return send(res, 404, JSON.stringify({ error: 'Product not found.' }), MIME['.json']);

    product.availability = String(product.availability || '').toLowerCase() === 'in stock' ? 'Out of Stock' : 'In Stock';
    product.updatedAt = new Date().toISOString();
    writeVendorProducts(vendorId, products);

    return send(res, 200, JSON.stringify({ ok: true, message: 'Availability updated.', availability: product.availability }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorSelectMasterProducts(req, res) {
  try {
    const payload = await readJsonBody(req, 15 * 1024 * 1024);
    const vendorId = String(payload.vendorId || '').trim();
    const selections = Array.isArray(payload.selections) ? payload.selections : [];
    if (!vendorId) return send(res, 400, JSON.stringify({ error: 'vendorId is required.' }), MIME['.json']);
    if (!selections.length) return send(res, 400, JSON.stringify({ error: 'No products selected.' }), MIME['.json']);

    const masterById = new Map(readMasterProducts().map(item => [item.productId, item]));
    const products = readVendorProducts(vendorId);

    for (const item of selections) {
      const master = masterById.get(String(item.productId || '').trim());
      if (!master) continue;

      const productId = String(item.vendorProductId || item.productId || '').trim();
      if (!productId) continue;

      const existing = products.find(p => p.productId === productId);
      let imagePath = '';
      if (String(item.imageMode || '').trim() === 'upload' && item.uploadImageBase64) {
        imagePath = saveVendorImage(vendorId, String(item.uploadImageBase64), String(item.uploadImageName || `${productId}.png`));
      } else {
        imagePath = String(item.selectedMasterImage || master.imagePath || '').trim();
      }

      const productData = {
        productId,
        name: master.name,
        description: master.description,
        category: master.category,
        price: Number(item.vendorPrice || master.basePrice || 0),
        discount: Number(item.discount || 0),
        stock: Number(item.stock || 0),
        availability: String(item.availability || 'In Stock'),
        imagePath,
        source: 'master_catalog',
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (existing) {
        Object.assign(existing, productData);
      } else {
        products.push(productData);
      }
    }

    writeVendorProducts(vendorId, products);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Products added to your store.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorOrders(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const status = normalizeStatus(urlObj.searchParams.get('status') || '');
  const from = String(urlObj.searchParams.get('from') || '').trim();
  const to = String(urlObj.searchParams.get('to') || '').trim();
  const orderIdSearch = String(urlObj.searchParams.get('orderId') || '').trim().toLowerCase();
  const mode = String(urlObj.searchParams.get('mode') || 'all').trim();

  let orders = readVendorOrders(vendor.vendorId);

  if (mode === 'new') {
    orders = orders.filter(item => ['pending', 'accepted', 'preparing', 'out_for_delivery'].includes(normalizeStatus(item.status)));
  }

  if (urlObj.searchParams.get('status')) {
    orders = orders.filter(item => normalizeStatus(item.status) === status);
  }
  if (from) {
    orders = orders.filter(item => dateOnlyString(item.dateTime) >= from);
  }
  if (to) {
    orders = orders.filter(item => dateOnlyString(item.dateTime) <= to);
  }
  if (orderIdSearch) {
    orders = orders.filter(item => String(item.orderId || '').toLowerCase().includes(orderIdSearch));
  }

  orders.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));

  return send(res, 200, JSON.stringify({
    ok: true,
    orders: orders.map(order => ({
      ...order,
      statusLabel: displayOrderStatus(order.status),
      date: dateOnlyString(order.dateTime),
      time: new Date(order.dateTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    }))
  }), MIME['.json']);
}

async function handleVendorOrderStatusUpdate(req, res) {
  try {
    const payload = await readJsonBody(req);
    const vendorId = String(payload.vendorId || '').trim();
    const orderId = String(payload.orderId || '').trim();
    const status = normalizeStatus(payload.status || '');
    const note = String(payload.note || '').trim();

    if (!vendorId || !orderId) {
      return send(res, 400, JSON.stringify({ error: 'vendorId and orderId are required.' }), MIME['.json']);
    }

    const orders = readVendorOrders(vendorId);
    const order = orders.find(item => item.orderId === orderId);
    if (!order) return send(res, 404, JSON.stringify({ error: 'Order not found.' }), MIME['.json']);

    order.status = status;
    if (note) order.vendorNote = note;
    writeVendorOrders(vendorId, orders);

    return send(res, 200, JSON.stringify({ ok: true, message: 'Order status updated successfully.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleDailyReport(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const date = String(urlObj.searchParams.get('date') || new Date().toISOString().slice(0, 10)).trim();
  const save = String(urlObj.searchParams.get('save') || '').trim() === '1';

  const orders = readVendorOrders(vendor.vendorId).filter(order => dateOnlyString(order.dateTime) === date);
  const totalSales = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const productWise = new Map();

  orders.forEach(order => {
    order.items.forEach(item => {
      const key = item.productName || item.productId || 'Unknown';
      productWise.set(key, {
        productName: key,
        qty: (productWise.get(key)?.qty || 0) + Number(item.qty || 0),
        sales: (productWise.get(key)?.sales || 0) + Number(item.qty || 0) * Number(item.price || 0)
      });
    });
  });

  const reportData = {
    date,
    totalSales,
    totalOrders: orders.length,
    productWise: Array.from(productWise.values())
  };

  if (save) {
    ensureVendorOpsFiles(vendor.vendorId);
    const yyyymmdd = date.replace(/-/g, '');
    const reportPath = path.join(getVendorRoot(vendor.vendorId), 'reports', `daily_${yyyymmdd}.xml`);
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<dailySalesReport>',
      `  <date>${escapeXml(date)}</date>`,
      `  <totalSales>${escapeXml(totalSales)}</totalSales>`,
      `  <totalOrders>${escapeXml(orders.length)}</totalOrders>`,
      '  <products>',
      ...reportData.productWise.map(item => [
        '    <product>',
        `      <productName>${escapeXml(item.productName)}</productName>`,
        `      <quantity>${escapeXml(item.qty)}</quantity>`,
        `      <sales>${escapeXml(item.sales)}</sales>`,
        '    </product>'
      ].join('\n')),
      '  </products>',
      '</dailySalesReport>',
      ''
    ].join('\n');
    fs.writeFileSync(reportPath, xml, 'utf8');
  }

  return send(res, 200, JSON.stringify({ ok: true, ...reportData }), MIME['.json']);
}

async function handleSalesSummary(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const from = String(urlObj.searchParams.get('from') || '').trim();
  const to = String(urlObj.searchParams.get('to') || '').trim();
  const summary = summarizeOrders(readVendorOrders(vendor.vendorId), from, to);
  return send(res, 200, JSON.stringify({ ok: true, from, to, ...summary }), MIME['.json']);
}

function startOfWeek(dateStr) {
  const d = new Date(dateStr + 'T00:00:00.000Z');
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function startOfMonth(dateStr) {
  const d = new Date(dateStr + 'T00:00:00.000Z');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

async function handleSalesAnalytics(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;

  const tab = String(urlObj.searchParams.get('tab') || 'daily').trim().toLowerCase();
  const anchorDate = String(urlObj.searchParams.get('date') || new Date().toISOString().slice(0, 10)).trim();

  const orders = readVendorOrders(vendor.vendorId);
  const buckets = new Map();
  const topProducts = new Map();

  orders.forEach(order => {
    const date = dateOnlyString(order.dateTime);
    let bucketKey = date;
    if (tab === 'weekly') bucketKey = startOfWeek(date);
    if (tab === 'monthly') bucketKey = startOfMonth(date);

    const bucket = buckets.get(bucketKey) || { period: bucketKey, sales: 0, orders: 0 };
    bucket.sales += Number(order.total || 0);
    bucket.orders += 1;
    buckets.set(bucketKey, bucket);

    order.items.forEach(item => {
      const key = item.productName || item.productId || 'Unknown';
      topProducts.set(key, (topProducts.get(key) || 0) + Number(item.qty || 0));
    });
  });

  const salesTrend = Array.from(buckets.values()).sort((a, b) => (a.period < b.period ? -1 : 1));
  const topProductRows = Array.from(topProducts.entries())
    .map(([name, units]) => ({ name, units }))
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  return send(res, 200, JSON.stringify({
    ok: true,
    tab,
    anchorDate,
    salesTrend,
    topProducts: topProductRows,
    ordersTrend: salesTrend.map(item => ({ period: item.period, orders: item.orders }))
  }), MIME['.json']);
}

async function handleProfileGet(urlObj, res) {
  const vendor = await getValidatedVendor(urlObj, res);
  if (!vendor) return;
  return send(res, 200, JSON.stringify({ ok: true, profile: readVendorProfile(vendor.vendorId) }), MIME['.json']);
}

async function handleProfileUpdate(req, res) {
  try {
    const payload = await readJsonBody(req, 6 * 1024 * 1024);
    const vendorId = String(payload.vendorId || '').trim();
    const vendor = (await getVendorAuthById(vendorId)) || getVendorById(vendorId);
    if (!vendor) return send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);

    const profile = readVendorProfile(vendorId);
    profile.shopName = payload.shopName !== undefined ? String(payload.shopName || '').trim() : profile.shopName;
    profile.phone = payload.phone !== undefined ? String(payload.phone || '').trim() : profile.phone;
    profile.address = payload.address !== undefined ? String(payload.address || '').trim() : profile.address;
    profile.location = payload.location !== undefined ? String(payload.location || '').trim() : profile.location;

    if (payload.logoBase64) {
      profile.logoPath = saveVendorImage(vendorId, String(payload.logoBase64), String(payload.logoFileName || `logo_${vendorId}.png`));
    }

    writeVendorProfile(vendorId, profile);
    return send(res, 200, JSON.stringify({ ok: true, message: 'Profile updated successfully.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleProfileDocumentReupload(req, res) {
  try {
    const payload = await readJsonBody(req, 10 * 1024 * 1024);
    const vendorId = String(payload.vendorId || '').trim();
    const documentType = String(payload.documentType || '').trim();
    const fileBase64 = String(payload.fileBase64 || '').trim();
    const fileName = String(payload.fileName || '').trim();

    if (!vendorId || !documentType || !fileBase64) {
      return send(res, 400, JSON.stringify({ error: 'vendorId, documentType and file payload are required.' }), MIME['.json']);
    }

    if (!['nationalId', 'shopRegistration'].includes(documentType)) {
      return send(res, 400, JSON.stringify({ error: 'Invalid documentType.' }), MIME['.json']);
    }

    ensureVendorOpsFiles(vendorId);
    const ext = path.extname(fileName || '').toLowerCase() || '.pdf';
    const savedName = documentType === 'nationalId' ? `national_id${ext}` : `shop_registration${ext}`;
    const targetPath = path.join(getVendorRoot(vendorId), 'documents', sanitizeFileName(savedName));
    const buffer = Buffer.from(fileBase64, 'base64');
    if (!buffer.length) return send(res, 400, JSON.stringify({ error: 'Invalid document payload.' }), MIME['.json']);
    fs.writeFileSync(targetPath, buffer);

    const profile = readVendorProfile(vendorId);
    const relativePath = path.relative(ROOT, targetPath).replace(/\\/g, '/');
    if (documentType === 'nationalId') {
      profile.documents.nationalIdPath = relativePath;
    } else {
      profile.documents.shopRegistrationPath = relativePath;
    }
    profile.documents.verificationStatus = 'pending';
    writeVendorProfile(vendorId, profile);

    return send(res, 200, JSON.stringify({ ok: true, message: 'Document re-uploaded successfully. Status set to pending.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminLogin(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const username = String(payload.username || '').trim();
    const password = String(payload.password || '').trim();
    if (!username || !password) {
      return send(res, 400, JSON.stringify({ error: 'Username and password are required.' }), MIME['.json']);
    }
    const admin = await getAdminUser(username);
    if (!admin || !admin.isActive) {
      return send(res, 404, JSON.stringify({ error: 'Admin user not found.' }), MIME['.json']);
    }
    if (String(admin.password) !== password) {
      return send(res, 401, JSON.stringify({ error: 'Invalid password.' }), MIME['.json']);
    }
    return send(res, 200, JSON.stringify({
      ok: true,
      admin: { username: admin.username, role: admin.role }
    }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function getAdminOrderRows() {
  const vendors = await listVendorsFromDb();
  const rows = [];
  vendors.forEach(vendor => {
    const orders = readVendorOrders(vendor.vendorId, false);
    orders.forEach(order => {
      rows.push({
        ...order,
        vendorId: vendor.vendorId,
        vendorName: vendor.businessName,
        location: vendor.city || vendor.locationAddress || ''
      });
    });
  });
  return rows;
}

function dateRangeFilter(rows, fromDate, toDate) {
  return rows.filter(row => {
    const d = dateOnlyString(row.dateTime);
    if (!d) return false;
    const okFrom = !fromDate || d >= fromDate;
    const okTo = !toDate || d <= toDate;
    return okFrom && okTo;
  });
}

async function handleAdminOverview(urlObj, res) {
  try {
    await ensureAuthTables();
    const filter = String(urlObj.searchParams.get('filter') || 'today').trim();
    const from = String(urlObj.searchParams.get('from') || '').trim();
    const to = String(urlObj.searchParams.get('to') || '').trim();
    const location = String(urlObj.searchParams.get('location') || '').trim();
    const selectedVendor = String(urlObj.searchParams.get('vendorId') || '').trim();

    const vendors = await listVendorsFromDb({
      location: location || '',
      search: selectedVendor ? selectedVendor : ''
    });
    const statuses = vendors.reduce((acc, v) => {
      const key = String(v.status || 'pending').toLowerCase();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const allOrders = await getAdminOrderRows();
    const range = filter === 'custom' ? { from, to } : getDateRangeByFilter(filter);
    const rangeOrders = dateRangeFilter(
      allOrders.filter(order => {
        if (location && String(order.location || '').toLowerCase() !== location.toLowerCase()) return false;
        if (selectedVendor && String(order.vendorId || '') !== selectedVendor) return false;
        return true;
      }),
      range.from,
      range.to
    );

    const today = new Date().toISOString().slice(0, 10);
    const todaysOrders = allOrders.filter(item => dateOnlyString(item.dateTime) === today);
    const todaysRevenue = todaysOrders.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const pendingOrders = allOrders.filter(item => normalizeStatus(item.status) === 'pending').length;

    const recentOrders = [...rangeOrders]
      .sort((a, b) => (a.dateTime < b.dateTime ? 1 : -1))
      .slice(0, 10)
      .map(order => ({
        orderId: order.orderId,
        vendor: order.vendorName,
        total: Number(order.total || 0),
        status: normalizeStatus(order.status),
        dateTime: order.dateTime
      }));

    const topVendorMap = new Map();
    rangeOrders.forEach(order => {
      const key = order.vendorId;
      const row = topVendorMap.get(key) || { vendorId: key, vendor: order.vendorName, orders: 0, revenue: 0 };
      row.orders += 1;
      row.revenue += Number(order.total || 0);
      topVendorMap.set(key, row);
    });
    const topVendors = Array.from(topVendorMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    return send(res, 200, JSON.stringify({
      ok: true,
      kpis: {
        totalVendors: vendors.length,
        activeVendors: statuses.active || 0,
        pendingVendors: statuses.pending || 0,
        suspendedVendors: statuses.suspended || 0,
        totalOrdersToday: todaysOrders.length,
        totalRevenueToday: todaysRevenue,
        pendingOrders
      },
      recentOrders,
      topVendors
    }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminVendors(urlObj, res) {
  try {
    await ensureAuthTables();
    const status = String(urlObj.searchParams.get('status') || '').trim();
    const location = String(urlObj.searchParams.get('location') || '').trim();
    const search = String(urlObj.searchParams.get('search') || '').trim();
    const vendors = await listVendorsFromDb({ status, location, search });

    const enriched = vendors.map(v => {
      const products = readVendorProducts(v.vendorId);
      const orders = readVendorOrders(v.vendorId, false);
      const revenue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
      return {
        ...v,
        totalProducts: products.length,
        totalOrders: orders.length,
        totalRevenue: revenue
      };
    });

    return send(res, 200, JSON.stringify({ ok: true, vendors: enriched }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleNearbyVendors(urlObj, res) {
  try {
    await ensureAuthTables();
    const lat = Number(String(urlObj.searchParams.get('lat') || '').trim());
    const lng = Number(String(urlObj.searchParams.get('lng') || '').trim());
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return send(res, 400, JSON.stringify({ error: 'Valid lat/lng are required.' }), MIME['.json']);
    }

    const vendors = await listVendorsFromDb({ status: 'active' });
    const nearby = vendors
      .map(vendor => {
        const vendorLat = Number(vendor.locationLatitude);
        const vendorLng = Number(vendor.locationLongitude);
        const deliveryRadiusKm = Number(vendor.deliveryRadiusKm || 10);
        if (!Number.isFinite(vendorLat) || !Number.isFinite(vendorLng)) return null;
        const distanceKm = haversineKm(lat, lng, vendorLat, vendorLng);
        if (distanceKm > deliveryRadiusKm) return null;
        return {
          vendorId: vendor.vendorId,
          businessName: vendor.businessName,
          city: vendor.city,
          locationAddress: vendor.locationAddress,
          locationLatitude: vendor.locationLatitude,
          locationLongitude: vendor.locationLongitude,
          deliveryRadiusKm: deliveryRadiusKm,
          distanceKm: Number(distanceKm.toFixed(2))
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return send(res, 200, JSON.stringify({ ok: true, vendors: nearby }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorPublic(urlObj, res) {
  try {
    await ensureAuthTables();
    const vendorId = String(urlObj.searchParams.get('vendorId') || '').trim();
    if (!vendorId) {
      return send(res, 400, JSON.stringify({ error: 'vendorId is required.' }), MIME['.json']);
    }
    const vendor = await getVendorAuthById(vendorId);
    if (!vendor) {
      return send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);
    }
    if (String(vendor.documentStatus || '').toLowerCase() === 'rejected') {
      return send(res, 404, JSON.stringify({ error: 'Vendor not available.' }), MIME['.json']);
    }
    const profile = readVendorProfile(vendorId);
    const products = readVendorProducts(vendorId).filter(item => Number(item.stock || 0) > 0);
    return send(res, 200, JSON.stringify({
      ok: true,
      vendor: {
        vendorId: vendor.vendorId,
        businessName: vendor.businessName,
        city: vendor.city || '',
        locationAddress: vendor.locationAddress || '',
        deliveryRadiusKm: Number(vendor.deliveryRadiusKm || 0),
        logoPath: profile.logoPath || ''
      },
      products
    }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminVendorStatusUpdate(req, res) {
  try {
    await ensureAuthTables();
    const payload = await readJsonBody(req, 1024 * 1024);
    const vendorId = String(payload.vendorId || '').trim();
    const status = String(payload.status || '').trim().toLowerCase();
    const documentStatus = String(payload.documentStatus || '').trim().toLowerCase();
    const adminNote = String(payload.adminNote || '').trim();
    if (!vendorId || !status) {
      return send(res, 400, JSON.stringify({ error: 'vendorId and status are required.' }), MIME['.json']);
    }

    const pool = await getAuthDbPool();
    await pool.query(
      'UPDATE vendors_auth SET status = ?, document_status = COALESCE(NULLIF(?, \'\'), document_status) WHERE vendor_id = ?',
      [status, documentStatus, vendorId]
    );
    if (adminNote) {
      await pool.query(
        `INSERT INTO vendor_profiles (vendor_id, admin_note)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE admin_note = VALUES(admin_note)`,
        [vendorId, adminNote]
      );
    }

    return send(res, 200, JSON.stringify({ ok: true, message: 'Vendor status updated.' }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminOrders(urlObj, res) {
  try {
    const from = String(urlObj.searchParams.get('from') || '').trim();
    const to = String(urlObj.searchParams.get('to') || '').trim();
    const vendorId = String(urlObj.searchParams.get('vendorId') || '').trim();
    const status = String(urlObj.searchParams.get('status') || '').trim().toLowerCase();
    const location = String(urlObj.searchParams.get('location') || '').trim().toLowerCase();
    const search = String(urlObj.searchParams.get('search') || '').trim().toLowerCase();

    let rows = await getAdminOrderRows();
    rows = dateRangeFilter(rows, from, to).filter(row => {
      if (vendorId && row.vendorId !== vendorId) return false;
      if (status && normalizeStatus(row.status) !== status) return false;
      if (location && String(row.location || '').toLowerCase() !== location) return false;
      if (search) {
        const hay = `${row.orderId} ${row.customerPhone} ${row.vendorName}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const counters = rows.reduce((acc, order) => {
      const s = normalizeStatus(order.status);
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});

    return send(res, 200, JSON.stringify({
      ok: true,
      counters,
      orders: rows.sort((a, b) => (a.dateTime < b.dateTime ? 1 : -1))
    }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminVendorProfile(urlObj, res) {
  try {
    await ensureAuthTables();
    const vendorId = String(urlObj.searchParams.get('vendorId') || '').trim();
    if (!vendorId) return send(res, 400, JSON.stringify({ error: 'vendorId is required.' }), MIME['.json']);
    const vendor = await getVendorAuthById(vendorId);
    if (!vendor) return send(res, 404, JSON.stringify({ error: 'Vendor not found.' }), MIME['.json']);

    const pool = await getAuthDbPool();
    const [profiles] = await pool.query('SELECT * FROM vendor_profiles WHERE vendor_id = ? LIMIT 1', [vendorId]);
    const profile = profiles[0] || {};
    const products = readVendorProducts(vendorId);
    const orders = readVendorOrders(vendorId, false);
    const revenue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);

    return send(res, 200, JSON.stringify({
      ok: true,
      vendor,
      profile,
      activity: {
        products: products.length,
        orders: orders.length,
        revenue
      }
    }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminSalesDaily(urlObj, res) {
  try {
    const date = String(urlObj.searchParams.get('date') || new Date().toISOString().slice(0, 10)).trim();
    const vendorId = String(urlObj.searchParams.get('vendorId') || '').trim();
    const location = String(urlObj.searchParams.get('location') || '').trim().toLowerCase();
    const orders = (await getAdminOrderRows()).filter(order => {
      if (dateOnlyString(order.dateTime) !== date) return false;
      if (vendorId && order.vendorId !== vendorId) return false;
      if (location && String(order.location || '').toLowerCase() !== location) return false;
      return true;
    });
    const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);

    const vendorMap = new Map();
    orders.forEach(order => {
      const row = vendorMap.get(order.vendorId) || { vendorId: order.vendorId, vendor: order.vendorName, orders: 0, revenue: 0 };
      row.orders += 1;
      row.revenue += Number(order.total || 0);
      vendorMap.set(order.vendorId, row);
    });
    const perVendor = Array.from(vendorMap.values()).map(item => ({
      ...item,
      avgOrderValue: item.orders ? item.revenue / item.orders : 0
    }));

    return send(res, 200, JSON.stringify({ ok: true, date, totalRevenue, totalOrders: orders.length, perVendor }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminSalesVendorDaily(urlObj, res) {
  try {
    const vendorId = String(urlObj.searchParams.get('vendorId') || '').trim();
    const from = String(urlObj.searchParams.get('from') || '').trim();
    const to = String(urlObj.searchParams.get('to') || '').trim();
    if (!vendorId || !from || !to) return send(res, 400, JSON.stringify({ error: 'vendorId, from and to are required.' }), MIME['.json']);

    const rows = dateRangeFilter((await getAdminOrderRows()).filter(o => o.vendorId === vendorId), from, to);
    const buckets = new Map();
    rows.forEach(row => {
      const day = dateOnlyString(row.dateTime);
      const b = buckets.get(day) || { date: day, orders: 0, revenue: 0 };
      b.orders += 1;
      b.revenue += Number(row.total || 0);
      buckets.set(day, b);
    });
    return send(res, 200, JSON.stringify({ ok: true, vendorId, rows: Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date)) }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminSalesMonthly(urlObj, res) {
  try {
    const month = String(urlObj.searchParams.get('month') || new Date().toISOString().slice(0, 7)).trim();
    const location = String(urlObj.searchParams.get('location') || '').trim().toLowerCase();
    const [y, m] = month.split('-');
    const from = `${y}-${m}-01`;
    const to = new Date(Number(y), Number(m), 0).toISOString().slice(0, 10);
    const rows = dateRangeFilter(await getAdminOrderRows(), from, to).filter(row => {
      if (location && String(row.location || '').toLowerCase() !== location) return false;
      return true;
    });
    const revenue = rows.reduce((sum, row) => sum + Number(row.total || 0), 0);
    return send(res, 200, JSON.stringify({ ok: true, month, revenue, orders: rows.length }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminSalesComparison(urlObj, res) {
  try {
    const from = String(urlObj.searchParams.get('from') || '').trim();
    const to = String(urlObj.searchParams.get('to') || '').trim();
    if (!from || !to) return send(res, 400, JSON.stringify({ error: 'from and to are required.' }), MIME['.json']);
    const rows = dateRangeFilter(await getAdminOrderRows(), from, to);
    const map = new Map();
    rows.forEach(row => {
      const item = map.get(row.vendorId) || { vendorId: row.vendorId, vendor: row.vendorName, revenue: 0, orders: 0, cancelled: 0 };
      item.revenue += Number(row.total || 0);
      item.orders += 1;
      if (normalizeStatus(row.status) === 'cancelled') item.cancelled += 1;
      map.set(row.vendorId, item);
    });
    const ranking = Array.from(map.values())
      .map(item => ({
        ...item,
        avgOrderValue: item.orders ? item.revenue / item.orders : 0,
        cancelRate: item.orders ? (item.cancelled / item.orders) * 100 : 0
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .map((item, idx) => ({ rank: idx + 1, ...item }));

    return send(res, 200, JSON.stringify({ ok: true, ranking }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminSalesLocation(urlObj, res) {
  try {
    const from = String(urlObj.searchParams.get('from') || '').trim();
    const to = String(urlObj.searchParams.get('to') || '').trim();
    if (!from || !to) return send(res, 400, JSON.stringify({ error: 'from and to are required.' }), MIME['.json']);
    const rows = dateRangeFilter(await getAdminOrderRows(), from, to);
    const map = new Map();
    rows.forEach(row => {
      const loc = row.location || 'Unknown';
      const item = map.get(loc) || { location: loc, orders: 0, revenue: 0 };
      item.orders += 1;
      item.revenue += Number(row.total || 0);
      map.set(loc, item);
    });
    return send(res, 200, JSON.stringify({ ok: true, rows: Array.from(map.values()).sort((a, b) => b.revenue - a.revenue) }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminLocationsGet(res) {
  try {
    const pool = await getAuthDbPool();
    const [rows] = await pool.query('SELECT id, location_code AS locationCode, location_name AS locationName, status, created_at AS createdAt FROM locations ORDER BY location_name');
    return send(res, 200, JSON.stringify({ ok: true, locations: rows }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminLocationsUpsert(req, res) {
  try {
    const payload = await readJsonBody(req, 1024 * 1024);
    const id = Number(payload.id || 0);
    const locationName = String(payload.locationName || '').trim();
    const status = String(payload.status || 'active').trim().toLowerCase();
    if (!locationName) return send(res, 400, JSON.stringify({ error: 'locationName is required.' }), MIME['.json']);
    const pool = await getAuthDbPool();
    if (id) {
      await pool.query('UPDATE locations SET location_name = ?, status = ? WHERE id = ?', [locationName, status, id]);
    } else {
      await pool.query(
        'INSERT INTO locations (location_code, location_name, status) VALUES (?, ?, ?)',
        [`LOC${Date.now()}`, locationName, status]
      );
    }
    return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminCategoriesGet(res) {
  try {
    const pool = await getAuthDbPool();
    const [rows] = await pool.query('SELECT id, category_code AS categoryCode, category_name AS categoryName, category_description AS categoryDescription, is_active AS isActive, created_at AS createdAt FROM admin_categories ORDER BY category_name');
    return send(res, 200, JSON.stringify({ ok: true, categories: rows }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminCategoriesUpsert(req, res) {
  try {
    const payload = await readJsonBody(req, 1024 * 1024);
    const id = Number(payload.id || 0);
    const categoryName = String(payload.categoryName || '').trim();
    const categoryDescription = String(payload.categoryDescription || '').trim();
    const isActive = Number(payload.isActive === false ? 0 : 1);
    if (!categoryName) return send(res, 400, JSON.stringify({ error: 'categoryName is required.' }), MIME['.json']);
    const pool = await getAuthDbPool();
    if (id) {
      await pool.query(
        'UPDATE admin_categories SET category_name = ?, category_description = ?, is_active = ? WHERE id = ?',
        [categoryName, categoryDescription, isActive, id]
      );
    } else {
      await pool.query(
        'INSERT INTO admin_categories (category_code, category_name, category_description, is_active) VALUES (?, ?, ?, ?)',
        [`CAT${Date.now()}`, categoryName, categoryDescription, isActive]
      );
    }
    return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminProductsGet(res) {
  try {
    const pool = await getAuthDbPool();
    const [rows] = await pool.query('SELECT id, product_code AS productCode, product_name AS productName, product_description AS productDescription, category_name AS categoryName, image_path AS imagePath, status, created_at AS createdAt FROM admin_master_products ORDER BY created_at DESC');
    return send(res, 200, JSON.stringify({ ok: true, products: rows }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleAdminProductsUpsert(req, res) {
  try {
    const payload = await readJsonBody(req, 2 * 1024 * 1024);
    const id = Number(payload.id || 0);
    const productName = String(payload.productName || '').trim();
    const productDescription = String(payload.productDescription || '').trim();
    const categoryName = String(payload.categoryName || '').trim();
    const imagePath = String(payload.imagePath || '').trim();
    const status = String(payload.status || 'active').trim().toLowerCase();
    if (!productName || !productDescription || !categoryName || !imagePath) {
      return send(res, 400, JSON.stringify({ error: 'productName, productDescription, categoryName and imagePath are required.' }), MIME['.json']);
    }
    const pool = await getAuthDbPool();
    if (id) {
      await pool.query(
        'UPDATE admin_master_products SET product_name = ?, product_description = ?, category_name = ?, image_path = ?, status = ? WHERE id = ?',
        [productName, productDescription, categoryName, imagePath, status, id]
      );
    } else {
      await pool.query(
        'INSERT INTO admin_master_products (product_code, product_name, product_description, category_name, image_path, status) VALUES (?, ?, ?, ?, ?, ?)',
        [`MPA${Date.now()}`, productName, productDescription, categoryName, imagePath, status]
      );
    }
    return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: err.message || 'Server error' }), MIME['.json']);
  }
}

async function handleVendorLogout(req, res) {
  return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
}

function serveStatic(urlObj, res) {
  let pathname = urlObj.pathname === '/' ? '/home.html' : urlObj.pathname;
  if (/^\/vertical\/[a-z0-9-]+$/i.test(pathname)) pathname = '/vertical-grocery.html';
  if (/^\/vendor\/vendor-webpage-[^/]+$/i.test(pathname)) pathname = '/vendor-webpage.html';
  const safePath = path.normalize(decodeURIComponent(pathname)).replace(/^\/+/, '');
  const filePath = path.join(ROOT, safePath);

  if (!filePath.startsWith(ROOT)) return send(res, 403, 'Forbidden');

  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, 'Not found');
    const ext = path.extname(filePath).toLowerCase();
    send(res, 200, data, MIME[ext] || 'application/octet-stream');
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'OPTIONS') return send(res, 204, '');

  if (req.method === 'POST' && urlObj.pathname === '/api/register') return handleRegister(req, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/login') return handleLogin(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/user/profile') return handleUserProfileGet(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/user/profile/update') return handleUserProfileUpdate(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/user/addresses') return handleUserAddressesGet(urlObj, res);
  if ((req.method === 'POST' || req.method === 'PUT') && urlObj.pathname === '/api/user/addresses') return handleUserAddressesUpsert(req, res);
  if (req.method === 'DELETE' && urlObj.pathname === '/api/user/addresses') return handleUserAddressDelete(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/user/avatar') return handleUserAvatarUpload(req, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/register') return handleVendorRegister(req, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/login') return handleVendorLogin(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/login') return handleVendorLoginGet(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendors/nearby') return handleNearbyVendors(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/public') return handleVendorPublic(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/admin/login') return handleAdminLogin(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/overview') return handleAdminOverview(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/vendors') return handleAdminVendors(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/admin/vendors/status') return handleAdminVendorStatusUpdate(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/vendor/profile') return handleAdminVendorProfile(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/orders') return handleAdminOrders(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/sales/daily') return handleAdminSalesDaily(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/sales/vendor-daily') return handleAdminSalesVendorDaily(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/sales/monthly') return handleAdminSalesMonthly(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/sales/comparison') return handleAdminSalesComparison(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/sales/location') return handleAdminSalesLocation(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/locations') return handleAdminLocationsGet(res);
  if ((req.method === 'POST' || req.method === 'PUT') && urlObj.pathname === '/api/admin/locations') return handleAdminLocationsUpsert(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/categories') return handleAdminCategoriesGet(res);
  if ((req.method === 'POST' || req.method === 'PUT') && urlObj.pathname === '/api/admin/categories') return handleAdminCategoriesUpsert(req, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/admin/master-products') return handleAdminProductsGet(res);
  if ((req.method === 'POST' || req.method === 'PUT') && urlObj.pathname === '/api/admin/master-products') return handleAdminProductsUpsert(req, res);

  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/dashboard-data') return handleVendorDashboardData(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/master-products') return handleMasterProducts(res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/products') return handleVendorProducts(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/products') return handleVendorProductCreate(req, res);
  if (req.method === 'PUT' && urlObj.pathname === '/api/vendor/products') return handleVendorProductUpdate(req, res);
  if (req.method === 'DELETE' && urlObj.pathname === '/api/vendor/products') return handleVendorProductDelete(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/products/toggle') return handleVendorProductToggle(req, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/select-master-products') return handleVendorSelectMasterProducts(req, res);

  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/orders') return handleVendorOrders(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/order-status') return handleVendorOrderStatusUpdate(req, res);

  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/report/daily') return handleDailyReport(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/report/summary') return handleSalesSummary(urlObj, res);
  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/analytics') return handleSalesAnalytics(urlObj, res);

  if (req.method === 'GET' && urlObj.pathname === '/api/vendor/profile') return handleProfileGet(urlObj, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/profile/update') return handleProfileUpdate(req, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/profile/reupload') return handleProfileDocumentReupload(req, res);
  if (req.method === 'POST' && urlObj.pathname === '/api/vendor/logout') return handleVendorLogout(req, res);

  if (req.method === 'GET') return serveStatic(urlObj, res);

  return send(res, 405, 'Method not allowed');
});

server.listen(PORT, () => {
  const cfg = getDbConfig();
  ensureMasterVendorsXmlFile();
  ensureMasterProductsXmlFile();
  ensureAuthTables()
    .then(() => {
      console.log('MySQL auth storage ready');
    })
    .catch(err => {
      console.error('MySQL auth storage not ready:', err.message);
    });
  console.log(`MySQL target => ${cfg.user}@${cfg.host}:${cfg.port}/${cfg.database}`);
  console.log(`Ajeeb server running at http://localhost:${PORT}`);
});
