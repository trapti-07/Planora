# Planora — College Event Management System

Planora is a full-stack College Event Management System built with React, Node.js, Express, and MongoDB.

## Features Implemented

- **5 Role-Based Portals**: Student, Faculty, HOD, Director, and Admin.
- **Role-Specific Registration & Dev Test Verification**: Separate registration forms for Student, Faculty, HOD, and Director with backend verification against development-only test records (`ENABLE_DEV_VERIFICATION=true` in non-production). Admin accounts are provisioned strictly via `npm run setup-admin`.
- **Event Proposal & Multi-Stage Approval Workflow**: Students submit proposals, HODs review department proposals (approve/publish, forward to Director, or reject with reason), Directors review institute-level proposals, with automatic venue & time conflict detection and full `ApprovalHistory`.
- **QR Code Event Registration & Automatic Department Records**: Every published event generates a unique QR code. Scanning redirects unauthenticated students to login and returns to the registration form, auto-fills student profile details, prevents duplicate registrations, and automatically links registration records to the student's assigned department for Faculty & HOD dashboards.
- **Admin Management & Audit Logs**: User management, role/department assignment, account activation/deactivation, department management, and system audit logs.

## Running Locally

### 1. Backend
```bash
cd backend
npm install
npm run setup-admin
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 3. End-to-End Verification
```bash
cd backend
node scripts/verifyAllFlows.js
```
