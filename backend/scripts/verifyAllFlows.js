/**
 * End-to-End Verification Script for Planora
 * Runs against an isolated MongoDB test database (`planora_e2e_test`),
 * exercises Phases 1 through 6 via real HTTP calls, asserts all security,
 * workflow, conflict, event registration, and automatic department-wise registration rules,
 * and cleans up the test database afterwards.
 */
const assert = require('assert');
const mongoose = require('mongoose');
const config = require('../config/env');
const User = require('../models/User');
const Department = require('../models/Department');
const app = require('../server');

const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/planora_e2e_test';

let server;
let baseUrl;

async function api(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  await mongoose.connect(TEST_MONGO_URI);
  await mongoose.connection.dropDatabase();

  // Bootstrap departments & protected Admin
  const depts = await Department.insertMany([
    { name: 'Computer Science & Engineering', code: 'CSE', description: 'CSE Dept' },
    { name: 'Electronics & Communication Engineering', code: 'ECE', description: 'ECE Dept' },
    { name: 'Mechanical Engineering', code: 'ME', description: 'ME Dept' },
    { name: 'Information Technology', code: 'IT', description: 'IT Dept' },
  ]);
  const cseDept = depts[0];
  const eceDept = depts[1];
  const itDept = depts[3];

  await User.create({
    fullName: config.admin.fullName,
    email: config.admin.email,
    password: config.admin.password,
    role: 'Admin',
    employeeId: config.admin.employeeId,
    designation: config.admin.designation,
    isActive: true,
  });

  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;

  console.log('1. Testing Health...');
  const health = await api('/health');
  assert.strictEqual(health.status, 200);
  assert.strictEqual(health.data.success, true);

  console.log('2. Testing Security: Block Public Admin Registration...');
  const adminRegAttempt = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'Admin',
      fullName: 'Fake Admin',
      email: 'fakeadmin@planora.test',
      password: 'Password123',
      confirmPassword: 'Password123',
      employeeId: 'ADM-999',
      designation: 'Hacker',
      mobileNumber: '9876543200',
    },
  });
  assert.strictEqual(adminRegAttempt.status, 403);

  const invalidRoleAttempt = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'SuperUser',
      fullName: 'Fake Role',
      email: 'fakerole@planora.test',
      password: 'Password123',
      confirmPassword: 'Password123',
      employeeId: 'SUP-999',
      designation: 'Hacker',
      mobileNumber: '9876543200',
    },
  });
  assert.strictEqual(invalidRoleAttempt.status, 403);

  console.log('3. Registering Student, Faculty, HOD, and Director Directly (No Approval/Dev Code Required)...');
  // Missing mobileNumber must fail with 400
  const missingMobileAttempt = await api('/auth/register/student', {
    method: 'POST',
    body: {
      fullName: 'Incomplete Student',
      enrollmentNumber: 'ANY-CSE-2026-00',
      email: 'incomplete@college.edu',
      department: cseDept._id,
      semester: 5,
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(missingMobileAttempt.status, 400);

  // Even if tampered role='Admin' is submitted to /auth/register/student, backend MUST force role='Student'
  const stuCseReg = await api('/auth/register/student', {
    method: 'POST',
    body: {
      role: 'Admin',
      fullName: 'Aarav Sharma',
      enrollmentNumber: 'ANY-CSE-2026-99',
      email: 'aarav.custom@college.edu',
      department: cseDept._id,
      semester: 5,
      mobileNumber: '9876543210',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(stuCseReg.status, 201, stuCseReg.data.message);
  assert.strictEqual(stuCseReg.data.user.role, 'Student', 'Backend must force role=Student');
  const stuCseToken = stuCseReg.data.token;

  // Verify duplicate email & duplicate enrollment checks
  const dupEmailRes = await api('/auth/register/student', {
    method: 'POST',
    body: {
      fullName: 'Duplicate Email',
      enrollmentNumber: 'ANY-CSE-2026-100',
      email: 'aarav.custom@college.edu',
      department: cseDept._id,
      semester: 2,
      mobileNumber: '9876543211',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(dupEmailRes.status, 409);

  const dupEnrollRes = await api('/auth/register/student', {
    method: 'POST',
    body: {
      fullName: 'Duplicate Enroll',
      enrollmentNumber: 'ANY-CSE-2026-99',
      email: 'other.student@college.edu',
      department: cseDept._id,
      semester: 2,
      mobileNumber: '9876543212',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(dupEnrollRes.status, 409);

  // Verify student login & Student Dashboard access
  const stuLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'aarav.custom@college.edu', password: 'Password123' },
  });
  assert.strictEqual(stuLogin.status, 200);
  assert.strictEqual(stuLogin.data.user.role, 'Student');
  const stuDash = await api('/dashboard/student', { token: stuLogin.data.token });
  assert.strictEqual(stuDash.status, 200);

  const stuEceReg = await api('/auth/register/student', {
    method: 'POST',
    body: {
      fullName: 'Rohan Verma',
      enrollmentNumber: 'ANY-ECE-2026-42',
      email: 'rohan.custom@college.edu',
      department: eceDept._id,
      semester: 6,
      mobileNumber: '9876543213',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(stuEceReg.status, 201, stuEceReg.data.message);
  assert.strictEqual(stuEceReg.data.user.role, 'Student');
  const stuEceToken = stuEceReg.data.token;

  // Missing mobileNumber for staff must also fail with 400
  const missingStaffMobile = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'Faculty',
      fullName: 'Prof. Missing Mobile',
      employeeId: 'FAC-CSE-901',
      email: 'faculty.missing@college.edu',
      department: cseDept._id,
      designation: 'Assistant Professor',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(missingStaffMobile.status, 400);

  const facCseReg = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'Faculty',
      fullName: 'Prof. Neha Gupta',
      employeeId: 'FAC-CSE-901',
      email: 'faculty.cse.open@college.edu',
      department: cseDept._id,
      designation: 'Assistant Professor',
      mobileNumber: '9876543221',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(facCseReg.status, 201, facCseReg.data.message);
  assert.strictEqual(facCseReg.data.user.role, 'Faculty');
  const facCseToken = facCseReg.data.token;

  // Verify Faculty login & dashboard access + password hashed in MongoDB
  const facUserDb = await User.findOne({ email: 'faculty.cse.open@college.edu' }).select('+password').lean();
  assert.ok(facUserDb.password.startsWith('$2') && facUserDb.password.length === 60, 'Password must be bcrypt hashed');
  const facLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'faculty.cse.open@college.edu', password: 'Password123' },
  });
  assert.strictEqual(facLogin.status, 200);
  assert.strictEqual(facLogin.data.user.role, 'Faculty');
  assert.strictEqual((await api('/dashboard/faculty', { token: facLogin.data.token })).status, 200);

  const facEceReg = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'Faculty',
      employeeId: 'FAC-ECE-901',
      fullName: 'Prof. Vikram Rao',
      email: 'faculty.ece.open@college.edu',
      department: eceDept._id,
      designation: 'Associate Professor',
      mobileNumber: '9876543222',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(facEceReg.status, 201, facEceReg.data.message);
  const facEceToken = facEceReg.data.token;

  const hodCseReg = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'HOD',
      fullName: 'Dr. Anjali Mehta',
      employeeId: 'HOD-CSE-901',
      email: 'hod.cse.open@college.edu',
      department: cseDept._id,
      designation: 'Head of Department (CSE)',
      mobileNumber: '9876543223',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(hodCseReg.status, 201, hodCseReg.data.message);
  assert.strictEqual(hodCseReg.data.user.role, 'HOD');
  const hodCseToken = hodCseReg.data.token;

  const hodLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'hod.cse.open@college.edu', password: 'Password123' },
  });
  assert.strictEqual(hodLogin.status, 200);
  assert.strictEqual((await api('/dashboard/hod', { token: hodLogin.data.token })).status, 200);

  const dirReg = await api('/auth/register', {
    method: 'POST',
    body: {
      role: 'Director',
      fullName: 'Dr. S. K. Iyer',
      employeeId: 'DIR-INST-901',
      email: 'director.open@college.edu',
      designation: 'Institute Director',
      mobileNumber: '9876543224',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(dirReg.status, 201, dirReg.data.message);
  assert.strictEqual(dirReg.data.user.role, 'Director');
  const dirToken = dirReg.data.token;

  const dirLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'director.open@college.edu', password: 'Password123' },
  });
  assert.strictEqual(dirLogin.status, 200);
  assert.strictEqual((await api('/dashboard/director', { token: dirLogin.data.token })).status, 200);

  const adminLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: config.admin.email, password: config.admin.password },
  });
  assert.strictEqual(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  console.log('4. Testing Role-Based Backend Authorization Boundaries...');
  assert.strictEqual((await api('/dashboard/hod', { token: stuCseToken })).status, 403);
  assert.strictEqual((await api('/admin/users', { token: stuCseToken })).status, 403);
  assert.strictEqual((await api('/admin/users', { token: hodCseToken })).status, 403);
  assert.strictEqual((await api('/registrations', { token: facCseToken })).status, 403);
  assert.strictEqual((await api('/registrations/department', { token: stuCseToken })).status, 403);

  console.log('5. Testing Proposal Submission, Rejection with Reason, Dept Approval, Conflict Check & Institute Approval...');
  const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  // Proposal 1: Rejected by HOD (ensure reason required first)
  const prop1 = await api('/proposals', {
    method: 'POST',
    token: stuCseToken,
    body: {
      title: 'Draft Gaming Night',
      description: 'Evening casual event',
      category: 'Cultural',
      eventDate: futureDate,
      startTime: '18:00',
      endTime: '20:00',
      venue: 'Auditorium',
      department: cseDept._id,
      expectedParticipants: 80,
    },
  });
  assert.strictEqual(prop1.status, 201);

  const rejectNoReason = await api(`/proposals/${prop1.data.proposal._id}/hod-review`, {
    method: 'POST',
    token: hodCseToken,
    body: { decision: 'reject', reason: '' },
  });
  assert.strictEqual(rejectNoReason.status, 400);

  const rejectWithReason = await api(`/proposals/${prop1.data.proposal._id}/hod-review`, {
    method: 'POST',
    token: hodCseToken,
    body: { decision: 'reject', reason: 'Evening slot conflicts with maintenance.' },
  });
  assert.strictEqual(rejectWithReason.status, 200);
  assert.strictEqual(rejectWithReason.data.proposal.status, 'Rejected');

  // Proposal 2: Approved by HOD (Dept level) -> Published with registrationDeadline
  const deadlineBeforeEvent = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
  const deadlineAfterEvent = new Date(Date.now() + 9 * 86400000).toISOString().split('T')[0];

  const badDeadlineProp = await api('/proposals', {
    method: 'POST',
    token: stuCseToken,
    body: {
      title: 'Bad Deadline Event',
      description: 'Deadline after event date must fail',
      category: 'Workshop',
      eventDate: futureDate,
      registrationDeadline: deadlineAfterEvent,
      startTime: '10:00',
      endTime: '13:00',
      venue: 'Main Auditorium',
      department: cseDept._id,
      expectedParticipants: 50,
    },
  });
  assert.strictEqual(badDeadlineProp.status, 400);

  const prop2 = await api('/proposals', {
    method: 'POST',
    token: stuCseToken,
    body: {
      title: 'CSE AI Workshop',
      description: 'Hands-on machine learning session',
      category: 'Workshop',
      eventDate: futureDate,
      registrationDeadline: deadlineBeforeEvent,
      startTime: '10:00',
      endTime: '13:00',
      venue: 'Main Auditorium',
      department: cseDept._id,
      expectedParticipants: 120,
      requiresInstituteApproval: false,
    },
  });
  assert.strictEqual(prop2.status, 201);
  assert.ok(prop2.data.proposal.registrationDeadline);

  const approveProp2 = await api(`/proposals/${prop2.data.proposal._id}/hod-review`, {
    method: 'POST',
    token: hodCseToken,
    body: { decision: 'approve' },
  });
  assert.strictEqual(approveProp2.status, 200);
  assert.strictEqual(approveProp2.data.proposal.status, 'Approved');
  assert.ok(approveProp2.data.event._id, 'Event must be created');
  assert.ok(approveProp2.data.event.registrationDeadline, 'Published event must carry registrationDeadline');
  const publishedEventId = approveProp2.data.event._id;

  // Proposal 3: Overlapping venue & time conflict check (Main Auditorium, 11:00-12:30 on same date)
  const propConflict = await api('/proposals', {
    method: 'POST',
    token: stuCseToken,
    body: {
      title: 'Conflicting Seminar',
      description: 'Should conflict with CSE AI Workshop',
      category: 'Seminar',
      eventDate: futureDate,
      startTime: '11:00',
      endTime: '12:30',
      venue: 'Main Auditorium',
      department: cseDept._id,
      expectedParticipants: 50,
    },
  });
  assert.strictEqual(propConflict.status, 201);

  const conflictApproveAttempt = await api(`/proposals/${propConflict.data.proposal._id}/hod-review`, {
    method: 'POST',
    token: hodCseToken,
    body: { decision: 'approve' },
  });
  assert.strictEqual(conflictApproveAttempt.status, 409);

  // Proposal 4: Institute-level -> Forwarded by HOD -> Approved by Director
  const prop4 = await api('/proposals', {
    method: 'POST',
    token: stuCseToken,
    body: {
      title: 'Annual Institute Hackathon',
      description: '24-hour cross-department coding challenge',
      category: 'Hackathon',
      eventDate: futureDate,
      startTime: '14:00',
      endTime: '18:00',
      venue: 'Innovation Center',
      department: cseDept._id,
      expectedParticipants: 250,
      requiresInstituteApproval: true,
    },
  });
  assert.strictEqual(prop4.status, 201);

  const hodForward = await api(`/proposals/${prop4.data.proposal._id}/hod-review`, {
    method: 'POST',
    token: hodCseToken,
    body: { decision: 'forward' },
  });
  assert.strictEqual(hodForward.status, 200);
  assert.strictEqual(hodForward.data.proposal.status, 'ForwardedToDirector');

  const dirApprove = await api(`/proposals/${prop4.data.proposal._id}/director-review`, {
    method: 'POST',
    token: dirToken,
    body: { decision: 'approve' },
  });
  assert.strictEqual(dirApprove.status, 200);
  assert.strictEqual(dirApprove.data.proposal.status, 'Approved');
  assert.strictEqual(dirApprove.data.event.approvalLevel, 'Institute');

  // Verify ApprovalHistory count for prop4 (Submitted -> ForwardedToDirector -> Approved)
  const prop4Detail = await api(`/proposals/${prop4.data.proposal._id}`, { token: dirToken });
  assert.strictEqual(prop4Detail.data.history.length, 3);

  console.log('6. Testing Event Registration, Duplicate Prevention & Automatic Department-Wise Records...');
  // Both CSE student and ECE student register for the CSE AI Workshop
  const regCse = await api(`/events/${publishedEventId}/register`, {
    method: 'POST',
    token: stuCseToken,
    body: {
      participationCategory: 'Participant',
    },
  });
  assert.strictEqual(regCse.status, 201);

  // Duplicate attempt must fail with 409
  const dupAttempt = await api(`/events/${publishedEventId}/register`, {
    method: 'POST',
    token: stuCseToken,
    body: {
      participationCategory: 'Volunteer',
    },
  });
  assert.strictEqual(dupAttempt.status, 409);

  // ECE student registers for the SAME CSE-hosted event
  const regEce = await api(`/events/${publishedEventId}/register`, {
    method: 'POST',
    token: stuEceToken,
    body: {
      participationCategory: 'Technical Support',
    },
  });
  assert.strictEqual(regEce.status, 201);

  // Verify CSE Faculty & CSE HOD ONLY see the CSE student's registration
  const cseFacRegs = await api('/registrations/department', { token: facCseToken });
  assert.strictEqual(cseFacRegs.status, 200);
  assert.strictEqual(cseFacRegs.data.registrations.length, 1);
  assert.strictEqual(cseFacRegs.data.registrations[0].enrollmentNumber, 'ANY-CSE-2026-99');

  const cseHodRegs = await api('/registrations/department', { token: hodCseToken });
  assert.strictEqual(cseHodRegs.status, 200);
  assert.strictEqual(cseHodRegs.data.registrations.length, 1);
  assert.strictEqual(cseHodRegs.data.registrations[0].enrollmentNumber, 'ANY-CSE-2026-99');

  // Verify ECE Faculty ONLY sees the ECE student's registration (automatically routed by student's dept!)
  const eceFacRegs = await api('/registrations/department', { token: facEceToken });
  assert.strictEqual(eceFacRegs.status, 200);
  assert.strictEqual(eceFacRegs.data.registrations.length, 1);
  assert.strictEqual(eceFacRegs.data.registrations[0].enrollmentNumber, 'ANY-ECE-2026-42');

  // Verify Director sees BOTH registrations institute-wide
  const dirRegs = await api('/registrations', { token: dirToken });
  assert.strictEqual(dirRegs.status, 200);
  assert.strictEqual(dirRegs.data.registrations.length, 2);

  console.log('7. Testing Admin Account Deactivation, Notifications & Audit Logs...');
  const stuCseUser = await User.findOne({ email: 'aarav.custom@college.edu' });
  const deactivateRes = await api(`/admin/users/${stuCseUser._id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: false },
  });
  assert.strictEqual(deactivateRes.status, 200);

  // Deactivated user must be blocked on protected endpoints and login
  const blockedMe = await api('/auth/me', { token: stuCseToken });
  assert.strictEqual(blockedMe.status, 403);

  const auditLogsRes = await api('/admin/audit-logs', { token: adminToken });
  assert.strictEqual(auditLogsRes.status, 200);
  assert.ok(auditLogsRes.data.logs.length > 0);

  const notifRes = await api('/notifications', { token: hodCseToken });
  assert.strictEqual(notifRes.status, 200);
  assert.ok(notifRes.data.notifications.length > 0);

  console.log('8. Testing Department-Wise Event Notifications (CSE Event, CSE & IT Registered Students, Unregistered Student, Reschedule & Privacy)...');
  // Re-activate CSE student for notification tests and register an IT student + an unregistered IT student
  await api(`/admin/users/${stuCseUser._id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: true },
  });

  const stuItReg = await api('/auth/register/student', {
    method: 'POST',
    body: {
      fullName: 'Kabir IT',
      enrollmentNumber: 'ANY-IT-2026-10',
      email: 'kabir.it@college.edu',
      department: itDept._id,
      semester: 7,
      mobileNumber: '9876543288',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(stuItReg.status, 201);
  const stuItToken = stuItReg.data.token;

  const stuUnregIt = await api('/auth/register/student', {
    method: 'POST',
    body: {
      fullName: 'Meera Unregistered',
      enrollmentNumber: 'ANY-IT-2026-11',
      email: 'meera.unreg@college.edu',
      department: itDept._id,
      semester: 4,
      mobileNumber: '9876543289',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.strictEqual(stuUnregIt.status, 201);
  const stuUnregToken = stuUnregIt.data.token;

  // Use the approved CSE Institute Hackathon event (dirApprove.data.event._id) where nobody is registered yet
  const cseEvent2Id = dirApprove.data.event._id;
  // Register CSE student (Participant) and IT student (Volunteer) for the CSE event
  const regCseEv2 = await api(`/events/${cseEvent2Id}/register`, {
    method: 'POST',
    token: stuCseToken,
    body: { participationCategory: 'Participant' },
  });
  assert.strictEqual(regCseEv2.status, 201);

  const regItEv2 = await api(`/events/${cseEvent2Id}/register`, {
    method: 'POST',
    token: stuItToken,
    body: { participationCategory: 'Volunteer' },
  });
  assert.strictEqual(regItEv2.status, 201);

  // Verify BOTH CSE student & IT student received event schedule notifications with required details
  const cseStuNotifs = await api('/notifications', { token: stuCseToken });
  assert.strictEqual(cseStuNotifs.status, 200);
  const cseEv2Notice = cseStuNotifs.data.notifications.find(
    (n) => String(n.relatedId) === String(cseEvent2Id) && n.type === 'Event'
  );
  assert.ok(cseEv2Notice, 'CSE registered student must receive event schedule notification');
  assert.strictEqual(cseEv2Notice.eventDetails.eventTitle, 'Annual Institute Hackathon');
  assert.strictEqual(cseEv2Notice.eventDetails.startTime, '14:00');
  assert.strictEqual(cseEv2Notice.eventDetails.endTime, '18:00');
  assert.strictEqual(cseEv2Notice.eventDetails.venue, 'Innovation Center');
  assert.ok(cseEv2Notice.eventDetails.organisingDepartment.includes('CSE'));
  assert.strictEqual(cseEv2Notice.eventDetails.participationCategory, 'Participant');

  const itStuNotifs = await api('/notifications', { token: stuItToken });
  assert.strictEqual(itStuNotifs.status, 200);
  const itEv2Notice = itStuNotifs.data.notifications.find(
    (n) => String(n.relatedId) === String(cseEvent2Id) && n.type === 'Event'
  );
  assert.ok(itEv2Notice, 'IT registered student must also receive event schedule notification');
  assert.strictEqual(itEv2Notice.eventDetails.participationCategory, 'Volunteer');
  assert.strictEqual(itEv2Notice.isRead, false);

  // Verify unregistered student receives ZERO notifications for this event
  const unregNotifs = await api('/notifications', { token: stuUnregToken });
  assert.strictEqual(unregNotifs.status, 200);
  assert.strictEqual(unregNotifs.data.notifications.length, 0, 'Unregistered student must receive no notifications');

  // Verify organising department (CSE) Faculty & HOD see the event schedule in their dashboards
  const cseFacDash = await api('/dashboard/faculty', { token: facCseToken });
  assert.strictEqual(cseFacDash.status, 200);
  assert.ok(cseFacDash.data.departmentEvents.some((e) => String(e._id) === String(cseEvent2Id)));

  const cseHodDash = await api('/dashboard/hod', { token: hodCseToken });
  assert.strictEqual(cseHodDash.status, 200);
  assert.ok(cseHodDash.data.departmentEvents.some((e) => String(e._id) === String(cseEvent2Id)));

  // Verify privacy: CSE Faculty & CSE HOD still do NOT see IT student's private registration record
  const cseHodRegsAfter = await api('/registrations/department', { token: hodCseToken });
  assert.strictEqual(
    cseHodRegsAfter.data.registrations.some((r) => r.enrollmentNumber === 'ANY-IT-2026-10'),
    false,
    'CSE HOD must not see IT student private registration records'
  );

  // Reschedule the CSE event -> BOTH registered CSE & IT students + CSE Faculty & HOD must be notified; unregistered student must NOT
  const rescheduledDate = new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0];
  const rescheduleRes = await api(`/events/${cseEvent2Id}/schedule`, {
    method: 'PATCH',
    token: hodCseToken,
    body: {
      eventDate: rescheduledDate,
      startTime: '15:00',
      endTime: '19:00',
      venue: 'Innovation Center',
    },
  });
  assert.strictEqual(rescheduleRes.status, 200, rescheduleRes.data.message);

  // Student cannot reschedule (403)
  const stuReschedAttempt = await api(`/events/${cseEvent2Id}/schedule`, {
    method: 'PATCH',
    token: stuCseToken,
    body: { startTime: '16:00', endTime: '17:00' },
  });
  assert.strictEqual(stuReschedAttempt.status, 403);

  const itStuNotifsAfter = await api('/notifications', { token: stuItToken });
  const itReschedNotice = itStuNotifsAfter.data.notifications.find(
    (n) => String(n.relatedId) === String(cseEvent2Id) && n.title.includes('Updated')
  );
  assert.ok(itReschedNotice, 'IT student must receive schedule update notification');
  assert.strictEqual(itReschedNotice.eventDetails.startTime, '15:00');
  assert.strictEqual(itReschedNotice.eventDetails.endTime, '19:00');
  assert.strictEqual(itReschedNotice.eventDetails.participationCategory, 'Volunteer');

  const unregNotifsAfter = await api('/notifications', { token: stuUnregToken });
  assert.strictEqual(unregNotifsAfter.data.notifications.length, 0);

  // Mark notification as read & verify unreadCount decreases
  const prevUnread = itStuNotifsAfter.data.unreadCount;
  const markReadRes = await api(`/notifications/${itReschedNotice._id}/read`, {
    method: 'PATCH',
    token: stuItToken,
  });
  assert.strictEqual(markReadRes.status, 200);
  assert.strictEqual(markReadRes.data.notification.isRead, true);

  const itStuNotifsRead = await api('/notifications', { token: stuItToken });
  assert.strictEqual(itStuNotifsRead.data.unreadCount, prevUnread - 1);

  // Verify expired registrationDeadline blocks new registrations
  const EventModel = require('../models/Event');
  await EventModel.findByIdAndUpdate(cseEvent2Id, {
    registrationDeadline: new Date(Date.now() - 2 * 86400000),
  });
  const lateRegAttempt = await api(`/events/${cseEvent2Id}/register`, {
    method: 'POST',
    token: stuUnregToken,
    body: { participationCategory: 'Participant' },
  });
  assert.strictEqual(lateRegAttempt.status, 400);

  console.log('\nALL E2E ASSERTIONS PASSED SUCCESSFULLY!');
}

run()
  .catch((err) => {
    console.error('E2E Verification Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (server) server.close();
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });
