/**
 * DEVELOPMENT-ONLY TEST VERIFICATION RECORDS
 * ---------------------------------------------------------------------------
 * IMPORTANT:
 * - These records are synthetic test credentials used ONLY when
 *   NODE_ENV !== 'production' and ENABLE_DEV_VERIFICATION === 'true'.
 * - They are kept completely separate from MongoDB application collections.
 * - No real college personal data is used.
 * - Backend verifies submitted identity, email, department, role, and
 *   devVerificationCode against these records before creating an account.
 */

const DEV_TEST_RECORDS = {
  Faculty: [
    {
      employeeId: 'FAC-CSE-001',
      email: 'faculty.cse@planora.test',
      departmentCode: 'CSE',
      designation: 'Assistant Professor',
      devVerificationCode: 'DEV-FAC-CSE',
    },
    {
      employeeId: 'FAC-ECE-001',
      email: 'faculty.ece@planora.test',
      departmentCode: 'ECE',
      designation: 'Associate Professor',
      devVerificationCode: 'DEV-FAC-ECE',
    },
    {
      employeeId: 'FAC-ME-001',
      email: 'faculty.me@planora.test',
      departmentCode: 'ME',
      designation: 'Assistant Professor',
      devVerificationCode: 'DEV-FAC-ME',
    },
  ],
  HOD: [
    {
      employeeId: 'HOD-CSE-001',
      email: 'hod.cse@planora.test',
      departmentCode: 'CSE',
      designation: 'Head of Department (CSE)',
      devVerificationCode: 'DEV-HOD-CSE',
    },
    {
      employeeId: 'HOD-ECE-001',
      email: 'hod.ece@planora.test',
      departmentCode: 'ECE',
      designation: 'Head of Department (ECE)',
      devVerificationCode: 'DEV-HOD-ECE',
    },
    {
      employeeId: 'HOD-ME-001',
      email: 'hod.me@planora.test',
      departmentCode: 'ME',
      designation: 'Head of Department (ME)',
      devVerificationCode: 'DEV-HOD-ME',
    },
    {
      employeeId: 'HOD-IT-001',
      email: 'hod.it@planora.test',
      departmentCode: 'IT',
      designation: 'Head of Department (IT)',
      devVerificationCode: 'DEV-HOD-IT',
    },
  ],
  Director: [
    {
      employeeId: 'DIR-INST-001',
      email: 'director@planora.test',
      designation: 'Institute Director',
      devVerificationCode: 'DEV-DIR-INST',
    },
  ],
};

/**
 * Verifies a registration payload against development test records.
 * Returns { valid: boolean, reason?: string, matchedRecord?: object }
 */
function verifyDevRecord({
  role,
  email,
  departmentCode,
  employeeId,
  devVerificationCode,
}) {
  const roleRecords = DEV_TEST_RECORDS[role];
  if (!roleRecords) {
    return { valid: false, reason: 'Registration verification is not permitted for this role.' };
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
  const normalizedCode = (devVerificationCode || '').trim();

  // Faculty, HOD, Director
  const normEmpId = (employeeId || '').trim().toUpperCase();
  const record = roleRecords.find((r) => r.employeeId === normEmpId);
  if (!record) {
    return {
      valid: false,
      reason: `Employee ID does not match any development test ${role} record.`,
    };
  }
  if (record.email !== normalizedEmail) {
    return {
      valid: false,
      reason: `College email does not match the development test ${role} record for this Employee ID.`,
    };
  }
  if ((role === 'Faculty' || role === 'HOD') && record.departmentCode !== (departmentCode || '').trim().toUpperCase()) {
    return {
      valid: false,
      reason: `Selected department does not match the development test ${role} record.`,
    };
  }
  if (record.devVerificationCode !== normalizedCode) {
    return {
      valid: false,
      reason: 'Invalid development test verification code.',
    };
  }

  return { valid: true, matchedRecord: record };
}

module.exports = {
  DEV_TEST_RECORDS,
  verifyDevRecord,
};
