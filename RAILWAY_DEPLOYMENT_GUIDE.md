# Railway Deployment Guide - PhishX

Complete step-by-step guide to deploy PhishX on Railway.

---

## ✅ **Step 1: Setup (5 minutes)**

### 1.1 Create Railway Account
```
Visit: https://railway.app
Click: "Sign up with GitHub"
Authorize Railway
```

### 1.2 Install Railway CLI
```powershell
npm install -g @railway/cli
# Or using:
winget install railwayapp.railway
```

### 1.3 Login to Railway
```powershell
railway login
# Browser opens, authorize
```

---

## 📦 **Step 2: Setup PostgreSQL on Railway**

### 2.1 Create New Project
```powershell
railway init
# Choose: Create new project
# Name: PhishX
```

### 2.2 Add PostgreSQL Database
```powershell
railway add
# Select: PostgreSQL
# Wait for deployment (2-3 minutes)
```

### 2.3 Get Database URL
```powershell
railway variables
# Copy the DATABASE_URL value
# Format: postgresql://user:pass@host:port/dbname
```

---

## 🔧 **Step 3: Configure Backend**

### 3.1 Build Backend
```powershell
cd Backend
npm run build
# Creates dist/ folder
```

### 3.2 Create .env.production
```
DATABASE_URL=postgresql://user:pass@host:port/dbname
JWT_SECRET=your-super-secret-key-min-32-chars
NODE_ENV=production
FRONTEND_URL=https://your-frontend.vercel.app
PUSHOVER_API_TOKEN=your-pushover-token
PUSHOVER_USER_KEY=your-pushover-key
VIRUSTOTAL_API_KEY=your-vt-key
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
GOOGLE_CLIENT_ID=your-google-id
GOOGLE_CLIENT_SECRET=your-google-secret
GOOGLE_REDIRECT_URI=https://your-backend.railway.app/auth/google/callback
MICROSOFT_CLIENT_ID=your-microsoft-id
MICROSOFT_CLIENT_SECRET=your-microsoft-secret
MICROSOFT_REDIRECT_URI=https://your-backend.railway.app/auth/microsoft/callback
MICROSOFT_TENANT_ID=your-tenant-id
```

### 3.3 Deploy Backend
```powershell
cd Backend

# Set Railway environment variables
railway variables set NODE_ENV=production

# Add all your .env variables
railway variables set JWT_SECRET="your-secret"
railway variables set FRONTEND_URL="https://your-frontend.vercel.app"
# ... add rest of variables

# Deploy
railway up

# Get deployment URL
railway open
```

---

## 🎨 **Step 4: Configure Frontend**

### 4.1 Create .env.production
```
VITE_API_URL=https://your-backend-url.railway.app
VITE_APP_NAME=PhishX
```

### 4.2 Build for Production
```powershell
cd Frontend
npm run build
# Creates dist/ folder
```

### 4.3 Deploy to Vercel
```powershell
npm install -g vercel
vercel --prod

# Follow prompts
# Link to existing project or create new
```

---

## 📊 **Step 5: Run Migrations**

### 5.1 Connect to Railway Backend
```powershell
cd Backend

# SSH into Railway container
railway shell

# Run migrations
npm run db:setup

# Create admin user
npm run db:init-admin
```

---

## ✨ **Step 6: Verify Deployment**

### 6.1 Test Backend API
```
curl https://your-backend.railway.app/api/docs
# Should return Swagger UI
```

### 6.2 Test Frontend
```
Visit: https://your-frontend.vercel.app
Should load without errors
```

### 6.3 Test Email Sync
```
Backend logs should show:
📧 Email Sync Worker started
✅ API Server running
```

---

## 🔗 **Environment Variables Reference**

```
BACKEND_URL=https://your-app-xxxx.railway.app
FRONTEND_URL=https://your-app-xxxx.vercel.app

Database (from Railway):
DATABASE_URL=postgresql://...

OAuth Callbacks:
Google: https://your-app-xxxx.railway.app/auth/google/callback
Microsoft: https://your-app-xxxx.railway.app/auth/microsoft/callback
```

---

## 🐛 **Troubleshooting**

### Backend won't start?
```powershell
railway logs
# Check for errors
```

### Database connection error?
```powershell
railway variables
# Verify DATABASE_URL is set correctly
```

### Email sync not running?
```
Check: EMAIL_SYNC_WORKER is enabled
Check: Node process is running (not Serverless)
```

---

## 💰 **Costs (Approximate)**

| Service | Free Tier | Cost |
|---------|-----------|------|
| Railway (Backend + DB) | $5 credit/month | FREE (hobby tier) |
| Vercel (Frontend) | Unlimited | FREE |
| **Total** | - | **FREE** |

---

## 📝 **Quick Command Reference**

```powershell
# Login
railway login

# View logs
railway logs

# SSH into container
railway shell

# Set environment variable
railway variables set VAR_NAME=value

# Deploy
railway up

# Open dashboard
railway open

# Remove service
railway remove
```

---

## ✅ **Deployment Checklist**

- [ ] Railway account created
- [ ] PostgreSQL database added
- [ ] DATABASE_URL copied
- [ ] Backend .env.production created
- [ ] Backend built (npm run build)
- [ ] Backend deployed to Railway
- [ ] Migrations run (npm run db:setup)
- [ ] Admin user created (npm run db:init-admin)
- [ ] Frontend .env.production created
- [ ] Frontend built (npm run build)
- [ ] Frontend deployed to Vercel
- [ ] Environment variables configured
- [ ] Backend API accessible
- [ ] Frontend loads without errors
- [ ] Email sync worker active

---

## 🎉 **Success!**

Your PhishX is now live! 🚀

**Access URLs:**
- Frontend: https://your-app.vercel.app
- Backend API: https://your-app.railway.app
- Swagger Docs: https://your-app.railway.app/api-docs

---

## 📞 **Support**

- Railway Docs: https://docs.railway.app
- Vercel Docs: https://vercel.com/docs
- PhishX GitHub: [Your repo URL]
