import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getMyGroups, getGroupPlans } from '../services/groups';
import { FaPlus, FaCopy, FaCalendarAlt, FaMapMarkerAlt } from 'react-icons/fa';
import { format } from 'date-fns';

function GroupDetail() {
  const { groupId } = useParams();
  const [group, setGroup] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    loadData();
  }, [groupId]);

  const loadData = async () => {
    try {
      const groups = await getMyGroups();
      const currentGroup = groups.find((g) => g.id === parseInt(groupId, 10));
      setGroup(currentGroup);

      const groupPlans = await getGroupPlans(groupId);
      setPlans(groupPlans);
    } catch (error) {
      console.error('Error loading group:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyInviteCode = () => {
    navigator.clipboard.writeText(group.invite_code);
    alert('Invite code copied');
  };

  if (loading) return <div className="loading">Loading group...</div>;
  if (!group) return <div className="loading">Group not found</div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{group.name}</h1>
        <div className="page-actions">
          <button className="btn btn-success" onClick={() => setShowInvite(!showInvite)}>
            Invite
          </button>
          <Link to={`/groups/${groupId}/plans/create`} className="btn btn-primary">
            <FaPlus /> New Plan
          </Link>
        </div>
      </div>

      {showInvite && (
        <div className="card">
          <h3>Invite Friends</h3>
          <p className="text-muted">Share this code with friends to join this group.</p>
          <div className="invite-code">
            {group.invite_code}
            <button
              onClick={copyInviteCode}
              style={{ marginLeft: '10px', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              <FaCopy />
            </button>
          </div>
        </div>
      )}

      <div className="split-layout">
        <div>
          <h2 className="page-title" style={{ fontSize: '1.45rem', marginBottom: '10px' }}>Upcoming Plans</h2>

          {plans.length === 0 ? (
            <div className="card empty-state">
              <p className="text-muted">No plans yet</p>
              <Link to={`/groups/${groupId}/plans/create`} className="btn btn-primary">
                Create First Plan
              </Link>
            </div>
          ) : (
            plans.map((plan) => (
              <Link to={`/plans/${plan.id}`} key={plan.id} className="group-link">
                <div className="card">
                  <div className="page-header">
                    <h3>{plan.title}</h3>
                    <span className={`status-badge status-${plan.status}`}>{plan.status}</span>
                  </div>

                  {plan.description && <p className="text-muted">{plan.description}</p>}

                  {plan.planned_date && (
                    <div className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <FaCalendarAlt />
                      {format(new Date(plan.planned_date), 'PPP')}
                    </div>
                  )}

                  {plan.place_name && (
                    <div className="card" style={{ marginBottom: 0 }}>
                      <FaMapMarkerAlt style={{ marginRight: '6px' }} />
                      {plan.place_name}
                    </div>
                  )}
                </div>
              </Link>
            ))
          )}
        </div>

        <div>
          <h2 className="page-title" style={{ fontSize: '1.45rem', marginBottom: '10px' }}>
            Members ({group.members.length})
          </h2>
          <div className="card">
            {group.members.map((member) => (
              <div key={member.id} className="member-row">
                <div className={`member-avatar ${member.role === 'admin' ? 'admin' : ''}`}>
                  {member.username[0].toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: '600' }}>{member.username}</div>
                  {member.role === 'admin' && <span className="admin-tag">Admin</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GroupDetail;
