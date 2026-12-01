SETUP (3 steps)
1. .env file kholo, DATABASE_URL me apna Postgres connection string daalo
   (cloud DB ho to PGSSL=true, local ho to PGSSL=false)
2. Terminal: npm install
3. Terminal: npm start   ->  http://localhost:3000

Table apne aap ban jaata hai (expenses). Kuch manually nahi karna.
Phone me install: Chrome me kholo -> menu -> "Add to Home screen / Install app".
(PWA install ke liye HTTPS hosting chahiye, jaise Render/Railway/Vercel+Node host. localhost pe PC me chalega.)
Categories/amounts badalne ke liye public/app.js ke top me list hai.
