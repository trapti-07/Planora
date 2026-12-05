import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import api from '../api/axios';
import Modal from './Modal';
import LoadingSpinner from './LoadingSpinner';

export function getStatusBadgeClass(status) {
  switch (status) {
    case 'Approved':
      return 'badge-approved';
    case 'Rejected':
      return 'badge-rejected';
    case 'ForwardedToDirector':
      return 'badge-forwarded';
    default:
      return 'badge-pending';
  }
}

export default function ProposalDetailModal({ proposalId, isOpen, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !proposalId) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/proposals/${proposalId}`)
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load proposal details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, proposalId]);

  const proposal = data?.proposal;
  const history = data?.history || [];
  const conflictCheck = data?.conflictCheck;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Event Proposal Details & History">
      {loading ? (
        <LoadingSpinner text="Loading proposal details..." />
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : proposal ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h4 style={{ margin: 0, color: '#0f1e3d', fontSize: '1.1rem' }}>{proposal.title}</h4>
            <span className={`badge ${getStatusBadgeClass(proposal.status)}`}>{proposal.status}</span>
          </div>

          {conflictCheck?.hasConflict && (
            <div className="alert alert-warning" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Venue & Time Conflict Detected:</strong> Overlaps with{' '}
                  <em>{conflictCheck.conflictingEvent.title}</em> at{' '}
                  {conflictCheck.conflictingEvent.venue} ({conflictCheck.conflictingEvent.startTime} -{' '}
                  {conflictCheck.conflictingEvent.endTime}).
                </div>
              </div>
            </div>
          )}

          {proposal.status === 'Rejected' && proposal.rejectionReason && (
            <div className="alert alert-error" style={{ marginBottom: 0 }}>
              <strong>Rejection Reason:</strong> {proposal.rejectionReason}
            </div>
          )}

          <p style={{ margin: 0, color: '#334155', fontSize: '0.92rem' }}>{proposal.description}</p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 10,
              background: '#f8fafc',
              padding: 14,
              borderRadius: 8,
              border: '1px solid #e2e8f0',
              fontSize: '0.86rem',
            }}
          >
            <div><strong>Category:</strong> {proposal.category}</div>
            <div><strong>Department:</strong> {proposal.department?.name} ({proposal.department?.code})</div>
            <div><strong>Date:</strong> {new Date(proposal.eventDate).toLocaleDateString()}</div>
            <div>
              <strong>Registration Last Date:</strong>{' '}
              {proposal.registrationDeadline
                ? new Date(proposal.registrationDeadline).toLocaleDateString()
                : 'Open until event date'}
            </div>
            <div><strong>Time:</strong> {proposal.startTime} – {proposal.endTime}</div>
            <div><strong>Venue:</strong> {proposal.venue}</div>
            <div><strong>Expected Participants:</strong> {proposal.expectedParticipants}</div>
            <div><strong>Facilities:</strong> {proposal.requiredFacilities || 'None specified'}</div>
            <div>
              <strong>Approval Level:</strong>{' '}
              {proposal.requiresInstituteApproval ? 'Institute (HOD + Director)' : 'Department (HOD)'}
            </div>
            <div><strong>Proposed By:</strong> {proposal.proposedBy?.fullName}</div>
            <div>
              <strong>Organiser Contact:</strong> {proposal.organiserContact?.name} (
              {proposal.organiserContact?.email}
              {proposal.organiserContact?.phone ? `, ${proposal.organiserContact.phone}` : ''})
            </div>
          </div>

          <div>
            <h5 style={{ margin: '0 0 10px', color: '#0f1e3d', fontSize: '0.95rem' }}>
              Approval History Timeline
            </h5>
            {history.length === 0 ? (
              <p className="form-hint">No history records found.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {history.map((item) => (
                  <div
                    key={item._id}
                    style={{
                      display: 'flex',
                      gap: 10,
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      fontSize: '0.85rem',
                    }}
                  >
                    {item.action === 'Approved' ? (
                      <CheckCircle2 size={18} color="#047857" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : (
                      <Clock size={18} color="#6d28d9" style={{ flexShrink: 0, marginTop: 2 }} />
                    )}
                    <div>
                      <div>
                        <strong>{item.action}</strong> by {item.actorName} ({item.actorRole})
                      </div>
                      {item.comment && <div style={{ color: '#475569', marginTop: 2 }}>{item.comment}</div>}
                      <div style={{ color: '#64748b', fontSize: '0.76rem', marginTop: 2 }}>
                        {new Date(item.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
