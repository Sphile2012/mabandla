# Setup Guide

This guide will help you set up the AI Job Application Platform for development and production.

## Prerequisites

- Node.js 18.x or higher
- npm or yarn
- Supabase account
- OpenAI API key
- Git

## Initial Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd ai-job-application-platform
```

### 2. Install Dependencies

```bash
# Install root dependencies
npm install

# Install all project dependencies (frontend + backend)
npm run install:all
```

### 3. Supabase Setup

#### Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Wait for the project to be fully provisioned
3. Note down your project URL and API keys from Settings > API

#### Set Up Database

1. Use the timestamped SQL files in `supabase/migrations/` as the canonical schema.
2. For a new project, apply migrations in filename order using the Supabase CLI or SQL Editor.
3. For an existing project, check which migrations have already been applied and run only the missing ones. Back up the database first; do not rerun the initial schema migration.
4. Confirm the latest role/security migrations have been applied before enabling employer or admin access. The backend `/ready` endpoint checks the required user-role schema and database connection.

#### Set Up Storage Buckets

1. Go to Storage in your Supabase dashboard
2. Create the following buckets:

**cvs** bucket:
- Name: `cvs`
- Public: `false`
- File size limit: `10 MB`
- Allowed MIME types: `application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document`

**documents** bucket:
- Name: `documents`
- Public: `false`
- File size limit: `10 MB`
- Allowed MIME types: `application/pdf,image/jpeg,image/png,image/jpg`

**generated_documents** bucket:
- Name: `generated_documents`
- Public: `false`
- File size limit: `5 MB`
- Allowed MIME types: `application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document`

#### Configure Storage Policies

For each bucket, add these RLS policies:

```sql
-- Users can upload their own files
CREATE POLICY "Users can upload own files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'cvs' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can view their own files
CREATE POLICY "Users can view own files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'cvs' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can delete their own files
CREATE POLICY "Users can delete own files" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'cvs' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );
```

Repeat for `documents` and `generated_documents` buckets (change bucket_id).

### 4. OpenAI Setup

1. Go to [platform.openai.com](https://platform.openai.com)
2. Create an API key
3. Note down your API key securely

### 5. Environment Configuration

#### Backend Configuration

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` with your actual values:

```env
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# From your Supabase project settings
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJxxxxx...
SUPABASE_SERVICE_ROLE_KEY=eyJxxxxx...

# Generate a secure random string
JWT_SECRET=your_very_secure_random_string_here
JWT_EXPIRES_IN=7d

# From OpenAI
OPENAI_API_KEY=sk-xxxxx...

MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=pdf,doc,docx,jpg,jpeg,png
LOG_LEVEL=info
```

**Generate JWT Secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

#### Frontend Configuration

```bash
cd frontend
cp .env.example .env
```

Edit `frontend/.env`:

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJxxxxx...
VITE_ENABLE_OFFLINE=true
VITE_APP_NAME=AI Job Application Platform
```

### 6. Create Required Directories

```bash
# Backend logs directory
mkdir -p backend/logs

# Uploads directory (for local development)
mkdir -p backend/uploads
```

## Development

### Start Development Servers

From the project root:

```bash
# Start both frontend and backend
npm run dev
```

Or start them separately:

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001
- Health Check: http://localhost:3001/health

### Development Tools

#### TypeScript Type Checking

```bash
# Frontend
cd frontend
npx tsc --noEmit

# Backend
cd backend
npx tsc --noEmit
```

#### Linting

```bash
# Frontend
cd frontend
npm run lint

# Backend
cd backend
npm run lint
```

## Testing

### Test Database Connection

```bash
cd backend
npm run dev
```

Visit http://localhost:3001/health - should return:
```json
{
  "status": "healthy",
  "timestamp": "2024-...",
  "environment": "development"
}
```

### Test Frontend

```bash
cd frontend
npm run dev
```

Visit http://localhost:5173 - should load the application

### Test Supabase Connection

Try registering a new user through the UI or using curl:

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "fullName": "Test User"
  }'
```

## Production Deployment

### 1. Build Applications

```bash
# Build everything
npm run build
```

This creates:
- `frontend/dist/` - Static frontend files
- `backend/dist/` - Compiled backend JavaScript

### 2. Environment Variables for Production

Update your production environment variables:

**Backend:**
```env
NODE_ENV=production
PORT=3001
FRONTEND_URL=https://yourdomain.com

# Use production database
SUPABASE_URL=<production-supabase-url>
SUPABASE_ANON_KEY=<production-key>
SUPABASE_SERVICE_KEY=<production-service-key>

# Strong JWT secret (different from development)
JWT_SECRET=<strong-random-secret>

OPENAI_API_KEY=<your-openai-key>

LOG_LEVEL=warn
```

**Frontend:**
```env
VITE_API_URL=https://api.yourdomain.com
VITE_SUPABASE_URL=<production-supabase-url>
VITE_SUPABASE_ANON_KEY=<production-key>
VITE_ENABLE_OFFLINE=true
```

### 3. Deployment Options

#### Option A: Deploy to Vercel (Frontend) + Railway (Backend)

**Frontend (Vercel):**
1. Push code to GitHub
2. Import project in Vercel
3. Set root directory to `frontend`
4. Add environment variables
5. Deploy

**Backend (Railway):**
1. Create new project in Railway
2. Connect GitHub repository
3. Set root directory to `backend`
4. Add environment variables
5. Deploy

#### Option B: Deploy to DigitalOcean/AWS/Azure

1. Set up a server (Ubuntu 22.04 recommended)
2. Install Node.js 18+
3. Install PM2 for process management:
```bash
npm install -g pm2
```

4. Clone and build:
```bash
git clone <repo>
cd ai-job-application-platform
npm run install:all
npm run build
```

5. Start backend with PM2:
```bash
cd backend
pm2 start dist/index.js --name job-platform-api
pm2 save
pm2 startup
```

6. Serve frontend with Nginx:
```bash
sudo apt install nginx
sudo nano /etc/nginx/sites-available/job-platform
```

Nginx config:
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    root /var/www/job-platform/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

7. Enable site and restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/job-platform /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

8. Set up SSL with Let's Encrypt:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### 4. Database Migrations

For production database updates:

1. Test SQL changes in development first
2. Back up production database
3. Apply only pending files from `supabase/migrations/` during low-traffic periods
4. Verify the migration state and test the application against the updated schema
5. Monitor application logs

## Monitoring

### Backend Logs

```bash
# View logs
tail -f backend/logs/combined.log

# View only errors
tail -f backend/logs/error.log

# With PM2
pm2 logs job-platform-api
```

### Health Checks

Set up monitoring for:
- `https://api.yourdomain.com/health`
- Response time
- Error rates

Recommended tools:
- UptimeRobot (free)
- Pingdom
- New Relic
- DataDog

## Troubleshooting

### Common Issues

**1. Database connection fails**
- Verify Supabase URL and keys
- Check RLS policies are correctly set
- Ensure database tables exist

**2. File uploads fail**
- Check storage bucket exists
- Verify RLS policies on storage
- Check file size limits

**3. OpenAI API errors**
- Verify API key is valid
- Check OpenAI account has credits
- Monitor rate limits

**4. CORS errors**
- Update `FRONTEND_URL` in backend .env
- Check cors configuration in backend/src/index.ts

**5. JWT errors**
- Ensure JWT_SECRET is set and same across deployments
- Check token expiration settings

### Debug Mode

Enable debug logging:

```env
LOG_LEVEL=debug
NODE_ENV=development
```

## Security Checklist

Before going to production:

- [ ] Change all default passwords and secrets
- [ ] Use environment variables for all secrets
- [ ] Enable HTTPS/SSL
- [ ] Configure CORS properly
- [ ] Set up rate limiting
- [ ] Enable Supabase RLS policies
- [ ] Configure proper file upload validation
- [ ] Set up error monitoring
- [ ] Configure backup strategy
- [ ] Review and test authentication flow
- [ ] Implement audit logging
- [ ] Set up security headers (helmet.js configured)
- [ ] Review POPIA compliance requirements

## Support

For issues and questions:
1. Check this documentation
2. Review error logs
3. Check Supabase dashboard for database issues
4. Review GitHub issues
5. Contact development team

## Next Steps

After successful setup:

1. Create admin user
2. Test user registration flow
3. Upload test CV
4. Test job matching
5. Test application flow
6. Configure notification settings
7. Set up monitoring and alerts
8. Review analytics setup

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [React Documentation](https://react.dev)
- [Express.js Documentation](https://expressjs.com)
- [OpenAI API Documentation](https://platform.openai.com/docs)
- [TypeScript Documentation](https://www.typescriptlang.org/docs)
