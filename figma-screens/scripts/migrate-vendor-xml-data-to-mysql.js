const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const ROOT = path.resolve(__dirname, '..');
const VENDORS_DIR = path.join(ROOT, 'data', 'vendors');

function getTagValue(xml, tagName, fallback = '') {
  const match = xml.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`));
  return match ? match[1].trim() : fallback;
}

function toMysqlDate(isoString) {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return null;
  const pad = v => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function env(name, fallback = '') {
  return process.env[name] !== undefined ? process.env[name] : fallback;
}

function dbConfig() {
  return {
    host: env('DB_HOST', '127.0.0.1'),
    port: Number(env('DB_PORT', '3306')),
    user: env('DB_USER', ''),
    password: env('DB_PASSWORD', ''),
    database: env('DB_NAME', '')
  };
}

async function ensureTables(pool) {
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

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendor_id VARCHAR(20) NOT NULL,
      product_id VARCHAR(80) NOT NULL,
      name VARCHAR(255) DEFAULT '',
      description TEXT,
      price DECIMAL(12,2) DEFAULT 0,
      discount DECIMAL(12,2) DEFAULT 0,
      stock INT DEFAULT 0,
      availability VARCHAR(80) DEFAULT 'In Stock',
      image_path VARCHAR(255) DEFAULT '',
      category VARCHAR(120) DEFAULT '',
      source VARCHAR(80) DEFAULT 'custom',
      created_at DATETIME NULL,
      updated_at DATETIME NULL,
      UNIQUE KEY uniq_vendor_product (vendor_id, product_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendor_id VARCHAR(20) NOT NULL,
      order_id VARCHAR(80) NOT NULL,
      customer_name VARCHAR(255) DEFAULT '',
      customer_phone VARCHAR(20) DEFAULT '',
      customer_address VARCHAR(255) DEFAULT '',
      cod VARCHAR(10) DEFAULT 'Yes',
      total DECIMAL(12,2) DEFAULT 0,
      status VARCHAR(60) DEFAULT 'pending',
      vendor_note TEXT,
      date_time DATETIME NULL,
      UNIQUE KEY uniq_vendor_order (vendor_id, order_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_order_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendor_id VARCHAR(20) NOT NULL,
      order_id VARCHAR(80) NOT NULL,
      product_id VARCHAR(80) DEFAULT '',
      product_name VARCHAR(255) DEFAULT '',
      qty INT DEFAULT 0,
      price DECIMAL(12,2) DEFAULT 0
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_sales_xml (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendor_id VARCHAR(20) NOT NULL,
      xml_payload MEDIUMTEXT,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_vendor_sales_xml (vendor_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_daily_reports_xml (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vendor_id VARCHAR(20) NOT NULL,
      report_date DATE NOT NULL,
      xml_payload MEDIUMTEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_vendor_daily_report (vendor_id, report_date)
    )
  `);
}

function parseProfile(vendorId, xml) {
  const documentsXml = getTagValue(xml, 'documents');
  return {
    vendorId,
    shopName: getTagValue(xml, 'shopName') || getTagValue(xml, 'businessName'),
    phone: getTagValue(xml, 'phone'),
    address: getTagValue(xml, 'address'),
    location: getTagValue(xml, 'location'),
    logoPath: getTagValue(xml, 'logoPath'),
    nationalIdPath: getTagValue(documentsXml, 'nationalIdPath'),
    shopRegistrationPath: getTagValue(documentsXml, 'shopRegistrationPath'),
    verificationStatus: getTagValue(documentsXml, 'verificationStatus') || 'pending',
    adminNote: getTagValue(documentsXml, 'adminNote')
  };
}

function parseProducts(xml) {
  const blocks = xml.match(/<product>[\s\S]*?<\/product>/g) || [];
  return blocks.map(block => ({
    productId: getTagValue(block, 'productId'),
    name: getTagValue(block, 'name'),
    description: getTagValue(block, 'description'),
    price: Number(getTagValue(block, 'price') || 0),
    discount: Number(getTagValue(block, 'discount') || 0),
    stock: Number(getTagValue(block, 'stock') || 0),
    availability: getTagValue(block, 'availability') || 'In Stock',
    imagePath: getTagValue(block, 'imagePath'),
    category: getTagValue(block, 'category'),
    source: getTagValue(block, 'source') || 'custom',
    createdAt: getTagValue(block, 'createdAt'),
    updatedAt: getTagValue(block, 'updatedAt')
  })).filter(item => item.productId);
}

function parseOrders(xml) {
  const blocks = xml.match(/<order>[\s\S]*?<\/order>/g) || [];
  return blocks.map(block => {
    const itemsXml = getTagValue(block, 'items');
    const itemBlocks = itemsXml.match(/<item>[\s\S]*?<\/item>/g) || [];
    return {
      orderId: getTagValue(block, 'orderId'),
      customerName: getTagValue(block, 'customerName'),
      customerPhone: getTagValue(block, 'customerPhone'),
      customerAddress: getTagValue(block, 'customerAddress'),
      cod: getTagValue(block, 'cod') || 'Yes',
      total: Number(getTagValue(block, 'total') || 0),
      status: getTagValue(block, 'status') || 'pending',
      vendorNote: getTagValue(block, 'vendorNote'),
      dateTime: getTagValue(block, 'dateTime'),
      items: itemBlocks.map(item => ({
        productId: getTagValue(item, 'productId'),
        productName: getTagValue(item, 'productName'),
        qty: Number(getTagValue(item, 'qty') || 0),
        price: Number(getTagValue(item, 'price') || 0)
      }))
    };
  }).filter(item => item.orderId);
}

async function migrateVendor(pool, vendorId) {
  const vendorPath = path.join(VENDORS_DIR, vendorId);
  const profilePath = path.join(vendorPath, 'profile.xml');
  const productsPath = path.join(vendorPath, 'products.xml');
  const ordersPath = path.join(vendorPath, 'orders.xml');
  const salesPath = path.join(vendorPath, 'sales.xml');
  const reportsDir = path.join(vendorPath, 'reports');

  if (fs.existsSync(profilePath)) {
    const profile = parseProfile(vendorId, fs.readFileSync(profilePath, 'utf8'));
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

  if (fs.existsSync(productsPath)) {
    const products = parseProducts(fs.readFileSync(productsPath, 'utf8'));
    await pool.query('DELETE FROM vendor_products WHERE vendor_id = ?', [vendorId]);
    for (const p of products) {
      await pool.query(
        `INSERT INTO vendor_products
          (vendor_id, product_id, name, description, price, discount, stock, availability, image_path, category, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          vendorId,
          p.productId,
          p.name || '',
          p.description || '',
          p.price || 0,
          p.discount || 0,
          p.stock || 0,
          p.availability || 'In Stock',
          p.imagePath || '',
          p.category || '',
          p.source || 'custom',
          toMysqlDate(p.createdAt),
          toMysqlDate(p.updatedAt)
        ]
      );
    }
  }

  if (fs.existsSync(ordersPath)) {
    const orders = parseOrders(fs.readFileSync(ordersPath, 'utf8'));
    await pool.query('DELETE FROM vendor_order_items WHERE vendor_id = ?', [vendorId]);
    await pool.query('DELETE FROM vendor_orders WHERE vendor_id = ?', [vendorId]);
    for (const o of orders) {
      await pool.query(
        `INSERT INTO vendor_orders
          (vendor_id, order_id, customer_name, customer_phone, customer_address, cod, total, status, vendor_note, date_time)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          vendorId,
          o.orderId,
          o.customerName || '',
          o.customerPhone || '',
          o.customerAddress || '',
          o.cod || 'Yes',
          o.total || 0,
          o.status || 'pending',
          o.vendorNote || '',
          toMysqlDate(o.dateTime)
        ]
      );
      for (const item of o.items) {
        await pool.query(
          `INSERT INTO vendor_order_items
            (vendor_id, order_id, product_id, product_name, qty, price)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            vendorId,
            o.orderId,
            item.productId || '',
            item.productName || '',
            item.qty || 0,
            item.price || 0
          ]
        );
      }
    }
  }

  if (fs.existsSync(salesPath)) {
    const xmlPayload = fs.readFileSync(salesPath, 'utf8');
    await pool.query(
      `INSERT INTO vendor_sales_xml (vendor_id, xml_payload)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE xml_payload = VALUES(xml_payload)`,
      [vendorId, xmlPayload]
    );
  }

  if (fs.existsSync(reportsDir)) {
    const files = fs.readdirSync(reportsDir).filter(name => /^daily_\d{8}\.xml$/.test(name));
    for (const fileName of files) {
      const datePart = fileName.replace('daily_', '').replace('.xml', '');
      const reportDate = `${datePart.slice(0, 4)}-${datePart.slice(4, 6)}-${datePart.slice(6, 8)}`;
      const xmlPayload = fs.readFileSync(path.join(reportsDir, fileName), 'utf8');
      await pool.query(
        `INSERT INTO vendor_daily_reports_xml (vendor_id, report_date, xml_payload)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE xml_payload = VALUES(xml_payload)`,
        [vendorId, reportDate, xmlPayload]
      );
    }
  }
}

async function main() {
  const cfg = dbConfig();
  if (!cfg.user || !cfg.database) {
    throw new Error('Missing DB config. Set DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME');
  }

  const pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10
  });

  try {
    await ensureTables(pool);
    const vendorIds = fs.existsSync(VENDORS_DIR)
      ? fs.readdirSync(VENDORS_DIR).filter(name => /^VND\d+$/i.test(name))
      : [];

    let migrated = 0;
    for (const vendorId of vendorIds) {
      await migrateVendor(pool, vendorId);
      migrated += 1;
    }

    console.log(`Vendor folders migrated: ${migrated}`);
    console.log('Vendor XML data migration completed.');
  } finally {
    await pool.end();
  }
}

main().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
