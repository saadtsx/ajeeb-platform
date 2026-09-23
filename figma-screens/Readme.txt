Auth Storage Migration (MySQL)

Login/registration data is now stored in MySQL for:
- Customer register/login (`/api/register`, `/api/login`)
- Customer profile (`/api/user/profile`, `/api/user/profile/update`)
- Customer avatar upload (`/api/user/avatar`)
- Customer addresses (`/api/user/addresses`)
- Vendor register/login (`/api/vendor/register`, `/api/vendor/login`)

Files:
- Server: `server.js`
- SQL schema: `data/mysql_auth_schema.sql`

1) Install dependency (inside `figma-screens`)
```
npm install mysql2
```

2) Configure DB env vars before running server
MAMP defaults:
```
export DB_HOST=127.0.0.1
export DB_PORT=8889
export DB_USER=root
export DB_PASSWORD=root
export DB_NAME=ajeeb_platform
```

3) Create schema manually (optional, server auto-creates tables too)
```
mysql -u your_mysql_user -p ajeeb_platform < data/mysql_auth_schema.sql
```

4) Run server (from `figma-screens`)
```
node server.js
node figma-screens/server.js
``````````

5) Open
```
http://localhost:8080/home.html
http://localhost:8080/admin-auth.html
```

Notes:
- Existing XML-based auth data is not used by login/register endpoints anymore.
- Vendor operational XML files (`data/vendors/<vendorId>/...`) are still generated for dashboard modules.
- Default admin credential (seeded automatically): `admin` / `Admin@123`
