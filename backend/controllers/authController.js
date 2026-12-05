const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { DEV_TEST_RECORDS, verifyDevRecord } = require('../config/devTestRecords');
const User = require('../models/User');
const Department = require('../models/Department');
const { createAuditLog } = require('../utils/auditLogger');
const {
  isValidObjectId,
  isNonEmptyString,
  isValidEmail,
  isValidPhone,
} = require('../middleware/validateMiddleware');

const STAFF_REGISTER_ROLES = ['Faculty', 'HOD', 'Director'];

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function validateCommonRegistrationInput({ fullName, email, password, confirmPassword, mobileNumber }) {
  if (!isNonEmptyString(fullName) || fullName.trim().length < 2) {
    return 'Full name must be at least 2 characters.';
  }
  if (!isValidEmail(email)) {
    return 'Please enter a valid college email address.';
  }
  if (!password || password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  if (!isNonEmptyString(mobileNumber) || !isValidPhone(mobileNumber)) {
    return 'Please provide a valid mobile number.';
  }
  return null;
}

// GET /api/auth/dev-status
exports.getDevStatus = (req, res) => {
  res.json({
    success: true,
    devVerificationEnabled: config.enableDevVerification,
    testRecords: config.enableDevVerification ? DEV_TEST_RECORDS : null,
  });
};

// POST /api/auth/register/student
// Public student registration: no dev test-record verification; backend always assigns role = 'Student'.
exports.registerStudent = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      department: departmentId,
      enrollmentNumber,
      semester,
      mobileNumber,
    } = req.body;

    // Never trust any role submitted by the frontend
    const assignedRole = 'Student';

    const commonError = validateCommonRegistrationInput({
      fullName,
      email,
      password,
      confirmPassword,
      mobileNumber,
    });
    if (commonError) {
      return res.status(400).json({ success: false, message: commonError });
    }

    if (!departmentId || !isValidObjectId(departmentId)) {
      return res.status(400).json({ success: false, message: 'Please select a valid department.' });
    }
    const deptDoc = await Department.findOne({ _id: departmentId, isActive: true });
    if (!deptDoc) {
      return res.status(400).json({ success: false, message: 'Selected department does not exist or is inactive.' });
    }

    if (!isNonEmptyString(enrollmentNumber)) {
      return res.status(400).json({ success: false, message: 'Enrollment Number is required for Students.' });
    }
    const semNum = Number(semester);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 10) {
      return res.status(400).json({ success: false, message: 'Semester must be a number between 1 and 10.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedEnrollment = enrollmentNumber.trim().toUpperCase();

    const [existingEmail, existingEnroll] = await Promise.all([
      User.findOne({ email: normalizedEmail }),
      User.findOne({ enrollmentNumber: normalizedEnrollment }),
    ]);

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'An account with this college email already exists.',
      });
    }
    if (existingEnroll) {
      return res.status(409).json({
        success: false,
        message: 'An account with this Enrollment Number already exists.',
      });
    }

    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      role: assignedRole,
      department: deptDoc._id,
      enrollmentNumber: normalizedEnrollment,
      semester: semNum,
      mobileNumber: mobileNumber ? mobileNumber.trim() : '',
      isActive: true,
      isDevVerified: false,
      lastLoginAt: new Date(),
    });

    const populatedUser = await User.findById(user._id).populate('department', 'name code');
    const token = signToken(populatedUser);

    await createAuditLog({
      actor: populatedUser,
      action: 'STUDENT_REGISTERED',
      targetType: 'User',
      targetId: populatedUser._id,
      details: `Student registered directly (${populatedUser.email}, ${populatedUser.enrollmentNumber})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Student account created successfully.',
      token,
      user: populatedUser,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/register (Staff: Faculty, HOD, Director with dev test verification; Admin always blocked)
exports.register = async (req, res, next) => {
  try {
    const {
      role,
      fullName,
      email,
      password,
      confirmPassword,
      department: departmentId,
      employeeId,
      designation,
      mobileNumber,
      devVerificationCode,
    } = req.body;

    // 1. Strictly prohibit Admin or invalid role registration
    if (!role || !STAFF_REGISTER_ROLES.includes(role)) {
      return res.status(403).json({
        success: false,
        message: 'Staff registration is only allowed for Faculty, HOD, or Director roles. Students must use Student registration.',
      });
    }

    // 2. Enforce Development Mode Test Verification gate for staff accounts
    if (!config.enableDevVerification) {
      return res.status(403).json({
        success: false,
        message:
          'Staff self-registration is disabled in production mode until official college records verification is connected.',
      });
    }

    // 3. Validate common fields
    const commonError = validateCommonRegistrationInput({
      fullName,
      email,
      password,
      confirmPassword,
      mobileNumber,
    });
    if (commonError) {
      return res.status(400).json({ success: false, message: commonError });
    }

    // 4. Role-specific validation and department lookup
    let deptDoc = null;
    if (role === 'Faculty' || role === 'HOD') {
      if (!departmentId || !isValidObjectId(departmentId)) {
        return res.status(400).json({ success: false, message: 'Please select a valid department.' });
      }
      deptDoc = await Department.findOne({ _id: departmentId, isActive: true });
      if (!deptDoc) {
        return res.status(400).json({ success: false, message: 'Selected department does not exist or is inactive.' });
      }
    }

    if (!isNonEmptyString(employeeId)) {
      return res.status(400).json({ success: false, message: `Employee ID is required for ${role}.` });
    }
    if (!isNonEmptyString(designation)) {
      return res.status(400).json({ success: false, message: `Designation is required for ${role}.` });
    }

    // 5. Verify identity and role against separate development test records
    const verification = verifyDevRecord({
      role,
      email,
      departmentCode: deptDoc ? deptDoc.code : null,
      employeeId,
      devVerificationCode,
    });

    if (!verification.valid) {
      await createAuditLog({
        action: 'DEV_REGISTRATION_REJECTED',
        targetType: 'User',
        details: `Failed dev verification for role=${role}, email=${email}: ${verification.reason}`,
        req,
      });
      return res.status(403).json({
        success: false,
        message: verification.reason,
      });
    }

    // 6. Check duplicates
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedEmpId = employeeId.trim().toUpperCase();

    const [existingEmail, existingEmp] = await Promise.all([
      User.findOne({ email: normalizedEmail }),
      User.findOne({ employeeId: normalizedEmpId }),
    ]);

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'An account with this college email already exists.',
      });
    }
    if (existingEmp) {
      return res.status(409).json({
        success: false,
        message: 'An account with this Employee ID already exists.',
      });
    }

    // 7. Create Staff User
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      role,
      department: deptDoc ? deptDoc._id : null,
      employeeId: normalizedEmpId,
      designation: designation.trim(),
      mobileNumber: mobileNumber ? mobileNumber.trim() : '',
      isActive: true,
      isDevVerified: true,
      lastLoginAt: new Date(),
    });

    const populatedUser = await User.findById(user._id).populate('department', 'name code');
    const token = signToken(populatedUser);

    await createAuditLog({
      actor: populatedUser,
      action: 'USER_REGISTERED',
      targetType: 'User',
      targetId: populatedUser._id,
      details: `${role} registered via dev verification (${populatedUser.email})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: `${role} account created successfully.`,
      token,
      user: populatedUser,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
exports.login = async (req, res, next) => {
  const { email, password } = req.body;
  console.log(req.body);
  try {
    if (!isValidEmail(email) || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email and password.',
      });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() })
      .select('+password')
      .populate('department', 'name code');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact the Administrator.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user);

    await createAuditLog({
      actor: user,
      action: 'USER_LOGIN',
      targetType: 'User',
      targetId: user._id,
      details: `${user.role} logged in`,
      req,
    });

    const userObj = user.toJSON();
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: userObj,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  res.json({
    success: true,
    user: req.user,
  });
};

// PUT /api/auth/profile
exports.updateProfile = async (req, res, next) => {
  try {
    const { fullName, mobileNumber, semester, designation, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (fullName !== undefined) {
      if (!isNonEmptyString(fullName) || fullName.trim().length < 2) {
        return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      }
      user.fullName = fullName.trim();
    }

    if (mobileNumber !== undefined) {
      if (!isValidPhone(mobileNumber)) {
        return res.status(400).json({ success: false, message: 'Invalid mobile number format.' });
      }
      user.mobileNumber = mobileNumber.trim();
    }

    if (user.role === 'Student' && semester !== undefined) {
      const semNum = Number(semester);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 10) {
        return res.status(400).json({ success: false, message: 'Semester must be between 1 and 10.' });
      }
      user.semester = semNum;
    }

    if (user.role !== 'Student' && designation !== undefined && isNonEmptyString(designation)) {
      user.designation = designation.trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password.',
        });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters.',
        });
      }
      user.password = newPassword;
    }

    await user.save();
    const updatedUser = await User.findById(user._id).populate('department', 'name code');

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: updatedUser,
    });
  } catch (err) {
    next(err);
  }
};
