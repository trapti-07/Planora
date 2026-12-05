/**
 * Protected Setup Script
 * Creates the initial Admin account from environment variables and ensures
 * standard college departments exist if the Department collection is empty.
 * Admin is NEVER created via public registration.
 */
const connectDB = require('../config/db');
const config = require('../config/env');
const User = require('../models/User');
const Department = require('../models/Department');
const { createAuditLog } = require('../utils/auditLogger');

const DEFAULT_DEPARTMENTS = [
  {
    name: 'Computer Science & Engineering',
    code: 'CSE',
    description: 'Department of Computer Science and Engineering',
  },
  {
    name: 'Electronics & Communication Engineering',
    code: 'ECE',
    description: 'Department of Electronics and Communication Engineering',
  },
  {
    name: 'Mechanical Engineering',
    code: 'ME',
    description: 'Department of Mechanical Engineering',
  },
  {
    name: 'Civil Engineering',
    code: 'CE',
    description: 'Department of Civil Engineering',
  },
  {
    name: 'Information Technology',
    code: 'IT',
    description: 'Department of Information Technology',
  },
];

async function runSetup() {
  await connectDB();

  // 1. Ensure Departments exist (only create missing defaults if none exist)
  const deptCount = await Department.countDocuments();
  if (deptCount === 0) {
    await Department.insertMany(DEFAULT_DEPARTMENTS);
    console.log(`Seeded ${DEFAULT_DEPARTMENTS.length} default departments.`);
  } else {
    console.log(`Departments already exist (${deptCount}). Skipping default department seed.`);
  }

  // 2. Ensure Admin account exists from protected env config
  if (!config.admin.password || config.admin.password.length < 8) {
    console.error('ADMIN_PASSWORD must be set in .env with at least 8 characters.');
    process.exit(1);
  }

  const existingAdmin = await User.findOne({ role: 'Admin', email: config.admin.email });
  if (!existingAdmin) {
    const admin = await User.create({
      fullName: config.admin.fullName,
      email: config.admin.email,
      password: config.admin.password,
      role: 'Admin',
      employeeId: config.admin.employeeId,
      designation: config.admin.designation,
      isActive: true,
      isDevVerified: false,
    });
    await createAuditLog({
      actor: admin,
      action: 'ADMIN_BOOTSTRAP',
      targetType: 'User',
      targetId: admin._id,
      details: `Protected Admin account initialized (${admin.email})`,
    });
    console.log(`Protected Admin created: ${admin.email}`);
  } else {
    console.log(`Admin account already exists: ${existingAdmin.email}`);
  }

  process.exit(0);
}

runSetup().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
