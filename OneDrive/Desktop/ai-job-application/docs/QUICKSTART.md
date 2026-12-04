# Quick Start Guide

Get the AI Job Application Platform running in 10 minutes.

## Prerequisites

✅ Node.js 18+ installed  
✅ Supabase account created  
✅ OpenAI API key obtained

## 5-Minute Setup

### 1. Clone and Install (2 min)

```bash
git clone <repository-url>
cd ai-job-application-platform
npm run install:all
```

### 2. Configure Supabase (2 min)

1. Create a new project at [supabase.com](https://supabase.com)
2. Copy the database schema from `docs/database-schema.md`
3. Paste and run in Supabase SQL Editor
4. Create three storage buckets: `cvs`, `documents`, `generated_documents`

### 3. Set Environment Variables (1 min)

**Backend (.env):**
```bash
cd backend
cp .env.example .env
# Edit with your values:
# - SUPABASE_URL
# - SUPABASE_ANON_KEY
# - SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_KEY)
# - JWT_SECRET (generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
# - OPENAI_API_KEY
```

**Frontend (.env):**
```bash
cd ../frontend
cp .env.example .env
# Edit with your values:
# - VITE_SUPABASE_URL
# - VITE_SUPABASE_ANON_KEY
```

### 4. Start Development Servers (5 seconds)

```bash
cd ..
npm run dev
```

🎉 **Done!**
- Frontend: http://localhost:5173
- Backend: http://localhost:3001
- Health Check: http://localhost:3001/health

## What's Next?

### Test the Platform

1. **Register a new account**
   - Go to http://localhost:5173
   - Click "Sign Up"
   - Fill in your details

2. **Complete your profile**
   - Add job preferences
   - Upload a CV
   - Review extracted information

3. **Browse jobs**
   - Search for vacancies
   - View match scores
   - Save interesting roles

4. **Create an application**
   - Select a job
   - Generate tailored CV
   - Draft cover letter
   - Review and approve

## Development Workflow

### Daily Development

```bash
# Start everything
npm run dev

# Or start separately:
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

### Check Types

```bash
# Frontend
cd frontend && npx tsc --noEmit

# Backend
cd backend && npx tsc --noEmit
```

### Run Linters

```bash
npm run lint
```

## Common Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend and backend |
| `npm run build` | Build for production |
| `npm run install:all` | Install all dependencies |
| `npm run lint` | Run linters |

## Project Structure

```
├── frontend/          # React + TypeScript
│   ├── src/
│   │   ├── components/   # UI components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API services
│   │   ├── store/        # State management
│   │   └── types/        # TypeScript types
│
├── backend/           # Node.js + Express
│   ├── src/
│   │   ├── controllers/  # Request handlers
│   │   ├── routes/       # API routes
│   │   ├── services/     # Business logic
│   │   ├── middleware/   # Express middleware
│   │   └── types/        # TypeScript types
│
└── docs/              # Documentation
```

## Need Help?

### Troubleshooting

**Database errors?**
- Check Supabase connection
- Verify RLS policies are enabled
- Ensure tables were created

**Auth errors?**
- Verify JWT_SECRET is set
- Check Supabase keys are correct

**File upload errors?**
- Ensure storage buckets exist
- Check RLS policies on storage

### Resources

- 📘 [Full Setup Guide](./SETUP_GUIDE.md)
- 📊 [Database Schema](./database-schema.md)
- 🗺️ [Project Roadmap](./ROADMAP.md)
- 📋 [API Documentation](./API.md) *(coming soon)*

## What to Build First

Follow this order for MVP development:

1. ✅ **Authentication** (register, login, password reset)
2. ✅ **Profile Management** (preferences, basic info)
3. ✅ **CV Upload** (file handling, storage)
4. ✅ **CV Extraction** (AI parsing, user confirmation)
5. ✅ **Job Listings** (search, filters, display)
6. ✅ **Job Matching** (AI scoring, explanations)
7. ✅ **Application Prep** (CV tailoring, cover letter)
8. ✅ **Application Review** (approval flow)
9. ✅ **Application Tracking** (status updates, dashboard)
10. ✅ **Notifications** (reminders, alerts)

## Development Tips

### Code Style

- Use TypeScript strict mode
- Follow functional React patterns
- Keep components small and focused
- Write self-documenting code
- Add comments for complex logic

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/job-matching

# Make changes, commit often
git add .
git commit -m "feat: implement job matching algorithm"

# Push and create PR
git push origin feature/job-matching
```

### Testing Locally

1. Use different ports for multiple instances
2. Test with real data (anonymized CVs)
3. Test offline PWA functionality
4. Test on mobile devices
5. Test with slow network (Chrome DevTools)

## Production Checklist

Before deploying:

- [ ] Set `NODE_ENV=production`
- [ ] Use strong JWT secret
- [ ] Enable HTTPS
- [ ] Configure CORS properly
- [ ] Set up error monitoring
- [ ] Configure backups
- [ ] Review security settings
- [ ] Test all features
- [ ] Load test API endpoints
- [ ] Set up monitoring

## Get Coding! 🚀

The foundation is set. Time to build an amazing product that helps job seekers succeed!

**Pro tip:** Start with the user journey. Build features in the order users will experience them.
